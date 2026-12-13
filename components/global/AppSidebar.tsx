
"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";
import { signOut, useSession } from "next-auth/react";
import { useUIStore } from "@/app/_store/ui";
import {
  LayoutDashboard,
  Trophy,
  ShieldCheck,
  Leaf,
  Menu,
  X,
  Route,
  LogOut,
  User as UserIcon,
  FileText,
} from "lucide-react";

type SidebarUser = {
  name: string | null;
  email: string | null;
  image: string | null;
};

const NAV_ITEMS = [
  { label: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { label: "Reports Feed", href: "/feed", icon: FileText },
  { label: "Leaderboard", href: "/leaderboard", icon: Trophy },
  { label: "Smart Route", href: "/smart-route", icon: Route },
];

export function PageShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="max-lg:px-4 max-lg:overflow-x-hidden w-full min-w-0">
      {children}
    </div>
  );
}

export default function AppSidebar({
  user: serverUser,
}: {
  user?: SidebarUser | null;
}) {
  const pathname = usePathname();
  const { sidebarOpen, setSidebarOpen, toggleSidebar } = useUIStore();
  const { data: session } = useSession();

  const user: SidebarUser | null = session?.user
    ? {
        name: session.user.name ?? null,
        email: session.user.email ?? null,
        image: (session.user as any).image ?? session.user.image ?? null,
      }
    : serverUser ?? null;

  useEffect(() => {
    if (window.innerWidth < 1024) setSidebarOpen(false);
  }, []);

  useEffect(() => {
    if (window.innerWidth < 1024) setSidebarOpen(false);
  }, [pathname]);

  function isActive(href: string) {
    return pathname === href;
  }

  function closeMobileMenu() {
    if (window.innerWidth < 1024) setSidebarOpen(false);
  }

  const initials = user?.name
    ? user.name.split(" ").map((w) => w[0]).slice(0, 2).join("").toUpperCase()
    : "?";

  return (
    <>
      {sidebarOpen && (
        <button
          type="button"
          aria-label="Close menu"
          className="fixed inset-0 bg-black/40 z-[9995] lg:hidden border-0 p-0 cursor-pointer"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`border-r border-gray-100 dark:border-slate-800 flex flex-col fixed h-full bg-white dark:bg-slate-950 z-[9996] overflow-hidden transition-transform duration-300 ease-in-out ${
          sidebarOpen
            ? "translate-x-0 w-64"
            : "-translate-x-full lg:translate-x-0 lg:w-20"
        }`}
      >
        <div className="absolute -top-10 -left-10 opacity-[0.02] pointer-events-none rotate-45">
          <Leaf size={200} />
        </div>

        {/* Logo */}
        <div
          className={`p-6 flex items-center gap-2.5 mb-2 relative z-10 ${
            !sidebarOpen && "lg:justify-center"
          }`}
        >
          <div className="w-8 h-8 bg-green-600 rounded-md flex items-center justify-center text-white flex-shrink-0">
            <ShieldCheck size={18} />
          </div>
          <span
            className={`text-xl font-bold tracking-tighter text-gray-900 dark:text-white ${
              !sidebarOpen && "lg:hidden"
            }`}
          >
            CIVICOS
          </span>
        </div>

        {/* Nav items */}
        <div className="flex-1 px-6 space-y-0.5 relative z-10 overflow-y-auto">
          <p
            className={`text-[9px] font-bold text-gray-400 dark:text-slate-500 uppercase tracking-widest mb-3 px-3 ${
              !sidebarOpen && "lg:hidden"
            }`}
          >
            Main Menu
          </p>

          {NAV_ITEMS.map((item) => {
            const active = isActive(item.href);
            const Icon = item.icon;

            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={closeMobileMenu}
                className={`w-full flex items-center gap-2.5 px-4 py-3 rounded-md transition-all font-bold text-xs no-underline ${
                  active
                    ? "bg-green-600 text-white"
                    : "text-gray-500 dark:text-slate-400 hover:bg-green-50 dark:hover:bg-slate-800 hover:text-green-600 dark:hover:text-green-400"
                } ${!sidebarOpen && "lg:justify-center lg:px-0"}`}
                title={!sidebarOpen ? item.label : ""}
              >
                <Icon size={18} />
                <span className={`${!sidebarOpen && "lg:hidden"}`}>
                  {item.label}
                </span>
              </Link>
            );
          })}
        </div>

        {/* Profile + logout */}
        <div className="pt-4 border-t border-gray-100 dark:border-slate-800 relative z-10 px-4 pb-5">
          {user ? (
            sidebarOpen ? (
              <div className="bg-gray-50 dark:bg-slate-900 rounded-md p-3 relative overflow-hidden group">
                <Leaf
                  className="absolute -bottom-2 -right-2 text-green-600/5 rotate-45 pointer-events-none"
                  size={40}
                />

                <div className="flex items-center gap-3 mb-3 relative z-10">
                  {user.image ? (
                    <img
                      src={user.image}
                      alt={user.name ?? "User"}
                      className="w-10 h-10 rounded-md object-cover border border-gray-200 dark:border-slate-700 flex-shrink-0"
                    />
                  ) : (
                    <div className="w-10 h-10 rounded-md bg-green-600 text-white flex items-center justify-center font-bold text-sm flex-shrink-0">
                      {initials}
                    </div>
                  )}

                  <div className="min-w-0">
                    <p className="text-xs font-bold text-gray-900 dark:text-white truncate">
                      {user.name ?? "User"}
                    </p>
                    <p className="text-[10px] text-gray-400 dark:text-slate-500 truncate">
                      {user.email ?? ""}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => signOut({ callbackUrl: "/" })}
                  className="relative z-10 w-full flex items-center justify-center gap-2 py-2 rounded-md bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 text-[10px] font-bold text-gray-500 dark:text-slate-300 hover:border-red-200 hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 transition-all"
                >
                  <LogOut size={13} />
                  Sign out
                </button>
              </div>
            ) : (
              <div className="flex flex-col items-center gap-2">
                {user.image ? (
                  <img
                    src={user.image}
                    alt={user.name ?? "User"}
                    className="w-9 h-9 rounded-md object-cover border border-gray-200 dark:border-slate-700"
                  />
                ) : (
                  <div className="w-9 h-9 rounded-md bg-green-600 text-white flex items-center justify-center font-bold text-xs">
                    {initials}
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => signOut({ callbackUrl: "/" })}
                  className="p-2 text-gray-300 dark:text-slate-600 hover:text-red-500 transition-colors"
                  title="Sign out"
                >
                  <LogOut size={16} />
                </button>
              </div>
            )
          ) : (
            <div className={`flex ${sidebarOpen ? "" : "justify-center"}`}>
              <Link
                href="/login"
                className={`flex items-center gap-2 px-4 py-2.5 rounded-md bg-green-600 text-white text-xs font-bold no-underline hover:bg-green-700 transition-all ${
                  !sidebarOpen && "lg:px-0 lg:justify-center lg:w-9 lg:h-9"
                }`}
                title={!sidebarOpen ? "Sign in" : ""}
              >
                <UserIcon size={16} />
                <span className={`${!sidebarOpen && "lg:hidden"}`}>
                  Sign in
                </span>
              </Link>
            </div>
          )}
        </div>

        {/* Collapse toggle */}
        <button
          type="button"
          onClick={toggleSidebar}
          className="hidden lg:flex absolute bottom-4 right-4 p-2 text-gray-300 dark:text-slate-600 hover:text-green-600 dark:hover:text-green-400 transition-colors"
          aria-label="Toggle sidebar"
        >
          {sidebarOpen ? <X size={16} /> : <Menu size={16} />}
        </button>
      </aside>
    </>
  );
}
