import type { Metadata, Viewport } from "next";
import { Anuphan } from "next/font/google";
import { getStrings } from "@/strings";
import "./globals.css";

const text = Anuphan({ subsets: ["thai", "latin"], variable: "--font-text", display: "swap" });

const strings = getStrings();

export const metadata: Metadata = {
  title: strings.app.name,
  description: strings.app.tagline,
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#f4efe6",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="th" className={text.variable}>
      <body className="min-h-dvh font-sans antialiased">
        <div className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col px-4 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
          {children}
        </div>
      </body>
    </html>
  );
}
