
import SidebarServer from "@/components/global/SidebarServer";

export default function SidebarLayout({
  children,
  navbar,
}: {
  children: React.ReactNode;
  navbar: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen w-full max-w-[100vw] overflow-x-hidden bg-[var(--bg)] text-[var(--text-primary)] antialiased">
      <SidebarServer />

      <div className="flex min-h-screen min-w-0 flex-1 flex-col lg:ml-64">
        {navbar}

        <main className="relative min-w-0 flex-1 overflow-x-hidden bg-[var(--bg)] text-[var(--text-primary)]">
          <div className="min-h-full w-full">
            {children}
          </div>
        </main>
      </div>
    </div>
  );
}
