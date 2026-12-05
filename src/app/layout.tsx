import type { Metadata, Viewport } from "next";
import { Anuphan, Unbounded } from "next/font/google";
import { connection } from "next/server";
import { getStrings } from "@/strings";
import "./globals.css";

// Anuphan: every Thai word and label (--font-text). Unbounded: codes and amounts only (--font-display).
// Both are variable fonts, so one file each covers Anuphan 400–700 and Unbounded 600–900.
const text = Anuphan({ subsets: ["thai", "latin"], variable: "--font-anuphan", display: "swap" });
const display = Unbounded({ subsets: ["latin"], variable: "--font-unbounded", display: "swap" });

const strings = getStrings();

export const metadata: Metadata = {
  // A page's own title reads "เข้าสู่ระบบ · ทริปป่วน"; a page with none reads "ทริปป่วน" (A-16).
  title: { default: strings.app.name, template: `%s · ${strings.app.name}` },
  description: strings.app.tagline,
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f4efe6" },
    { media: "(prefers-color-scheme: dark)", color: "#0a0f2c" },
  ],
};

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  // Next stamps its own scripts with the nonce from this request's Content-Security-Policy (SUC-58),
  // which only works when the page is rendered per request: no page is prerendered at build time.
  await connection();
  return (
    <html lang="th" className={`${text.variable} ${display.variable}`}>
      <body className="min-h-dvh font-sans antialiased">
        <div className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col px-4 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
          {children}
        </div>
      </body>
    </html>
  );
}
