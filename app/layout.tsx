import type { Metadata } from "next";
import "./globals.css";
export const metadata: Metadata = {
  title: "TripSplit — Travel, shared fairly",
  description: "A calmer way to track shared trip expenses and settle up."
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}