export default function Footer() {
  return (
    <footer className="border-t border-border bg-white">
      <div className="mx-auto flex w-full max-w-6xl flex-col items-center justify-between gap-4 px-6 py-8 text-center sm:flex-row sm:text-left">
        
        <p className="text-xs text-gray-500">
          © {new Date().getFullYear()} Team Reformers · Talha, Ibaad, Maliha ·
          Osmania University
        </p>
      </div>
    </footer>
  );
}
