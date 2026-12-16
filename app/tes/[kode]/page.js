"use client";
import { useEffect, useRef, useState } from "react";
import { useParams } from "next/navigation";

async function api(action, body) {
  const r = await fetch(`/api/public/${action}`, { method: "POST", body: JSON.stringify(body) });
  const j = await r.json();
  if (!r.ok) throw Object.assign(new Error(j.error), { status: r.status });
  return j;
}
const clock = s => `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}`;

function Notice({ message }) {
  if (!message) return null;
  const failed = /gagal|bermasalah|periksa|salah|kedaluwarsa|mengikuti|belum dikonfigurasi|tidak merespons|tidak dapat terhubung|menolak akses|Apps Script/i.test(message);
  const saved = /tersimpan/i.test(message);
  const tone = failed ? "border-rose-200 bg-rose-50 text-rose-800" : saved ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-sky-200 bg-sky-50 text-sky-800";
  return <div role={failed ? "alert" : "status"} aria-live={failed ? "assertive" : "polite"} className={`flex items-center gap-3 rounded-xl border px-4 py-3 text-sm shadow-sm ${tone}`}>
    <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-white/80 font-bold">{failed ? "!" : saved ? "OK" : "i"}</span>
    <span>{message}</span>
  </div>;
}

export default function Test() {
  const { kode } = useParams();
  const [data, setData] = useState(null), [ans, setAns] = useState({}), [msg, setMsg] = useState("");
  const [now, setNow] = useState(Date.now()), [i, setI] = useState(0), [busy, setBusy] = useState(true), [confirmSubmit, setConfirmSubmit] = useState(false);
  const pending = useRef({}), offset = useRef(0), ending = useRef(false), queue = useRef(Promise.resolve(true));

  async function load() {
    const d = await api("session", { kode });
    offset.current = d.now - Date.now(); setData(d); setAns(d.jawaban);
  }
  useEffect(() => { load().catch(e => e.status !== 401 && setMsg(e.message)).finally(() => setBusy(false)); }, []);

  function flush() {
    queue.current = queue.current.then(async () => {
      const send = pending.current; pending.current = {};
      if (!Object.keys(send).length) return true;
      try { await api("answer", { kode, jawaban: send }); setMsg("Tersimpan"); return true; }
      catch { pending.current = { ...send, ...pending.current }; setMsg("Koneksi bermasalah, mencoba lagi"); return false; }
    });
    return queue.current;
  }
  async function submit() {
    if (ending.current) return;
    ending.current = true; setMsg("Mengirim jawaban...");
    setConfirmSubmit(false);
    try {
      if (!(await flush())) throw new Error("Jawaban belum tersimpan");
      setData(await api("submit", { kode }));
    }
    catch { setMsg("Gagal mengirim, mencoba lagi"); setTimeout(() => (ending.current = false), 3000); }
  }
  const running = data?.status === "BERJALAN";
  const t = now + offset.current, left = running ? Math.max(0, Math.ceil((data.end - t) / 1000)) : 0;
  const part = running ? Math.max(1, Math.floor((t - data.mulai) / 30000) + 1) : 1;
  useEffect(() => {
    const a = setInterval(() => setNow(Date.now()), 250), b = setInterval(flush, 5000);
    return () => { clearInterval(a); clearInterval(b); };
  }, []);
  useEffect(() => { if (running) flush(); }, [part]);
  useEffect(() => { if (running && left === 0) submit(); }, [now]);

  const set = (id, v) => { setAns(x => ({ ...x, [id]: v })); pending.current[id] = v; };

  async function start(e) {
    e.preventDefault(); setBusy(true); setMsg("");
    try { await api("start", { ...Object.fromEntries(new FormData(e.target)), kode }); await load(); }
    catch (x) { setMsg(x.message); }
    setBusy(false);
  }
  if (!data) return <div className="mx-auto my-8 max-w-lg">
    <form onSubmit={start} className="box space-y-5">
      <div>
        <p className="text-sm font-semibold uppercase tracking-wider text-teal-700">PT. Grafindo Mitrasemesta</p>
        <h1 className="mt-1 text-2xl font-bold">Tes {kode}</h1>
        <p className="mt-2 text-sm text-slate-500">Tanggal: {new Date().toLocaleDateString("id-ID", { timeZone: "Asia/Jakarta" })}</p>
      </div>
      <div className="space-y-3">
        <input className="in" name="nama" placeholder="Nama lengkap" autoComplete="name" required />
        <input className="in" name="hp" placeholder="Nomor HP" inputMode="tel" autoComplete="tel" required />
        <input className="in" name="akses" placeholder="Kode akses 4 angka" inputMode="numeric" pattern="[0-9]{4}" minLength={4} maxLength={4} autoComplete="one-time-code" required />
      </div>
      <button className="btn w-full" disabled={busy}>{busy ? "Memuat..." : "Mulai tes"}</button>
      <Notice message={msg} />
    </form>
  </div>;
  if (!running) return <div className="box my-8 space-y-3 text-center">
    <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-emerald-100 text-2xl font-bold text-emerald-700">OK</div>
    <p className="text-sm font-semibold uppercase tracking-wider text-teal-700">PT. Grafindo Mitrasemesta</p>
    <h1 className="text-2xl font-bold">Tes selesai</h1>
    <p className="text-slate-600">Jawaban sudah terkirim. Terima kasih telah mengikuti tes.</p>
    <a className="btn inline-flex" href="/">Kembali ke menu tes</a>
  </div>;

  const kp = kode === "KP";
  const items = kp ? data.soal.filter(q => q.bagian === part) : [data.soal[i]];
  return (<>
    <div className="sticky top-0 z-10 mb-4 flex justify-between border-b bg-[#f3f7f6] py-3 text-lg font-bold">
      <span>{kp ? `Bagian ${part}` : `Soal ${i + 1} dari ${data.soal.length}`}</span>
      {kp && <span className="text-amber-700">{Math.min(left, Math.max(0, Math.ceil((data.mulai + part * 30000 - t) / 1000)))} dtk</span>}
      <span>{clock(left)}</span>
    </div>
    {kp ? <div key={part} className="box mx-auto max-w-xs">
      <p className="mb-3 text-sm">Tulis angka terakhir dari hasil penjumlahan.</p>
      {items.map((q, n) => (<label key={q.id} className="mb-2 flex items-center justify-between text-2xl font-semibold">
        <span>{q.a} + {q.b}</span>
        <input autoFocus={n === 0} type="tel" inputMode="numeric" pattern="[0-9]*" enterKeyHint="next" autoComplete="off" className="in !w-16 text-center" value={ans[q.id] || ""}
          onChange={e => {
            const v = e.target.value.replace(/\D/g, "").slice(-1); set(q.id, v);
            if (v) e.target.closest("label").nextElementSibling?.querySelector("input")?.focus();
          }} /></label>))}
    </div> : items.map(q => <div key={q.id} className="box space-y-3">
      <p className="whitespace-pre-wrap text-lg">{q.teks}</p>
      {kode === "AN" ? ["a", "b", "c", "d"].map(k => (<label key={k} className="flex gap-3 rounded-lg border p-3">
        <input type="radio" name={q.id} checked={ans[q.id] === k} onChange={() => set(q.id, k)} />{k.toUpperCase()}. {q[k]}</label>))
        : <input className="in" inputMode={kode === "RA" ? "decimal" : "text"} placeholder="Jawaban" value={ans[q.id] || ""} onChange={e => set(q.id, e.target.value)} />}
    </div>)}
    {!kp && <><div className="my-4 flex flex-wrap gap-2">{data.soal.map((q, n) => (
      <button key={q.id} onClick={() => { setI(n); flush(); }} className={`h-10 w-10 rounded-lg border ${ans[q.id] ? "bg-teal-700 text-white" : "bg-white"} ${n === i ? "ring-2 ring-amber-500" : ""}`}>{n + 1}</button>))}</div>
      <button className="btn" onClick={() => setConfirmSubmit(true)}>Kirim jawaban</button></>}
    <div className="mx-auto mt-4 max-w-xl"><Notice message={msg} /></div>
    {confirmSubmit && <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/50 p-4">
      <div role="dialog" aria-modal="true" aria-labelledby="submit-title" className="w-full max-w-md space-y-4 rounded-2xl bg-white p-6 shadow-2xl">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wider text-teal-700">Konfirmasi</p>
          <h2 id="submit-title" className="mt-1 text-xl font-bold">Kirim jawaban sekarang?</h2>
        </div>
        <p className="text-slate-600">Pastikan jawaban sudah benar. Setelah dikirim, jawaban tidak dapat diubah.</p>
        <div className="flex justify-end gap-3">
          <button type="button" className="rounded-lg border border-slate-300 px-4 py-2 font-semibold text-slate-700 hover:bg-slate-50" onClick={() => setConfirmSubmit(false)}>Periksa kembali</button>
          <button type="button" className="btn" onClick={submit}>Ya, kirim</button>
        </div>
      </div>
    </div>}
  </>);
}
