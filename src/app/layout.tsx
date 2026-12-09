import type { Metadata } from "next";
import "./globals.css";
import "./akebo-theme.css";

export const metadata: Metadata = {
  title: "AKEBO AI Agriculture",
  description: "AI agriculture intelligence and farm management for Rwanda.",
  icons: { icon: "/icon.svg", shortcut: "/icon.svg" },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body>{children}</body></html>;
}
