import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "TripSplit — Travel, shared fairly",
  description: "A calmer way to track shared trip expenses and settle up.",
  manifest: "/manifest.webmanifest",
  applicationName: "TripSplit",
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "TripSplit"
  },
  icons: {
    icon: [{ url: "/icon.svg", type: "image/svg+xml" }],
    apple: [{ url: "/icon.svg", type: "image/svg+xml" }]
  }
};

export const viewport: Viewport = {
  themeColor: "#1f6a43"
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
