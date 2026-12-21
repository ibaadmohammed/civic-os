
"use client";

import { usePathname } from "next/navigation";

export default function SidebarLayout({
  children,
  sidebar,
  navbar,
}: {
  children: React.ReactNode;
  sidebar: React.ReactNode;
  navbar: React.ReactNode;
}) {
  const pathname = usePathname();
  const isAuthoritiesRoute =
    pathname === "/authorities" || pathname.startsWith("/authorities/");

  if (isAuthoritiesRoute) {
    return (
      <div className="min-h-screen w-full max-w-[100vw] overflow-x-hidden bg-[var(--bg)] text-[var(--text-primary)] antialiased">
        {children}
      </div>
    );
  }

  return (
    <div className="flex min-h-screen w-full max-w-[100vw] overflow-x-hidden bg-[var(--bg)] text-[var(--text-primary)] antialiased">
      {sidebar}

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
