"use client";

import { X } from "lucide-react";
import Image from "next/image";

interface QrModalProps {
  onClose: () => void;
}

export default function QrModal({ onClose }: QrModalProps) {
  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-sm rounded-lg bg-white p-6 text-gray-900 dark:bg-[#111c17] dark:text-gray-100"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full p-1 transition-colors hover:bg-gray-100 dark:hover:bg-[#203229]"
        >
          <X size={20} />
        </button>

        <h2 className="mb-2 text-xl font-bold text-gray-900 dark:text-gray-100">
          Scan QR Code
        </h2>

        <p className="mb-4 text-sm text-gray-600 dark:text-gray-300">
          Scan this QR code with your mobile device to access Civicos on the go
        </p>

        <div className="flex items-center justify-center rounded-lg bg-gray-50 p-6 dark:bg-[#17271e]">
          <div className="flex h-48 w-48 items-center justify-center rounded-lg bg-white shadow-sm">
            {/* Placeholder for QR code - replace with actual QR generator */}
            <div className="text-center">
              <div className="flex h-40 w-40 items-center justify-center rounded-md bg-gray-200 dark:bg-gray-700">
                <span className="text-xs text-gray-500 dark:text-gray-300">
                  QR Code
                </span>
              </div>
            </div>
          </div>
        </div>

        <p className="mt-4 text-center text-xs text-gray-500 dark:text-gray-400">
          Or visit <strong>civicos.app</strong> on your mobile browser
        </p>
      </div>
    </div>
  );
}
