import type { MetadataRoute } from "next";

/**
 * Installable so the tablet acting as the table can run standalone: no browser
 * chrome to tap by accident, no back gesture mid-hand, and roughly 100px of
 * vertical space back.
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Mahjong Roguelite",
    short_name: "Mahjong",
    description:
      "A solo roguelite run of Hong Kong old-style mahjong: a tablet is the table, a phone holds your hand, and every round asks for one more objective.",
    start_url: "/",
    display: "standalone",
    background_color: "#0d3b2e",
    theme_color: "#0d3b2e",
    // Every screen is landscape. Installed, the app opens sideways; in a
    // browser held upright the page turns itself on its side instead.
    orientation: "landscape",
    categories: ["games"],
    icons: [
      { src: "/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
