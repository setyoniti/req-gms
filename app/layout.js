import "./globals.css";
export const metadata = {
  title: "Karier dan Rekrutmen | PT. Grafindo Mitrasemesta",
  description: "Portal tes online dan rekrutmen PT. Grafindo Mitrasemesta."
};
export default function Layout({ children }) {
  return (<html lang="id"><body className="flex min-h-screen flex-col">
    <header className="border-b border-white/10 bg-[#102a43] text-white shadow-lg">
      <div className="mx-auto flex w-full max-w-6xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <a href="/" className="flex items-center gap-3">
          <span className="grid h-11 w-11 place-items-center rounded-xl bg-teal-500 font-extrabold tracking-tight text-white shadow">GM</span>
          <span>
            <span className="block font-bold leading-tight">PT. Grafindo Mitrasemesta</span>
            <span className="mt-1 block text-xs tracking-[0.18em] text-slate-300">KARIER &amp; REKRUTMEN</span>
          </span>
        </a>
        <nav className="flex items-center gap-2 text-sm font-semibold">
          <a href="/" className="rounded-lg px-3 py-2 text-slate-200 transition hover:bg-white/10 hover:text-white">Beranda</a>
          <a href="/admin" className="rounded-lg bg-white/10 px-3 py-2 text-white transition hover:bg-white/20">Login Admin</a>
        </nav>
      </div>
    </header>
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6 sm:px-6 sm:py-8">{children}</main>
    <footer className="border-t border-slate-200 bg-white">
      <div className="mx-auto max-w-6xl px-4 py-4 text-sm text-slate-500 sm:px-6">
        Portal Rekrutmen · PT. Grafindo Mitrasemesta
      </div>
    </footer>
  </body></html>);
}
