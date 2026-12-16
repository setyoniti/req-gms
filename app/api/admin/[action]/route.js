import ExcelJS from "exceljs";
import { createHash } from "crypto";
import { buildInterviewPdf } from "@/lib/interview-pdf.mjs";
import { TESTS, db, dbMany, databaseErrorMessage, setCookie, getCookie, checkPassword, duration, finish } from "@/lib/core";
import { IMPORT_TEMPLATES } from "@/lib/import-templates";

export const runtime = "nodejs";

const fail = (error, status = 400) => Response.json({ error }, { status });
const sheetAccessError = e => e instanceof Error && (
  e.message === "Akses ditolak" || e.message === "APPS_SCRIPT_URL belum diatur" || e.message === "APPS_SCRIPT_SECRET belum diatur"
);
const sheetAccessMessage = "Apps Script menolak akses. Samakan Script Property SECRET dengan APPS_SCRIPT_SECRET di .env.local.";
const scriptUpdateMessage = "Apps Script belum diperbarui. Deploy ulang versi terbaru apps-script/Code.gs agar sheet Interview dan fitur PDF dapat digunakan.";
const scriptUpdateError = e => e instanceof Error && (
  e.message.includes("Apps Script belum diperbarui") || e.message === "Sheet tidak diizinkan"
);
const normalizeName = value => String(value || "").trim().toLowerCase().replace(/\s+/g, " ");
const normalizePhone = value => {
  const digits = String(value || "").replace(/\D/g, "");
  return digits.startsWith("62") ? `0${digits.slice(2)}` : digits;
};
const candidateId = (name, hp) => createHash("sha256")
  .update(JSON.stringify([normalizeName(name), normalizePhone(hp)])).digest("hex");
const safeNumber = value => Number.isFinite(Number(value)) ? Number(value) : 0;
const validDate = value => /^\d{4}-\d{2}-\d{2}$/.test(String(value || "")) &&
  !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) &&
  new Date(`${value}T00:00:00Z`).toISOString().slice(0, 10) === value;
const interviewFields = [
  "melamarJabatan", "komunikasi", "usia", "softskill", "hardskill",
  "motivasi", "pengalaman", "referensi", "riwayatKesehatan", "interviewer"
];
const conclusions = ["Dapat disarankan", "Masih disarankan", "Tidak disarankan"];
const deploymentError = e => scriptUpdateError(e) ? scriptUpdateMessage : null;
const adminDatabaseError = e => databaseErrorMessage(e) || (sheetAccessError(e) ? sheetAccessMessage : null);

async function results(date) {
  const { Sesi: rows } = await dbMany(["Sesi"], { Sesi: { tanggal: date } });
  rows.sort((a, b) => Number(a.mulai) - Number(b.mulai));
  const kpQuestions = rows.some(s => s.kode === "KP" && s.status === "BERJALAN")
    ? (await dbMany(["Soal"], { Soal: { kode: "KP" } })).Soal
        .sort((a, b) => a.bagian - b.bagian || a.nomor - b.nomor)
    : [];
  const people = {};
  for (let s of rows) {
    const soal = s.kode === "KP" ? kpQuestions : [];
    if (s.status === "BERJALAN" && Date.now() > Number(s.mulai) + duration(s.kode, soal) * 1000 + 10000) s = await finish(s, soal);
    const identity = JSON.stringify([normalizeName(s.nama), normalizePhone(s.hp)]);
    const p = (people[identity] ||= {
      id: candidateId(s.nama, s.hp),
      tanggal: date,
      nama: String(s.nama || "").trim(),
      hp: normalizePhone(s.hp),
      tes: {}
    });
    const detail = JSON.parse(s.detail || "{}");
    const totalPoin = s.kode === "GE"
      ? Object.values(detail).reduce((sum, point) => sum + safeNumber(point), 0)
      : null;
    p.tes[s.kode] = {
      status: s.status,
      skor: safeNumber(s.skor),
      benar: safeNumber(s.benar),
      total: safeNumber(s.total),
      totalPoin,
      detail
    };
  }
  return Object.values(people);
}
async function interviewRecord(id) {
  const { Interview: records } = await dbMany(["Interview"], { Interview: { id } });
  return records.find(record => record.id === id) || null;
}
const displayScore = (kode, result) => {
  if (!result) return "Belum dikerjakan";
  if (result.status === "BERJALAN") return "Sedang dikerjakan";
  if (kode === "KP") return `${result.skor}%`;
  if (kode === "GE") return `${result.totalPoin} poin`;
  return `${result.benar}/${result.total}`;
};

function reportTitle(sheet, title, subtitle, headers) {
  sheet.mergeCells(1, 1, 1, headers.length);
  sheet.getCell(1, 1).value = "PT. GRAFINDO MITRASEMESTA";
  sheet.mergeCells(2, 1, 2, headers.length);
  sheet.getCell(2, 1).value = `${title}  |  ${subtitle}`;
  sheet.addRow([]);
  sheet.addRow(headers);
  sheet.getRow(1).height = 25;
  sheet.getRow(2).height = 22;
  sheet.getRow(4).height = 28;
}

function styleReportSheet(sheet, widths, percentageColumns = []) {
  sheet.columns = widths.map(width => ({ width }));
  sheet.properties.defaultRowHeight = 22;
  sheet.views = [{ state: "frozen", ySplit: 4 }];
  sheet.autoFilter = { from: { row: 4, column: 1 }, to: { row: Math.max(4, sheet.rowCount), column: widths.length } };
  sheet.eachRow((row, rowNumber) => {
    row.alignment = { vertical: "middle", wrapText: true };
    if (rowNumber === 1) {
      row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F766E" } };
      row.font = { bold: true, color: { argb: "FFFFFFFF" }, size: 14 };
    } else if (rowNumber === 2) {
      row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFECFDF5" } };
      row.font = { bold: true, color: { argb: "FF115E59" }, size: 11 };
    } else if (rowNumber === 4) {
      row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF0F766E" } };
      row.font = { bold: true, color: { argb: "FFFFFFFF" } };
      row.alignment = { vertical: "middle", horizontal: "center", wrapText: true };
    } else if (rowNumber > 4 && rowNumber % 2 === 0) {
      row.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FFF1F5F9" } };
    }
  });
  percentageColumns.forEach(column => {
    for (let row = 5; row <= sheet.rowCount; row++) sheet.getCell(row, column).numFmt = "0.00%";
  });
}

export async function POST(req, { params }) {
  try {
    const { action } = await params;
    if (action === "login") {
      const body = await req.json();
      const user = String(body?.user || "").trim();
      const password = String(body?.password || "");
      const adminUsername = String(process.env.ADMIN_USERNAME || "").trim();
      const passwordHash = String(process.env.ADMIN_PASSWORD_HASH || "").trim();
      const sessionSecret = String(process.env.SESSION_SECRET || "");
      if (!adminUsername || !/^[a-f0-9]{32}:[a-f0-9]{64}$/i.test(passwordHash) || Buffer.byteLength(sessionSecret) < 32) {
        return fail("Login admin belum dikonfigurasi dengan benar di environment production. Atur ADMIN_USERNAME, ADMIN_PASSWORD_HASH, dan SESSION_SECRET, lalu deploy ulang.", 503);
      }
      if (user !== adminUsername || !checkPassword(password)) return fail("Username atau password salah. Periksa akun dan environment pada deployment yang sedang dibuka.", 401);
      await setCookie("admin", { user: adminUsername }, 28800);
      return Response.json({ ok: true });
    }
    if (!(await getCookie("admin"))) return fail("Harus login", 401);
    if (action === "generate-code") return Response.json(await db("generateAccessCode", ""));
    if (action === "save-interview") {
      const body = await req.json();
      const { candidateId: id, sourceDate, form: values = {} } = body;
      if (!/^[a-f0-9]{64}$/.test(String(id || ""))) return fail("Identitas kandidat tidak valid");
      if (!validDate(sourceDate) || !validDate(values.tanggal)) return fail("Tanggal interview tidak valid");
      for (const field of interviewFields) {
        const value = String(values[field] || "").trim();
        if (!value) return fail(`${field} wajib diisi`);
        if (value.length > 3000) return fail(`${field} maksimal 3000 karakter`);
      }
      if (!conclusions.includes(values.kesimpulan)) return fail("Pilih kesimpulan interview");
      const candidate = (await results(sourceDate)).find(person => person.id === id);
      if (!candidate) return fail("Kandidat tidak ditemukan pada tanggal tes tersebut", 404);
      const test = candidate.tes;
      const record = {
        id,
        sourceDate,
        tanggal: values.tanggal,
        nama: candidate.nama,
        hp: candidate.hp,
        kpPersen: test.KP?.status === "SELESAI" ? test.KP.skor : "",
        anBenar: test.AN?.status === "SELESAI" ? test.AN.benar : "",
        anTotal: test.AN?.status === "SELESAI" ? test.AN.total : "",
        raBenar: test.RA?.status === "SELESAI" ? test.RA.benar : "",
        raTotal: test.RA?.status === "SELESAI" ? test.RA.total : "",
        gePoin: test.GE?.status === "SELESAI" ? test.GE.totalPoin : "",
        ...Object.fromEntries(interviewFields.map(field => [field, String(values[field]).trim()])),
        kesimpulan: values.kesimpulan,
        catatan: String(values.catatan || "").trim().slice(0, 3000),
        updated: new Date().toISOString()
      };
      const saved = await db("upsert", "Interview", { row: record });
      return Response.json({ message: "Hasil interview berhasil disimpan", data: saved });
    }
    if (action !== "import") return fail("Tidak ditemukan", 404);
    const form = await req.formData(), kode = form.get("kode"), file = form.get("file");
    if (!TESTS[kode] || !file) return fail("Pilih tes dan file .xlsx");
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(await file.arrayBuffer());
    const ws = wb.worksheets[0], head = {}, rows = [], ids = new Set();
    ws.getRow(1).eachCell((c, i) => (head[c.text.trim().toLowerCase()] = i));
    const gePoin2 = ["kunci_poin_2_1", "kunci_poin_2_2", "kunci_poin_2_3"];
    const gePoin1 = ["kunci_poin_1_1", "kunci_poin_1_2", "kunci_poin_1_3"];
    const structuredGE = kode === "GE" && [...gePoin2, ...gePoin1].some(k => head[k]);
    const need = kode === "GE"
      ? ["nomor", "pertanyaan", ...(structuredGE ? [...gePoin2, ...gePoin1] : ["kunci", "mendekati"])]
      : { KP: ["bagian", "nomor", "angka1", "angka2"], AN: ["nomor", "pertanyaan", "a", "b", "c", "d", "kunci"], RA: ["nomor", "pertanyaan", "kunci"] }[kode];
    const missing = need.filter(k => !head[k]);
    if (missing.length) return fail(`Kolom kurang: ${missing.join(", ")}`);
    for (let i = 2; i <= ws.rowCount; i++) {
      const g = k => (head[k] ? ws.getRow(i).getCell(head[k]).text.trim() : "");
      if (!g("nomor")) continue;
      const bagian = kode === "KP" ? Number(g("bagian")) : 1, nomor = Number(g("nomor"));
      const kp = kode === "KP";
      const id = `${kode}-${bagian}-${nomor}`;
      const requiredRowColumns = structuredGE ? need : need.filter(k => k !== "mendekati");
      const kunci = structuredGE ? gePoin2.map(g).join(";") : g("kunci");
      const mendekati = structuredGE ? gePoin1.map(g).join(";") : g("mendekati");
      const geKeysValid = kode !== "GE" || (
        kunci.split(";").filter(Boolean).length === 3 && mendekati.split(";").filter(Boolean).length === 3
      );
      const bad = !Number.isInteger(bagian) || bagian < 1 || bagian > 40 || !Number.isInteger(nomor) || ids.has(id)
        || requiredRowColumns.some(k => g(k) === "")
        || (kp && ![g("angka1"), g("angka2")].every(x => /^\d$/.test(x)))
        || (kode === "AN" && !/^[abcd]$/i.test(g("kunci")))
        || (kode === "RA" && Number.isNaN(Number(g("kunci").replace(",", "."))));
      if (bad || !geKeysValid) return fail(`Data salah atau nomor ganda di baris ${i}`);
      ids.add(id);
      rows.push({ id, kode, bagian, nomor, teks: g("pertanyaan"), a: kp ? g("angka1") : g("a"), b: kp ? g("angka2") : g("b"), c: g("c"), d: g("d"), kunci, mendekati });
    }
    if (!rows.length) return fail("File kosong");
    if (kode === "KP") {
      const parts = new Set(rows.map(r => r.bagian));
      if (Math.max(...parts) !== parts.size) return fail("Nomor bagian harus berurutan mulai 1");
    }
    await db("replaceTest", "Soal", { kode, rows });
    return Response.json({ message: `${rows.length} soal ${kode} berhasil diimpor` });
  } catch (e) {
    console.error(e);
    return fail(deploymentError(e) || adminDatabaseError(e) || "Gagal memproses. Periksa data dan koneksi Google Sheets", 500);
  }
}

export async function GET(req, { params }) {
  try {
    const { action } = await params;
    if (action === "session") return Response.json({ authenticated: !!(await getCookie("admin")) });
    if (!(await getCookie("admin"))) return fail("Harus login", 401);
    if (action === "interview") {
      const id = new URL(req.url).searchParams.get("id") || "";
      if (!/^[a-f0-9]{64}$/.test(id)) return fail("Identitas kandidat tidak valid");
      const data = await interviewRecord(id);
      return Response.json({ data });
    }
    if (action === "interview-pdf") {
      const id = new URL(req.url).searchParams.get("id") || "";
      if (!/^[a-f0-9]{64}$/.test(id)) return fail("Identitas kandidat tidak valid");
      const record = await interviewRecord(id);
      if (!record) return fail("Simpan hasil interview sebelum mengunduh PDF", 404);
      let pdf;
      try {
        pdf = await buildInterviewPdf(record);
        if (!Buffer.isBuffer(pdf) || pdf.length < 5 || pdf.toString("ascii", 0, 5) !== "%PDF-") {
          throw new Error("Generator menghasilkan berkas PDF yang tidak valid");
        }
      } catch (error) {
        console.error("Gagal membuat PDF interview", error);
        const detail = error instanceof Error ? error.message : String(error);
        return fail(`Gagal membuat file PDF interview: ${detail}`, 500);
      }
      const date = String(record.tanggal || "").replace(/[^\d-]/g, "") || "interview";
      return new Response(pdf, { headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="hasil-interview-${date}-${id.slice(0, 8)}.pdf"`,
        "Cache-Control": "no-store"
      } });
    }
    if (action === "template") {
      const kode = new URL(req.url).searchParams.get("kode");
      const template = IMPORT_TEMPLATES[kode];
      if (!template) return fail("Kategori tes tidak ditemukan", 404);
      const wb = new ExcelJS.Workbook(), ws = wb.addWorksheet("Soal");
      ws.columns = template.headers.map(header => ({ width: Math.max(16, header.length + 2) }));
      ws.addRow(template.headers);
      template.rows.forEach(row => ws.addRow(row));
      ws.getRow(1).font = { bold: true };
      return new Response(await wb.xlsx.writeBuffer(), { headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="template-soal-${kode.toLowerCase()}.xlsx"`
      } });
    }
    const date = new URL(req.url).searchParams.get("date") || "";
    const data = await results(date);
    if (action === "results") return Response.json({ data });
    if (action !== "export") return fail("Tidak ditemukan", 404);
    const wb = new ExcelJS.Workbook();
    wb.creator = "PT. Grafindo Mitrasemesta";
    wb.subject = "Rekap hasil tes rekrutmen";
    const a = wb.addWorksheet("Rekap Hasil Tes"), b = wb.addWorksheet("Detail Tes Koran");
    reportTitle(a, "REKAP HASIL TES", `Tanggal tes ${date}`, [
      "Tanggal tes", "Nama kandidat", "No. HP", "KP (%)", "AN Nilai (Benar/Total)",
      "RA Nilai (Benar/Total)", "GE Total Poin"
    ]);
    reportTitle(b, "DETAIL TES KORAN", `Tanggal tes ${date}`, [
      "Nama kandidat", "No. HP", "Bagian", "Benar", "Salah", "Kosong", "Jumlah soal", "Persentase", "Ambang 40%"
    ]);
    for (const p of data) {
      a.addRow([
        p.tanggal, p.nama, p.hp,
        displayScore("KP", p.tes.KP),
        displayScore("AN", p.tes.AN),
        displayScore("RA", p.tes.RA),
        displayScore("GE", p.tes.GE)
      ]);
      for (const [n, d] of Object.entries(p.tes.KP?.detail || {}))
        b.addRow([
          p.nama, p.hp, Number(n), d.benar, d.salah, d.kosong, d.total,
          safeNumber(d.persen) / 100, d.persen >= 40 ? "Memenuhi" : "Di bawah"
        ]);
    }
    styleReportSheet(a, [15, 30, 18, 14, 24, 24, 20]);
    styleReportSheet(b, [30, 18, 12, 12, 12, 12, 16, 16, 18], [8]);
    return new Response(await wb.xlsx.writeBuffer(), { headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="hasil-tes-${date.replace(/[^\d-]/g, "")}.xlsx"` } });
  } catch (e) {
    console.error(e);
    const message = deploymentError(e) || adminDatabaseError(e);
    if (message) return fail(message, 500);
    if (action === "interview" || action === "interview-pdf") {
      return fail("Gagal mengambil data interview dari Google Sheets. Pastikan Apps Script versi terbaru sudah di-deploy dan sheet Interview dapat diakses.", 500);
    }
    return fail("Gagal mengambil data", 500);
  }
}
