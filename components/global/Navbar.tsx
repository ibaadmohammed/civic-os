"use client";

import Link from "next/link";
import { useState, useEffect, useRef } from "react";
import { Search, Plus, X, QrCode, Menu } from "lucide-react";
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
      <div className="relative bg-white rounded-md  p-7 w-full max-w-xs flex flex-col items-center gap-5">
        <button
          type="button"
          onClick={onClose}
          className="absolute top-4 right-4 p-1.5 text-gray-400 hover:text-gray-700 transition-colors rounded-md hover:bg-gray-100"
          aria-label="Close"
        >
          <X size={18} />
        </button>
        <div className="text-center">
          <p className="text-base font-bold text-gray-900 tracking-tight">Scan to Report</p>
          <p className="text-xs text-gray-400 mt-1">Point your phone camera at the code</p>
        </div>
        <div className="rounded-md overflow-hidden border border-gray-100  bg-white">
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
  const { searchOpen, setSearchOpen, qrOpen, setQrOpen, sidebarOpen, toggleSidebar } = useUIStore();

  return (
    <>
      <header className="sticky top-0 z-[9990] bg-white/80 backdrop-blur-md border-b border-gray-100/50">
        <div className="h-14 lg:h-16 pl-14 pr-3 lg:pl-0 lg:px-8 flex items-center justify-between gap-2 min-w-0">

          {/* Hamburger button - only visible on mobile, positioned absolutely to stay with header */}
          <button
            type="button"
            onClick={toggleSidebar}
            className="fixed top-3.5 left-3 z-[9991] lg:hidden p-2 bg-white border border-gray-100 rounded-md text-gray-600 shadow-sm"
            aria-label={sidebarOpen ? "Close menu" : "Open menu"}
          >
            {sidebarOpen ? <X size={20} /> : <Menu size={20} />}
          </button>

          <div className="hidden lg:flex flex-1 max-w-lg min-w-0">
            <div className="relative group w-full" style={ { marginLeft: "30px" } }>
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-green-600 transition-colors" size={16} />
              <input
                type="text"
                placeholder="Search reports, areas, or categories..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-10 pr-4 py-2 bg-white border-2 border-gray-200 focus:border-green-400 focus:bg-white border rounded-md outline-none transition-all text-[13px] font-medium"
              />
            </div>
          </div>

          <div className="flex-1 min-w-0 lg:hidden" />

          <div className="flex items-center gap-1.5 lg:gap-3 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(!searchOpen)}
              className="lg:hidden p-2.5 text-gray-600 hover:text-green-600 bg-white border border-gray-200 rounded-md transition-all"
              aria-label="Search"
            >
              {searchOpen ? <X size={18} /> : <Search size={18} />}
            </button>

            <button
              type="button"
              onClick={() => setQrOpen(true)}
              className="p-2.5 text-gray-600 hover:text-green-600 bg-white border border-gray-200 hover:border-green-300 rounded-md transition-all"
              aria-label="Show QR code"
              title="Scan to report"
            >
              <QrCode size={18} />
            </button>

            <Link
              href="/upload"
              className="flex items-center justify-center gap-2 p-2.5 lg:px-4 lg:py-2 bg-green-600 text-white font-bold rounded-md   hover:scale-105 active:scale-95 transition-all text-xs no-underline"
              aria-label="New Report"
            >
              <Plus size={18} />
              <span className="hidden lg:inline">New Report</span>
            </Link>
          </div>
        </div>

        {searchOpen && (
          <div className="lg:hidden px-3 pb-3 border-t border-gray-100/80 bg-white/95">
            <div className="relative group pt-2">
              <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-green-600 transition-colors" size={16} />
              <input
                type="text"
                placeholder="Search reports, areas..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                autoFocus
                className="w-full pl-10 pr-4 py-2.5 bg-white border-2 border-gray-200 focus:border-green-400 focus:bg-white rounded-md outline-none transition-all text-[13px] font-medium"
              />
            </div>
          </div>
        )}
      </header>

      {qrOpen && <QrModal onClose={() => setQrOpen(false)} />}
    </>
  );
}
