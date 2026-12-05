import { Languages } from "lucide-react";
import { languageLabel, localeNames, locales, type Locale } from "@/strings";
import { cn } from "@/lib/utils";
import { Icon } from "./icon";

export type LanguageSwitchProps = {
  /** The language the screen is in now. */
  current: Locale;
  /**
   * Saves the choice and shows the screen again in it (dev: a server action that reads the form's
   * `locale`, stores it for the person, or in a cookie before sign-in, and refreshes the page).
   */
  action: (formData: FormData) => void | Promise<void>;
  className?: string;
};

/**
 * Thai or English (SUC-30). A round outline pill with one segment per language, each name written in
 * its own language so a person who can't read the current one still finds theirs; the current one is
 * filled ink. A plain form with one submit per language, so it works before the page's script loads.
 * Lives at the foot of My Trips and the top of Sign in.
 */
export function LanguageSwitch({ current, action, className }: LanguageSwitchProps) {
  const codes = Object.keys(locales) as Locale[];
  return (
    <form
      action={action}
      role="group"
      aria-label={languageLabel}
      className={cn("inline-flex items-center gap-1.5", className)}
    >
      <Icon icon={Languages} size={18} className="text-ink-muted" />
      <span className="inline-flex rounded-full border-2 border-ink p-0.5">
        {codes.map((code) => {
          const on = code === current;
          return (
            <button
              key={code}
              type="submit"
              name="locale"
              value={code}
              lang={code}
              aria-pressed={on}
              className={cn(
                "min-h-10 min-w-16 cursor-pointer rounded-full px-3.5 text-label font-bold transition-colors duration-160",
                on ? "bg-ink text-surface" : "text-ink hover:bg-[color-mix(in_srgb,currentColor_8%,transparent)]",
              )}
            >
              {localeNames[code]}
            </button>
          );
        })}
      </span>
    </form>
  );
}

