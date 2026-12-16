import crypto from "crypto";
import { TESTS, db, dbMany, databaseErrorMessage, setCookie, getCookie, duration, finish } from "@/lib/core";

const fail = (error, status = 400) => Response.json({ error }, { status });

export async function POST(req, { params }) {
  try {
    const { action } = await params;
    const body = await req.json();
    if (Buffer.byteLength(String(process.env.SESSION_SECRET || "").trim()) < 32) {
      return fail("SESSION_SECRET belum dikonfigurasi dengan benar di environment deployment. Atur secret acak minimal 32 karakter, lalu deploy ulang.", 503);
    }
    if (action === "start") {
      const { kode } = body, nama = String(body.nama || "").trim().slice(0, 80), hp = String(body.hp || "").trim();
      if (!TESTS[kode]) return fail("Kategori tes tidak ditemukan");
      if (!nama || !/^(\+62|62|0)8\d{7,12}$/.test(hp)) return fail("Periksa nama dan nomor HP (contoh 081234567890)");
      const tanggal = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" });
      const [access, bundle] = await Promise.all([
        db("validateAccessCode", "", { code: String(body.akses || "") }),
        dbMany(["Sesi", "Soal"], { Sesi: { hp, tanggal }, Soal: { kode } })
      ]);
      if (!access.valid) return fail("Kode akses salah atau sudah kedaluwarsa. Minta kode baru dari HRD.");
      const soal = bundle.Soal.sort((a, b) => a.bagian - b.bagian || a.nomor - b.nomor);
      if (!soal.length) return fail("Soal belum tersedia");
      let s = bundle.Sesi.find(x => x.kode === kode);
      if (s && (s.status !== "BERJALAN" || s.nama.toLowerCase() !== nama.toLowerCase())) return fail("Nomor ini sudah mengikuti tes tersebut hari ini");
      if (!s) s = await db("upsert", "Sesi", { row: { id: crypto.randomUUID(), kode, tanggal, nama, hp, mulai: String(Date.now()), status: "BERJALAN", jawaban: "{}" } });
      await setCookie(`s_${kode}`, { id: s.id }, 7200);
      return Response.json({ ok: true });
    }
    const kode = body.kode, c = TESTS[kode] && (await getCookie(`s_${kode}`));
    if (!c) return fail("Sesi tidak ditemukan", 401);
    const bundle = await dbMany(["Sesi", "Soal"], { Sesi: { id: c.id }, Soal: { kode } });
    let s = bundle.Sesi[0];
    if (!s) return fail("Sesi tidak ditemukan", 401);
    const soal = bundle.Soal.sort((a, b) => a.bagian - b.bagian || a.nomor - b.nomor);
    const end = Number(s.mulai) + duration(kode, soal) * 1000;

    if (action === "answer") {
      const now = Date.now(), valid = new Map(soal.map(q => [q.id, q])), jawaban = {};
      for (const [id, v] of Object.entries(body.jawaban || {})) {
        const q = valid.get(id);
        if (!q) continue;
        const limit = kode === "KP" ? Math.min(end, Number(s.mulai) + q.bagian * 30000) : end;
        if (now <= limit + 10000) jawaban[id] = String(v).slice(0, 200);
      }
      if (Object.keys(jawaban).length) await db("answers", "Sesi", { row: { id: s.id, jawaban } });
      return Response.json({ ok: true });
    }
    if (action === "submit" || Date.now() > end + 10000) s = await finish(s, soal);
    return Response.json({
      status: s.status, now: Date.now(), mulai: Number(s.mulai), end, jawaban: JSON.parse(s.jawaban || "{}"),
      soal: soal.map(({ id, bagian, nomor, teks, a, b, c, d }) => ({ id, bagian: Number(bagian), nomor, teks, a, b, c, d }))
    });
  } catch (e) {
    console.error(e);
    const message = databaseErrorMessage(e);
    if (message) return fail(message, 503);
    return fail("Server bermasalah, coba lagi", 500);
  }
}
