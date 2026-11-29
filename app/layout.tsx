import type { Metadata } from "next";
import "./globals.css";
import { Toaster } from "@/components/ActionForm";
import { isCloud } from "@/lib/cloud";

export const metadata: Metadata = {
  title: "Ghar Hisaab",
  description: "Home construction expense tracker",
};

const THEME_INIT = `try{var t=localStorage.getItem('gh:theme');if(t==='dark'||t==='light')document.documentElement.setAttribute('data-theme',t);}catch(e){}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT }} />
      </head>
      <body className="min-h-screen antialiased" data-cloud={isCloud ? "true" : undefined}>
        {children}
        <Toaster />
      </body>
    </html>
  );
}
