import type { MetadataRoute } from "next";
import { getStrings } from "@/strings";

/**
 * The web app manifest: the name and icon a phone shows when someone adds Trip Puan to the home
 * screen. Icons are the brand's app icon (docs/brand/assets), copied to public/brand/.
 * display stays "browser": sign-in goes through LINE, so the app keeps the normal browser around it.
 */
export default function manifest(): MetadataRoute.Manifest {
  const { app } = getStrings();
  return {
    name: app.name,
    short_name: app.name,
    description: app.tagline,
    lang: "th",
    start_url: "/",
    display: "browser",
    background_color: "#f4efe6",
    theme_color: "#f4efe6",
    icons: [
      { src: "/brand/app-icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/brand/app-icon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
