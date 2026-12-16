const T = [["KP", "Tes Koran", "Jumlahkan angka, 30 detik per bagian", 20], ["AN", "Tes Logika", "20 soal pilihan ganda", 10],
  ["RA", "Tes Matematika", "20 soal jawaban angka", 40], ["GE", "Tes GE", "Jawaban singkat berupa teks", 10]];
export default function Home() {
  return <div className="space-y-8">
    <section className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#102a43] via-[#174866] to-teal-700 px-6 py-10 text-white shadow-xl sm:px-10 sm:py-14">
      <div className="absolute -right-12 -top-20 h-64 w-64 rounded-full border-[32px] border-white/5" />
      <div className="relative max-w-2xl">
        <p className="text-sm font-semibold uppercase tracking-[0.2em] text-teal-200">PT. Grafindo Mitrasemesta</p>
        <h1 className="mt-3 text-3xl font-bold leading-tight sm:text-4xl">Mulai perjalanan karier Anda</h1>
        <p className="mt-4 max-w-xl text-slate-200">Pilih kategori tes rekrutmen yang diberikan oleh tim HRD. Pastikan Anda menyiapkan waktu sebelum memulai.</p>
        <div className="mt-6 flex flex-wrap gap-2 text-sm">
          <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1.5">4 kategori tes</span>
          <span className="rounded-full border border-white/20 bg-white/10 px-3 py-1.5">Portal tes online</span>
        </div>
      </div>
    </section>
    <section className="space-y-4">
      <div>
        <h2 className="text-2xl font-bold">Pilih kategori tes</h2>
        <p className="mt-1 text-slate-500">Buka kategori yang sesuai dengan instruksi HRD.</p>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {T.map(([k, name, description, minutes]) => <a key={k} href={`/tes/${k}`}
          className="group box flex items-center gap-4 transition duration-200 hover:-translate-y-0.5 hover:border-teal-300 hover:shadow-lg">
          <span className="grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-teal-50 text-xl font-extrabold text-teal-800 transition group-hover:bg-teal-700 group-hover:text-white">{k}</span>
          <span className="min-w-0 flex-1">
            <b className="block text-lg text-slate-900">{name}</b>
            <span className="mt-1 block text-sm text-slate-600">{description}</span>
            <span className="mt-3 inline-flex rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">{minutes} menit</span>
          </span>
          <span aria-hidden="true" className="text-2xl text-slate-300 transition group-hover:translate-x-1 group-hover:text-teal-700">&rarr;</span>
        </a>)}
      </div>
    </section>
  </div>;
}
