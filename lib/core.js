import crypto from "crypto";
import { cookies } from "next/headers";

export const TESTS = { KP: 1200, AN: 600, RA: 2400, GE: 600 };

export async function db(action, sheet, extra = {}) {
  if (!process.env.APPS_SCRIPT_URL) throw new Error("APPS_SCRIPT_URL belum diatur");
  if (!process.env.APPS_SCRIPT_SECRET) throw new Error("APPS_SCRIPT_SECRET belum diatur");
  let r;
  try {
    r = await fetch(process.env.APPS_SCRIPT_URL, {
      method: "POST",
      cache: "no-store",
      signal: AbortSignal.timeout(30000),
      body: JSON.stringify({ secret: process.env.APPS_SCRIPT_SECRET, action, sheet, ...extra })
    });
  } catch (error) {
    if (error instanceof Error && (error.name === "TimeoutError" || error.name === "AbortError")) {
      throw new Error("Apps Script tidak merespons dalam 30 detik. Periksa deployment dan koneksi Google Sheets.");
    }
    throw new Error("Tidak dapat terhubung ke Apps Script. Pastikan APPS_SCRIPT_URL memakai URL Web App yang berakhiran /exec.");
  }
  let j;
  try {
    j = await r.json();
  } catch {
    throw new Error(`Apps Script memberikan respons yang bukan JSON (HTTP ${r.status}). Periksa URL Web App dan akses deployment.`);
  }
  if (!r.ok) throw new Error(`Apps Script menolak permintaan (HTTP ${r.status}). Periksa akses Web App.`);
  if (!j || typeof j !== "object") throw new Error("Format respons Apps Script tidak valid.");
  if (j.error) {
    if (String(j.error).includes("Sheet tidak diizinkan")) {
      throw new Error("Apps Script belum diperbarui untuk mengenali sheet yang diminta. Deploy versi terbaru dari apps-script/Code.gs.");
    }
    throw new Error(j.error);
  }
  if (!Object.prototype.hasOwnProperty.call(j, "data")) throw new Error("Respons Apps Script tidak berisi data yang diharapkan.");
  return j.data;
}

export function databaseErrorMessage(error) {
  if (!(error instanceof Error)) return null;
  if (error.message.startsWith("SESSION_SECRET belum diatur")) {
    return "SESSION_SECRET belum dikonfigurasi dengan benar di environment deployment. Atur secret acak minimal 32 karakter, lalu deploy ulang.";
  }
  if (error.message === "APPS_SCRIPT_URL belum diatur" || error.message === "APPS_SCRIPT_SECRET belum diatur") {
    return "Koneksi spreadsheet belum dikonfigurasi di environment deployment. Atur APPS_SCRIPT_URL dan APPS_SCRIPT_SECRET, lalu deploy ulang aplikasi.";
  }
  if (error.message === "Akses ditolak") {
    return "Apps Script menolak akses. Samakan APPS_SCRIPT_SECRET di environment deployment dengan Script Property SECRET.";
  }
  if (error.message === "Action tidak diizinkan") {
    return "Apps Script belum diperbarui. Deploy versi terbaru dari apps-script/Code.gs.";
  }
  if (error.message.startsWith("Apps Script belum diperbarui")) return error.message;
  if (error.message.startsWith("Apps Script ") || error.message.startsWith("Tidak dapat terhubung ke Apps Script")) {
    return error.message;
  }
  return null;
}
export async function dbMany(sheets, filters = {}) {
  try {
    return await db("listMany", "", { sheets, filters });
  } catch (error) {
    const unsupportedBatchRead = error instanceof Error && (
      error.message.includes("Apps Script belum diperbarui") ||
      error.message === "Action tidak diizinkan"
    );
    if (!unsupportedBatchRead) throw error;
    const entries = await Promise.all(sheets.map(async sheet => {
      const rows = await db("list", sheet);
      const criteria = Object.entries(filters[sheet] || {});
      return [sheet, criteria.length
        ? rows.filter(row => criteria.every(([key, value]) => row[key] === String(value)))
        : rows];
    }));
    return Object.fromEntries(entries);
  }
}
const sessionSecret = () => {
  const secret = String(process.env.SESSION_SECRET || "").trim();
  if (Buffer.byteLength(secret) < 32) throw new Error("SESSION_SECRET belum diatur atau kurang dari 32 karakter");
  return secret;
};
const mac = s => crypto.createHmac("sha256", sessionSecret()).update(s).digest("base64url");
export async function setCookie(name, data, seconds) {
  const p = Buffer.from(JSON.stringify({ ...data, exp: Date.now() + seconds * 1000 })).toString("base64url");
  (await cookies()).set(name, `${p}.${mac(name + p)}`, { httpOnly: true, sameSite: "lax", path: "/", maxAge: seconds, secure: process.env.NODE_ENV === "production" });
}
export async function getCookie(name) {
  const [p, s] = ((await cookies()).get(name)?.value || "").split(".");
  if (!p || s !== mac(name + p)) return null;
  const d = JSON.parse(Buffer.from(p, "base64url"));
  return d.exp > Date.now() ? d : null;
}
export function checkPassword(pw) {
  const [salt, hash] = String(process.env.ADMIN_PASSWORD_HASH || "").trim().split(":");
  if (!salt || !hash) return false;
  const a = crypto.scryptSync(pw, salt, 32), b = Buffer.from(hash, "hex");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

const norm = v => String(v ?? "").trim().toLowerCase().replace(/\s+/g, " ");
const num = v => (norm(v) === "" ? NaN : Number(norm(v).replace(",", ".")));
const list = v => String(v || "").split(";").map(norm).filter(Boolean);

export function score(kode, soal, jawab) {
  const detail = {};
  let benar = 0, poin = 0;
  for (const q of soal) {
    const a = norm(jawab[q.id]);
    let ok = false;
    if (kode === "KP") {
      const key = q.kunci !== "" ? Number(q.kunci) : (Number(q.a) + Number(q.b)) % 10;
      ok = a !== "" && Number(a) === key;
      const d = (detail[q.bagian] ||= { benar: 0, salah: 0, kosong: 0, total: 0 });
      d.total++; d[a === "" ? "kosong" : ok ? "benar" : "salah"]++;
    } else if (kode === "AN") ok = a === norm(q.kunci);
    else if (kode === "RA") ok = num(a) === num(q.kunci);
    else {
      const p = list(q.kunci).includes(a) ? 2 : list(q.mendekati).includes(a) ? 1 : 0;
      poin += p; ok = p === 2; detail[q.nomor] = p;
    }
    if (ok) benar++;
  }
  const pct = (x, y) => (y ? Math.round((x / y) * 10000) / 100 : 0);
  if (kode === "KP") Object.values(detail).forEach(d => (d.persen = pct(d.benar, d.total)));
  const skor = kode === "KP" ? Math.max(0, ...Object.values(detail).map(d => d.persen))
    : kode === "GE" ? pct(poin, soal.length * 2) : pct(benar, soal.length);
  return { skor, benar, total: soal.length, detail: JSON.stringify(detail) };
}

export const soalOf = async kode => (await db("list", "Soal")).filter(q => q.kode === kode)
  .sort((x, y) => x.bagian - y.bagian || x.nomor - y.nomor);
export const duration = (kode, soal) => kode === "KP" ? Math.min(1200, new Set(soal.map(q => q.bagian)).size * 30) : TESTS[kode];

export async function finish(s, soal) {
  if (s.status !== "BERJALAN") return s;
  return db("upsert", "Sesi", { row: { id: s.id, status: "SELESAI", selesai: new Date().toISOString(),
    ...score(s.kode, soal, JSON.parse(s.jawaban || "{}")) } });
}
