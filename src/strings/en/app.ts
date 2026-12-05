// App name and tagline.
import type { Strings } from "@/strings";

export const app = {
  name: "Trip Puan",
  tagline: "Collect before you go, log spending on the way, settle up at the end.",
} as const satisfies Strings["app"];
