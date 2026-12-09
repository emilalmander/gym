import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "GAMEPLAN GYM",
    short_name: "GYM",
    description: "Styrka och fys för handbollsspelare, planerat efter dina matcher.",
    lang: "sv",
    start_url: "/idag",
    display: "standalone",
    background_color: "#070405",
    theme_color: "#070405",
    icons: [
      { src: "/icon.svg", type: "image/svg+xml", sizes: "any", purpose: "any" },
      { src: "/icon-192.png", type: "image/png", sizes: "192x192" },
      { src: "/icon-512.png", type: "image/png", sizes: "512x512" },
    ],
  };
}
