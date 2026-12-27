import type { Metadata, Viewport } from "next";
import "./globals.css";
import { APPEARANCE_INIT_SCRIPT } from "@/game/appearance";
import { TEXT_SIZE_INIT_SCRIPT } from "@/hooks/textSize";
import { INSTALL_CAPTURE_SCRIPT } from "@/components/install";

export const metadata: Metadata = {
  title: "Mahjong Roguelite",
  description:
    "A solo roguelite run of Hong Kong old-style mahjong: a tablet is the table, a phone holds your hand, and every round asks for one more objective.",
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/icon-192.png", sizes: "192x192", type: "image/png" },
    ],
    apple: "/icon-192.png",
  },
  // iOS reads this rather than the manifest when added to the home screen.
  appleWebApp: {
    capable: true,
    title: "Mahjong",
    statusBarStyle: "black-translucent",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#0d3b2e",
  // Lets the page paint under the notch and home indicator; the layout then
  // keeps its own controls clear of them with env(safe-area-inset-*).
  viewportFit: "cover",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="jade" data-suits="vivid" data-tiles="traditional" data-body="ivory" data-backs="table" data-portraits="underworld">
      <head>
        {/* Restores the saved appearance before first paint, so a chosen
            theme never flashes the default one. */}
        <script dangerouslySetInnerHTML={{ __html: APPEARANCE_INIT_SCRIPT }} />
        {/* This device's text size, for the same reason. */}
        <script dangerouslySetInnerHTML={{ __html: TEXT_SIZE_INIT_SCRIPT }} />
        {/* Chrome offers the install as the page loads, before React; Settings asks for it later. */}
        <script dangerouslySetInnerHTML={{ __html: INSTALL_CAPTURE_SCRIPT }} />
      </head>
      <body>
        {/* Every screen is landscape: held upright, this frame turns the page on its side. */}
        <div className="screen">{children}</div>
      </body>
    </html>
  );
}
