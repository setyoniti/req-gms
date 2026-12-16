"use client";
import { Fragment, useEffect, useState } from "react";
import { IMPORT_TEMPLATES } from "@/lib/import-templates";

const K = ["KP", "AN", "RA", "GE"];
const INTERVIEW_FIELDS = [
  { key: "melamarJabatan", label: "Melamar jabatan" },
  { key: "komunikasi", label: "Komunikasi" },
  { key: "usia", label: "Usia", singleLine: true },
  { key: "softskill", label: "Soft skill" },
  { key: "hardskill", label: "Hard skill" },
  { key: "motivasi", label: "Motivasi" },
  { key: "pengalaman", label: "Pengalaman" },
  { key: "referensi", label: "Referensi" },
  { key: "riwayatKesehatan", label: "Riwayat kesehatan" },
  { key: "interviewer", label: "Nama interviewer", singleLine: true }
];
const CONCLUSIONS = ["Dapat disarankan", "Masih disarankan", "Tidak disarankan"];
const emptyInterview = () => ({
  tanggal: new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" }),
  melamarJabatan: "", komunikasi: "", usia: "", softskill: "", hardskill: "",
  motivasi: "", pengalaman: "", referensi: "", riwayatKesehatan: "",
  kesimpulan: "", catatan: "", interviewer: ""
});

function KpAnalysis({ detail }) {
  const parts = Object.entries(detail || {}).map(([bagian, value]) => ({
    bagian: Number(bagian),
    persen: Number(value.persen) || 0,
    benar: Number(value.benar) || 0,
    total: Number(value.total) || 0
  })).sort((a, b) => a.bagian - b.bagian);
  if (!parts.length) return <p>Data detail Tes Koran belum tersedia.</p>;

  const highest = Math.max(...parts.map(p => p.persen));
  const best = highest === 0 ? "semua bagian" : parts.filter(p => p.persen === highest).map(p => `Bagian ${p.bagian}`).join(", ");
  const width = Math.max(560, parts.length * 36), height = 220, padX = 42, padY = 24;
  const yAt = value => height - padY - (value / 100) * (height - padY * 2);
  const points = parts.map((p, i) => ({
    ...p,
    x: parts.length === 1 ? width / 2 : padX + i * (width - padX * 2) / (parts.length - 1),
    y: yAt(p.persen)
  }));
  return <details className="rounded-lg border p-3">
    <summary className="cursor-pointer font-semibold">Analisis Tes Koran · {parts.length} bagian</summary>
    <p className="my-3 rounded-lg bg-teal-50 p-3">Persentase tertinggi: <b>{best} · {highest}%</b></p>
    <div className="overflow-x-auto rounded-lg bg-slate-50 p-3">
      <svg className="h-56" style={{ width }} viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Grafik persentase jawaban benar Tes Koran per bagian">
        {[0, 50, 100].map(value => <g key={value}>
          <line x1={padX} x2={width - padX} y1={yAt(value)} y2={yAt(value)} stroke="#cbd5e1" strokeDasharray="4 4" />
          <text x="0" y={yAt(value) + 4} fontSize="12" fill="#475569">{value}%</text>
        </g>)}
        <polyline points={points.map(p => `${p.x},${p.y}`).join(" ")} fill="none" stroke="#0f766e" strokeWidth="3" />
        {points.map((p, i) => <g key={p.bagian}>
          <circle cx={p.x} cy={p.y} r="4" fill="#0f766e">
            <title>{`Bagian ${p.bagian}: ${p.persen}% (${p.benar}/${p.total})`}</title>
          </circle>
          {(i === 0 || i === parts.length - 1 || p.bagian % 5 === 0) &&
            <text x={p.x} y={height - 4} textAnchor="middle" fontSize="11" fill="#475569">{p.bagian}</text>}
        </g>)}
      </svg>
    </div>
    <p className="mt-2 text-sm text-slate-600">Arah garis menunjukkan perubahan persentase; arahkan kursor ke titik untuk melihat detail.</p>
    <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-6">
      {parts.map(p => <div key={p.bagian} className="rounded-lg border bg-white p-2 text-sm">
        <span className="block text-slate-500">Bagian {p.bagian}</span>
        <b>{p.persen}%</b><span className="ml-1 text-slate-500">({p.benar}/{p.total})</span>
      </div>)}
    </div>
  </details>;
}

export default function Admin() {
  const [date, setDate] = useState(new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Jakarta" }));
  const [rows, setRows] = useState(null), [msg, setMsg] = useState(""), [find, setFind] = useState("");
  const [resultsLoading, setResultsLoading] = useState(false);
  const [authenticated, setAuthenticated] = useState(false), [authReady, setAuthReady] = useState(false);
  const [accessCode, setAccessCode] = useState(null), [now, setNow] = useState(Date.now());
  const [templateCode, setTemplateCode] = useState("KP");
  const [interviewTarget, setInterviewTarget] = useState(null);
  const [interviewForm, setInterviewForm] = useState(null);
  const [interviewLoading, setInterviewLoading] = useState(false);
  const [interviewSaving, setInterviewSaving] = useState(false);
  const [interviewSaved, setInterviewSaved] = useState(false);
  const [interviewPdfDownloading, setInterviewPdfDownloading] = useState(false);
  const [interviewError, setInterviewError] = useState("");

  useEffect(() => {
    let active = true;
    fetch("/api/admin/session", { cache: "no-store" })
      .then(async r => {
        if (!r.ok) throw new Error("Gagal memeriksa sesi admin");
        return r.json();
      })
      .then(data => { if (active) setAuthenticated(data.authenticated); })
      .catch(() => { if (active) setMsg("Tidak dapat memeriksa sesi admin. Coba muat ulang halaman."); })
      .finally(() => { if (active) setAuthReady(true); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!accessCode) return;
    const timer = setInterval(() => {
      const current = Date.now();
      setNow(current);
      if (accessCode.remainingAtReceipt - (current - accessCode.receivedAt) <= 0) clearInterval(timer);
    }, 1000);
    return () => clearInterval(timer);
  }, [accessCode]);

  async function call(url, opt) {
    setMsg("Memproses...");
    try {
      const r = await fetch(`/api/admin/${url}`, opt), j = await r.json();
      if (r.status === 401) setAuthenticated(false);
      setMsg(r.ok ? j.message || "" : j.error || "Permintaan gagal");
      return r.ok ? j : null;
    } catch (e) {
      console.error(e);
      setMsg("Koneksi ke server gagal. Coba lagi.");
      return null;
    }
  }
  const load = async () => {
    if (resultsLoading) return;
    setResultsLoading(true);
    try {
      const j = await call(`results?date=${date}`);
      if (j) setRows(j.data);
    } finally {
      setResultsLoading(false);
    }
  };
  const generateAccessCode = async () => {
    const startedAt = Date.now();
    const j = await call("generate-code", { method: "POST", body: "{}" });
    if (j) {
      const receivedAt = Date.now();
      setAccessCode({ ...j, receivedAt, remainingAtReceipt: Math.max(0, Number(j.expiresAt) - Number(j.serverNow) - (receivedAt - startedAt)) });
      setNow(receivedAt);
    }
  };
  const form = e => { e.preventDefault(); return new FormData(e.target); };
  const cell = (kode, t) => {
    if (!t) return "Belum dikerjakan";
    if (t.status === "BERJALAN") return "Sedang dikerjakan";
    if (kode === "KP") return `${t.skor}%`;
    if (kode === "GE") return `${t.totalPoin} poin`;
    return `${t.benar}/${t.total}`;
  };
  const secondsLeft = accessCode ? Math.max(0, Math.ceil((accessCode.remainingAtReceipt - (now - accessCode.receivedAt)) / 1000)) : 0;
  const example = IMPORT_TEMPLATES[templateCode];
  const filteredRows = rows ? rows.filter(p => `${p.nama} ${p.hp}`.toLowerCase().includes(find.toLowerCase())) : [];
  const messageFailed = /gagal|tidak|salah|akses|belum diatur|belum dikonfigurasi|Apps Script/i.test(msg);
  const messageTone = messageFailed ? "border-rose-200 bg-rose-50 text-rose-800" : "border-sky-200 bg-sky-50 text-sky-800";
  const openInterview = async person => {
    setInterviewTarget(person);
    setInterviewForm(emptyInterview());
    setInterviewSaved(false);
    setInterviewError("");
    setInterviewLoading(true);
    try {
      const response = await fetch(`/api/admin/interview?id=${encodeURIComponent(person.id)}`, { cache: "no-store" });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Gagal memuat data interview");
      if (result.data) {
        setInterviewForm({ ...emptyInterview(), ...result.data });
        setInterviewSaved(true);
      }
    } catch (error) {
      setInterviewError(error.message || "Gagal memuat data interview");
    } finally {
      setInterviewLoading(false);
    }
  };
  const saveInterview = async event => {
    event.preventDefault();
    if (!interviewTarget || !interviewForm) return;
    if (!interviewForm.kesimpulan) {
      setInterviewError("Pilih kesimpulan interview");
      return;
    }
    setInterviewSaving(true);
    setInterviewError("");
    try {
      const response = await fetch("/api/admin/save-interview", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          candidateId: interviewTarget.id,
          sourceDate: interviewTarget.tanggal,
          form: interviewForm
        })
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Gagal menyimpan interview");
      setInterviewForm({ ...interviewForm, ...result.data });
      setInterviewSaved(true);
      setInterviewError(result.message || "Hasil interview tersimpan");
    } catch (error) {
      setInterviewError(error.message || "Gagal menyimpan interview");
    } finally {
      setInterviewSaving(false);
    }
  };
  const downloadInterviewPdf = async () => {
    if (!interviewTarget) return;
    setInterviewPdfDownloading(true);
    setInterviewError("");
    try {
      const response = await fetch(`/api/admin/interview-pdf?id=${encodeURIComponent(interviewTarget.id)}`, {
        cache: "no-store"
      });
      const contentType = response.headers.get("content-type") || "";
      if (!response.ok || !contentType.toLowerCase().includes("application/pdf")) {
        const result = await response.json().catch(() => null);
        if (response.status === 401) setAuthenticated(false);
        throw new Error(result?.error || "Server tidak mengirim file PDF yang valid. Coba simpan interview lalu unduh kembali.");
      }
      const pdf = await response.blob();
      if (!pdf.size) throw new Error("File PDF kosong. Coba unduh kembali.");
      const url = URL.createObjectURL(pdf);
      const link = document.createElement("a");
      link.href = url;
      link.download = `hasil-interview-${interviewForm?.tanggal || "kandidat"}.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setInterviewError("PDF berhasil diunduh.");
    } catch (error) {
      setInterviewError(error.message || "Gagal mengunduh PDF interview. Coba lagi.");
    } finally {
      setInterviewPdfDownloading(false);
    }
  };
  const interviewScore = kode => {
    const result = interviewTarget?.tes[kode];
    if (!result) return "Belum dikerjakan";
    if (result.status !== "SELESAI") return "Sedang dikerjakan";
    if (kode === "KP") return `${result.skor}%`;
    if (kode === "GE") return `${result.totalPoin} poin`;
    return `${result.benar}/${result.total}`;
  };

  if (!authReady) return <p role="status">Memeriksa sesi admin...</p>;
  if (!authenticated) return <form className="box mx-auto my-8 flex max-w-sm flex-col gap-3" onSubmit={async e => {
    const f = form(e);
    if (await call("login", { method: "POST", body: JSON.stringify(Object.fromEntries(f)) })) {
      setAuthenticated(true);
      setRows(null);
      setAccessCode(null);
    }
  }}>
    <div>
      <p className="text-sm font-semibold uppercase tracking-wider text-teal-700">PT. Grafindo Mitrasemesta</p>
      <h1 className="mt-1 text-2xl font-bold">Masuk ke dashboard HRD</h1>
      <p className="mt-2 text-sm text-slate-500">Masuk untuk mengelola peserta dan hasil rekrutmen.</p>
    </div>
    <input className="in" name="user" placeholder="Username" autoComplete="username" required />
    <input className="in" name="password" type="password" placeholder="Password" autoComplete="current-password" required />
    <button className="btn">Masuk</button>
    {msg && <p role="alert" className={`rounded-xl border px-4 py-3 text-sm ${messageTone}`}>{msg}</p>}
  </form>;

  return <div className="space-y-4">
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="text-sm font-semibold uppercase tracking-wider text-teal-700">PT. Grafindo Mitrasemesta</p>
        <h1 className="mt-1 text-2xl font-bold text-slate-900">Dashboard Rekrutmen</h1>
        <p className="mt-1 text-sm text-slate-500">Kelola kode akses, peserta, dan hasil seleksi.</p>
      </div>
    </div>
    <div className="box flex flex-wrap gap-3">
      <input type="date" className="in !w-auto" value={date} onChange={e => { setDate(e.target.value); setRows(null); }} />
      <button className="btn" onClick={load} disabled={resultsLoading}>
        {resultsLoading ? "Mengambil hasil..." : "Tampilkan hasil"}
      </button>
      {rows && <a className="btn" href={`/api/admin/export?date=${date}`}>Export Excel</a>}
      <input className="in !w-56" placeholder="Cari nama / HP" value={find} onChange={e => setFind(e.target.value)} />
    </div>

    <section className="box space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-bold">Kode akses tes</h2>
          <p className="text-sm text-slate-600">Satu kode angka berlaku untuk semua kategori selama 1 menit.</p>
        </div>
        <button type="button" className="btn" onClick={generateAccessCode}>Buat kode akses 1 menit</button>
      </div>
      {accessCode && secondsLeft > 0 && <div aria-live="polite" className="rounded-lg bg-teal-50 p-4">
        <p className="text-sm">Bagikan kode ini beserta tautan kategori tes yang sesuai:</p>
        <p className="my-2 font-mono text-4xl font-bold tracking-[0.3em] text-teal-800">{accessCode.code}</p>
        <p className="font-semibold">Berlaku {secondsLeft} detik lagi. Membuat kode baru akan membatalkan kode ini.</p>
      </div>}
      {accessCode && secondsLeft === 0 && <p role="status" className="font-semibold text-red-700">Kode sudah kedaluwarsa. Buat kode baru untuk memulai sesi berikutnya.</p>}
      <div className="flex flex-wrap gap-3">
        {K.map(k => <a key={k} className="text-teal-700 underline" href={`/tes/${k}`}>Tautan Tes {k}</a>)}
      </div>
    </section>

    {rows && <section className="box space-y-3">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-bold">Hasil peserta</h2>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-sm">{filteredRows.length} peserta</span>
      </div>
      <div className="overflow-x-auto">
        <table className="min-w-full border-separate border-spacing-0 text-left">
          <thead className="bg-slate-50"><tr>{["Nama", "No. HP", "KP (%)", "AN Nilai", "RA Nilai", "GE Total Poin", "Tindakan"].map(h => <th key={h} className="whitespace-nowrap border-b px-4 py-3 text-sm font-semibold text-slate-600">{h}</th>)}</tr></thead>
          <tbody>{filteredRows.map(p => <Fragment key={p.id}>
            <tr className="transition-colors hover:bg-slate-50">
              <td className="border-b px-4 py-3 font-medium">{p.nama}</td>
              <td className="whitespace-nowrap border-b px-4 py-3 text-slate-600">{p.hp}</td>
              {K.map(k => <td key={k} className="whitespace-nowrap border-b px-4 py-3">{cell(k, p.tes[k])}</td>)}
              <td className="whitespace-nowrap border-b px-4 py-3">
                <button type="button" className="btn !px-3 !py-2" onClick={() => openInterview(p)}>Interview</button>
              </td>
            </tr>
            {p.tes.KP && <tr className="bg-slate-50"><td className="px-4 py-3" colSpan={K.length + 3}><KpAnalysis detail={p.tes.KP.detail} /></td></tr>}
          </Fragment>)}</tbody>
        </table>
        {!filteredRows.length && <p className="p-4 text-center text-sm text-slate-500">
          {rows.length ? "Tidak ada peserta yang cocok dengan pencarian." : "Belum ada peserta pada tanggal ini."}
        </p>}
      </div>
    </section>}

    <section className="box space-y-3">
      <h2 className="font-bold">Contoh format Excel soal</h2>
      <p className="text-sm text-slate-600">Baris pertama wajib judul kolom. Isi soal dimulai dari baris kedua. Pilih kategori untuk melihat contoh dan mengunduh template.</p>
      <div className="flex flex-wrap gap-2">{K.map(k => <button key={k} type="button" aria-pressed={templateCode === k}
        className={`btn ${templateCode === k ? "bg-teal-800" : ""}`} onClick={() => setTemplateCode(k)}>{k}</button>)}</div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm">{example.note}</p>
        <a className="btn" href={`/api/admin/template?kode=${templateCode}`}>Unduh template {templateCode} (.xlsx)</a>
      </div>
      <div className="overflow-x-auto"><table className="w-full min-w-max text-left text-sm">
        <thead><tr>{example.headers.map(header => <th key={header} className="border-b p-2">{header}</th>)}</tr></thead>
        <tbody>{example.rows.map((row, i) => <tr key={i}>{row.map((value, j) => <td key={j} className="border-b p-2">{value || <span className="text-slate-400">(kosong)</span>}</td>)}</tr>)}</tbody>
      </table></div>
    </section>

    <form className="box flex flex-wrap items-center gap-3" onSubmit={e => call("import", { method: "POST", body: form(e) })}>
      <b>Import soal</b><select name="kode" className="in !w-auto">{K.map(k => <option key={k}>{k}</option>)}</select>
      <input type="file" name="file" accept=".xlsx" required /><button className="btn">Import (ganti soal lama)</button>
    </form>
    {msg && <p role={messageFailed ? "alert" : "status"} className={`rounded-xl border px-4 py-3 text-sm ${messageTone}`}>{msg}</p>}
    {interviewTarget && <div className="fixed inset-0 z-30 grid place-items-center bg-slate-950/55 p-3 sm:p-6"
      onMouseDown={event => { if (event.target === event.currentTarget && !interviewSaving) setInterviewTarget(null); }}>
      <form role="dialog" aria-modal="true" aria-labelledby="interview-title"
        className="flex max-h-[94vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl bg-white shadow-2xl"
        onSubmit={saveInterview}>
        <div className="flex items-start justify-between gap-4 border-b bg-teal-900 px-5 py-4 text-white">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.18em] text-teal-100">PT. Grafindo Mitrasemesta</p>
            <h2 id="interview-title" className="mt-1 text-xl font-bold">{interviewSaved ? "Edit hasil interview" : "Form interview kandidat"}</h2>
          </div>
          <button type="button" className="rounded-lg px-3 py-1 text-sm hover:bg-white/10"
            onClick={() => setInterviewTarget(null)} disabled={interviewSaving}>Tutup</button>
        </div>
        <div className="space-y-5 overflow-y-auto p-5">
          {interviewError && <p role={interviewSaved ? "status" : "alert"}
            className={`rounded-xl border px-4 py-3 text-sm ${interviewSaved ? "border-emerald-200 bg-emerald-50 text-emerald-800" : "border-amber-200 bg-amber-50 text-amber-900"}`}>
            {interviewError}
          </p>}
          {interviewLoading || !interviewForm ? <p role="status">Memuat data interview...</p> : <>
            <section className="grid gap-3 rounded-xl bg-slate-50 p-4 sm:grid-cols-2">
              <div><p className="text-xs font-semibold uppercase text-slate-500">Nama kandidat</p><p className="mt-1 font-bold">{interviewTarget.nama}</p></div>
              <div><p className="text-xs font-semibold uppercase text-slate-500">Nomor HP</p><p className="mt-1 font-bold">{interviewTarget.hp}</p></div>
              <div className="sm:col-span-2"><p className="text-xs font-semibold uppercase text-slate-500">Tanggal data tes</p><p className="mt-1 font-bold">{interviewTarget.tanggal}</p></div>
              <div className="sm:col-span-2">
                <p className="mb-2 text-xs font-semibold uppercase text-slate-500">Hasil tes otomatis</p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {[["KP (%)", interviewScore("KP")], ["AN Nilai", interviewScore("AN")],
                    ["RA Nilai", interviewScore("RA")], ["GE Total Poin", interviewScore("GE")]].map(([label, value]) =>
                    <div key={label} className="rounded-lg border border-teal-100 bg-white p-3">
                      <p className="text-xs text-slate-500">{label}</p><p className="mt-1 font-bold text-teal-800">{value}</p>
                    </div>)}
                </div>
              </div>
            </section>
            <label className="block text-sm font-semibold">Tanggal interview
              <input className="in mt-1" type="date" required value={interviewForm.tanggal || ""}
                onChange={event => setInterviewForm({ ...interviewForm, tanggal: event.target.value })} />
            </label>
            <section className="grid gap-4 sm:grid-cols-2">
              {INTERVIEW_FIELDS.map(field => <label key={field.key} className="block text-sm font-semibold">
                {field.label} <span className="text-rose-600">*</span>
                {field.singleLine
                  ? <input className="in mt-1" required maxLength={3000} value={interviewForm[field.key] || ""}
                    onChange={event => setInterviewForm({ ...interviewForm, [field.key]: event.target.value })} />
                  : <textarea className="in mt-1 min-h-20 resize-y" rows={3} required maxLength={3000} value={interviewForm[field.key] || ""}
                    onChange={event => setInterviewForm({ ...interviewForm, [field.key]: event.target.value })} />}
              </label>)}
            </section>
            <fieldset>
              <legend className="mb-2 text-sm font-semibold">Kesimpulan <span className="text-rose-600">*</span></legend>
              <div className="grid gap-2 sm:grid-cols-3">
                {CONCLUSIONS.map(value => <button key={value} type="button" aria-pressed={interviewForm.kesimpulan === value}
                  className={`rounded-xl border p-3 text-sm font-medium transition ${interviewForm.kesimpulan === value ? "border-teal-700 bg-teal-50 text-teal-900" : "border-slate-200 hover:border-teal-300"}`}
                  onClick={() => setInterviewForm({ ...interviewForm, kesimpulan: value })}>{value}</button>)}
              </div>
            </fieldset>
            <label className="block text-sm font-semibold">Catatan tambahan <span className="font-normal text-slate-500">(opsional)</span>
              <textarea className="in mt-1 min-h-24 resize-y" rows={3} maxLength={3000} value={interviewForm.catatan || ""}
                onChange={event => setInterviewForm({ ...interviewForm, catatan: event.target.value })} />
            </label>
          </>}
        </div>
        {!interviewLoading && interviewForm && <div className="flex flex-wrap items-center justify-between gap-3 border-t bg-slate-50 px-5 py-4">
          <div className="flex flex-wrap gap-2">
            {interviewSaved && <button type="button" className="btn !bg-slate-700"
              onClick={downloadInterviewPdf} disabled={interviewPdfDownloading || interviewSaving}>
              {interviewPdfDownloading ? "Menyiapkan PDF..." : "Unduh PDF"}
            </button>}
            <button type="button" className="btn !bg-slate-200 !text-slate-800 hover:!bg-slate-300"
              onClick={() => setInterviewTarget(null)} disabled={interviewSaving}>Tutup</button>
          </div>
          <button type="submit" className="btn" disabled={interviewSaving}>
            {interviewSaving ? "Menyimpan..." : interviewSaved ? "Simpan perubahan" : "Simpan interview"}
          </button>
        </div>}
      </form>
    </div>}
  </div>;
}
