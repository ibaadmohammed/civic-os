
"use client";

import { usePathname } from "next/navigation";

export default function SidebarLayout({
  children,
  sidebar,
  navbar,
  footer,
}: {
  children: React.ReactNode;
  sidebar: React.ReactNode;
  navbar: React.ReactNode;
  footer?: React.ReactNode;
}) {
  const pathname = usePathname();
  const isAuthoritiesRoute =
    pathname === "/authorities" || pathname.startsWith("/authorities/");

  if (isAuthoritiesRoute) {
    return (
      <div className="flex min-h-screen w-full max-w-[100vw] flex-col overflow-x-hidden bg-[var(--bg)] text-[var(--text-primary)] antialiased">
        <div className="flex-1">{children}</div>
        {footer}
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

        {footer}
      </div>
    </div>
  );
}
