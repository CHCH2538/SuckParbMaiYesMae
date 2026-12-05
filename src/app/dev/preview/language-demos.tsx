"use client";

// SUC-30 the language switch, for the design system preview (dev only). The demo action only flips
// which one is current; dev's setLocaleAction saves it and shows the page again in that language.
import { useState, type ReactNode } from "react";
import { Button, LanguageSwitch, TopBar } from "@/components/tp";
import type { Locale } from "@/strings";

function State({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="mt-6">
      <p className="m-0 mb-2 text-small text-ink-muted" lang="en">
        {label}
      </p>
      <div className="border-2 border-dashed border-line px-4 py-4">{children}</div>
    </div>
  );
}

export function LanguageDemos() {
  const [locale, setLocale] = useState<Locale>("th");
  const action = (formData: FormData) => {
    const next = formData.get("locale");
    if (next === "th" || next === "en") setLocale(next);
  };
  return (
    <>
      <State label="on its own · press to flip">
        <LanguageSwitch current={locale} action={action} />
      </State>
      <State label="My Trips · the foot, above sign-out (sign-out shows on the website only)">
        <div className="flex flex-col items-center gap-2 pt-6">
          <LanguageSwitch current={locale} action={action} />
          <Button variant="ghost" size="sm">
            {locale === "th" ? "ออกจากระบบ" : "Sign out"}
          </Button>
        </div>
      </State>
      <State label="Sign in · top right, before sign-in (cookie only)">
        <div className="flex justify-end">
          <LanguageSwitch current={locale} action={action} />
        </div>
        <TopBar as="h2" title={locale === "th" ? "เข้าสู่ระบบ" : "Sign in"} />
      </State>
    </>
  );
}
