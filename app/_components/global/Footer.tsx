
export default function Footer() {
  return (
    <footer className="border-t border-border bg-[var(--surface)]">
      <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-4 px-6 py-8 text-center sm:flex-row sm:text-left">
        <p className="text-xs text-[var(--text-muted,var(--text-body))]">
          © {new Date().getFullYear()} Team Reformers · Talha, Ibaad, Maliha ·
          Osmania University
        </p>
      </div>
    </footer>
  );
}
