import type { Metadata } from "next";
import AuthProvider from "@/app/_components/auth/AuthProvider";
import CivicAssistant from "@/app/_components/global/CivicAssistant";
import { cn } from "@/lib/utils/utils";
import { QueryProvider } from "./providers";
import { Toaster } from "sonner";
import "./globals.css";

export const metadata: Metadata = {
  title: {
    default: "CivicOS",
    template: "%s | CivicOS",
  },
  description:
    "Autonomous Civic Intelligence Engine - AI-verified civic issue reporting and resolution tracking",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={cn("font-sans")}>
      <body className="font-sans antialiased">
        <QueryProvider>
          <AuthProvider>
            {children}
            <CivicAssistant />
            <Toaster position="top-right" richColors />
          </AuthProvider>
        </QueryProvider>
      </body>
    </html>
  );
}