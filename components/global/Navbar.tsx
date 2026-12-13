
"use client";

import Link from "next/link";
import { useState, useEffect, useRef } from "react";
import {
  Search,
  Plus,
  X,
  QrCode,
  Menu,
  Sun,
  Moon,
} from "lucide-react";
import { useTheme } from "next-themes";
import QRCodeLib from "qrcode";
import { useUIStore } from "@/app/_store/ui";

type NavbarProps = {
  user: {
    id: string;
    name?: string | null;
    role: "CITIZEN" | "AUTHORITY";
  } | null;
};

function QrModal({ onClose }: { onClose: () => void }) {
  const [qrSrc, setQrSrc] = useState<string | null>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const url = `${window.location.origin}/upload`;

    QRCodeLib.toDataURL(url, {
      width: 300,
      margin: 2,
      color: { dark: "#14532d", light: "#ffffff" },
    }).then(setQrSrc);
  }, []);

  function handleOverlayClick(e: React.MouseEvent<HTMLDivElement>) {
    if (e.target === overlayRef.current) onClose();
  }

  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }

    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div
      ref={overlayRef}
      onClick={handleOverlayClick}
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 backdrop-blur-sm p-4"
    >
      <div className="relative bg-white rounded-md p-7 w-full max-w-xs flex flex-col items-center gap-5">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 text-gray-400 hover:text-gray-700 transition-colors rounded-md hover:bg-gray-100"
          aria-label="Close"
        >
          <X size={18} />
        </button>

        <div className="text-center">
          <p className="text-base font-bold text-gray-900 tracking-tight">
            Scan to Report
          </p>
          <p className="text-xs text-gray-400 mt-1">
            Point your phone camera at the code
          </p>
        </div>

        <div className="rounded-md overflow-hidden border border-gray-100 bg-white">
          {qrSrc ? (
            <img
              src={qrSrc}
              alt="QR code to report a civic issue"
              width={260}
              height={260}
              className="block"
            />
          ) : (
            <div className="w-[260px] h-[260px] flex items-center justify-center">
              <div className="w-8 h-8 border-2 border-green-600 border-t-transparent rounded-full animate-spin" />
            </div>
          )}
        </div>

        <p className="text-[11px] text-gray-400 text-center leading-relaxed">
          Opens the report form - no login required
        </p>
      </div>
    </div>
  );
}

export default function Navbar({ user }: NavbarProps) {
  const [searchQuery, setSearchQuery] = useState("");
  const [mounted, setMounted] = useState(false);

  const { theme, setTheme } = useTheme();

  const {
    searchOpen,
    setSearchOpen,
    qrOpen,
    setQrOpen,
    sidebarOpen,
    toggleSidebar,
  } = useUIStore();

  useEffect(() => {
    setMounted(true);
  }, []);

  return (
    <>
      <header className="sticky top-0 z-[9990] bg-white/80 dark:bg-slate-900/80 backdrop-blur-md border-b border-gray-100/50 dark:border-slate-700/50">
        <div className="h-14 lg:h-16 pl-14 pr-3 lg:pl-0 lg:px-8 flex items-center justify-between gap-2 min-w-0">

          {/* Mobile hamburger */}
          <button
            type="button"
            onClick={toggleSidebar}
            className="fixed top-3.5 left-3 z-[9991] lg:hidden p-2 bg-white dark:bg-slate-800 border border-gray-100 dark:border-slate-700 rounded-md text-gray-600 dark:text-slate-300 shadow-sm"
            aria-label={sidebarOpen ? "Close menu" : "Open menu"}
          >
            {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>

          {/* Desktop search */}
          <div className="hidden lg:flex flex-1 max-w-lg min-w-0">
            <div
              className="relative group w-full"
              style={{ marginLeft: "30px" }}
            >
              <Search
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-green-600 transition-colors"
                size={16}
              />

              <input
                type="text"
                placeholder="Search reports, areas, or categories..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 placeholder:text-gray-400 border-2 border-gray-200 dark:border-slate-700 focus:border-green-400 rounded-md outline-none transition-all text-[13px] font-medium"
              />
            </div>
          </div>

          <div className="flex-1 min-w-0 lg:hidden" />

          <div className="flex items-center gap-1.5 lg:gap-3 shrink-0">

            {/* Mobile search */}
            <button
              type="button"
              onClick={() => setSearchOpen(!searchOpen)}
              className="lg:hidden p-2.5 text-gray-600 dark:text-slate-300 hover:text-green-600 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 rounded-md transition-all"
              aria-label="Search"
            >
              {searchOpen ? <X size={18} /> : <Search size={18} />}
            </button>

            {/* Theme toggle */}
            <button
              type="button"
              onClick={() =>
                setTheme(theme === "dark" ? "light" : "dark")
              }
              className="p-2.5 text-gray-600 dark:text-slate-300 hover:text-green-600 dark:hover:text-green-400 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 hover:border-green-300 rounded-md transition-all"
              aria-label={
                !mounted
                  ? "Toggle theme"
                  : theme === "dark"
                    ? "Switch to light mode"
                    : "Switch to dark mode"
              }
              title={
                !mounted
                  ? "Toggle theme"
                  : theme === "dark"
                    ? "Light mode"
                    : "Dark mode"
              }
            >
              {mounted ? (
                theme === "dark" ? (
                  <Sun size={18} />
                ) : (
                  <Moon size={18} />
                )
              ) : (
                <Moon size={18} />
              )}
            </button>

            {/* QR code */}
            <button
              type="button"
              onClick={() => setQrOpen(true)}
              className="p-2.5 text-gray-600 dark:text-slate-300 hover:text-green-600 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-700 hover:border-green-300 rounded-md transition-all"
              aria-label="Show QR code"
              title="Scan to report"
            >
              <QrCode size={18} />
            </button>

            {/* New report */}
            <Link
              href="/upload"
              className="flex items-center justify-center gap-2 p-2.5 lg:px-4 lg:py-2 bg-green-600 text-white font-bold rounded-md hover:scale-105 active:scale-95 transition-all text-xs no-underline"
              aria-label="New Report"
            >
              <Plus size={18} />
              <span className="hidden lg:inline">New Report</span>
            </Link>
          </div>
        </div>

        {/* Mobile search panel */}
        {searchOpen && (
          <div className="lg:hidden px-3 pb-3 border-t border-gray-100/80 dark:border-slate-700/80 bg-white/95 dark:bg-slate-900/95">
            <div className="relative group pt-2">
              <Search
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-green-600 transition-colors"
                size={16}
              />

              <input
                type="text"
                placeholder="Search reports, areas..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                autoFocus
                className="w-full pl-10 pr-4 py-2.5 bg-white dark:bg-slate-800 text-gray-900 dark:text-slate-100 placeholder:text-gray-400 border-2 border-gray-200 dark:border-slate-700 focus:border-green-400 rounded-md outline-none transition-all text-[13px] font-medium"
              />
            </div>
          </div>
        )}
      </header>

      {qrOpen && <QrModal onClose={() => setQrOpen(false)} />}
    </>
  );
}
