import type { Metadata, Viewport } from "next";
import { Anek_Bangla } from "next/font/google";
import { Providers } from "@/components/providers";
import "./globals.css";

// Downloaded once at build time and served from our own site.
const anek = Anek_Bangla({ subsets: ["bengali", "latin"], axes: ["wdth"], variable: "--font-anek" });

export const metadata: Metadata = {
  title: { default: "BCS or BCS: BCS preliminary practice", template: "%s | BCS or BCS" },
  description: "Practise for the BCS preliminary exam on your phone: real marking, a server-side timer, and a vault that brings your mistakes back until you master them.",
};

export const viewport: Viewport = { themeColor: "#1a2350" }; // colour of the browser bar on phones

/** The outer frame of every page: font, colours, data cache. */
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={anek.variable}>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
