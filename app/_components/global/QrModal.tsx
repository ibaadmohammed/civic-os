"use client";

import { X } from "lucide-react";
import Image from "next/image";

interface QrModalProps {
  onClose: () => void;
}

export default function QrModal({ onClose }: QrModalProps) {
  return (
    <div 
      className="fixed inset-0 bg-black/70 z-50 flex items-center justify-center p-4"
      onClick={onClose}
    >
      <div 
        className="bg-white rounded-lg p-6 max-w-sm w-full relative"
        onClick={(e) => e.stopPropagation()}
      >
        <button
          onClick={onClose}
          className="absolute top-4 right-4 p-1 hover:bg-gray-100 rounded-full transition-colors"
        >
          <X size={20} />
        </button>
        
        <h2 className="text-xl font-bold text-gray-900 mb-2">Scan QR Code</h2>
        <p className="text-sm text-gray-600 mb-4">
          Scan this QR code with your mobile device to access Civicos on the go
        </p>
        
        <div className="bg-gray-50 rounded-lg p-6 flex items-center justify-center">
          <div className="w-48 h-48 bg-white rounded-lg shadow-sm flex items-center justify-center">
            {/* Placeholder for QR code - replace with actual QR generator */}
            <div className="text-center">
              <div className="w-40 h-40 bg-gray-200 rounded-md flex items-center justify-center">
                <span className="text-xs text-gray-500">QR Code</span>
              </div>
            </div>
          </div>
        </div>
        
        <p className="text-xs text-gray-500 text-center mt-4">
          Or visit <strong>civicos.app</strong> on your mobile browser
        </p>
      </div>
    </div>
  );
}
