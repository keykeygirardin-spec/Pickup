import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "pickup",
  description: "Drop a pin where you are. See who's around. Join.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="h-full">{children}</body>
    </html>
  );
}
