import type { Metadata } from "next";
import "./globals.css";
import { Toaster } from "@/components/ActionForm";

export const metadata: Metadata = {
  title: "Ghar Hisaab",
  description: "Home construction expense tracker",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen antialiased">
        {children}
        <Toaster />
      </body>
    </html>
  );
}
