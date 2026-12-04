"use client";

import { useEffect } from "react";
import { Anuphan, Unbounded } from "next/font/google";
import { getStrings } from "@/strings";
import { ErrorScreen } from "@/app/_components/error-screen";
import "./globals.css";

// Only when the root layout itself fails: this file replaces it, so it brings its own html, body,
// styles and fonts (the same as layout.tsx) and the same 430px frame.
const text = Anuphan({ subsets: ["thai", "latin"], variable: "--font-anuphan", display: "swap" });
const display = Unbounded({ subsets: ["latin"], variable: "--font-unbounded", display: "swap" });

export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <html lang="th" className={`${text.variable} ${display.variable}`}>
      <body className="min-h-dvh font-sans antialiased">
        <title>{getStrings().app.name}</title>
        <div className="mx-auto flex min-h-dvh w-full max-w-[430px] flex-col px-4 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
          <ErrorScreen retry={retry} />
        </div>
      </body>
    </html>
  );
}
