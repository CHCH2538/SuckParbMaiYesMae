import { clsx, type ClassValue } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

// tailwind-merge must know the design system's own scale names (src/app/globals.css @theme),
// or it reads `text-amount-lg` as a colour and drops it next to `text-ink`.
const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      text: ["code-xl", "amount-lg", "amount-md", "amount-sm", "title", "heading", "section", "body", "label", "small"],
      radius: ["0"],
      spacing: ["space-1", "space-2", "space-3", "space-4", "space-5", "space-6", "space-7"],
      shadow: ["offset", "offset-sm", "offset-hover", "offset-pressed", "hard", "glass", "sheet"],
      ease: ["sheet", "pop"],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}
