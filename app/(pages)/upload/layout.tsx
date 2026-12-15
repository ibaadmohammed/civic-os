import type { Metadata } from "next";

export const metadata: Metadata = {
  title: "Quick Report",
  description: "AI-powered civic issue reporting. Just snap a photo and we'll handle the rest.",
};

export default function UploadLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return children;
}
