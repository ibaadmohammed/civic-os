
import SidebarServer from "@/components/global/SidebarServer";

export default function SidebarLayout({
  children,
  navbar,
}: {
  children: React.ReactNode;
  navbar: React.ReactNode;
}) {
  return (
    <div className="flex min-h-screen bg-[var(--bg)] text-[var(--text-primary)] overflow-x-hidden max-w-[100vw]">
      <SidebarServer />

      <div className="flex-1 flex flex-col min-h-screen min-w-0 lg:ml-64">
        {navbar}

        <main className="flex-1 min-w-0 overflow-x-hidden bg-[var(--bg)] text-[var(--text-primary)]">
          {children}
        </main>
      </div>
    </div>
  );
}
