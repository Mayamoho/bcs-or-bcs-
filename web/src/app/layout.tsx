import type { Metadata, Viewport } from "next";
import { Baloo_Da_2, Hind_Siliguri } from "next/font/google";
import { Providers } from "@/components/providers";
import { themeScript } from "@/lib/theme";
import "./globals.css";

// Downloaded once at build time and served from our own site.
const hind = Hind_Siliguri({ subsets: ["bengali", "latin"], weight: ["400", "600"], variable: "--font-hind" }); // text
const baloo = Baloo_Da_2({ subsets: ["bengali", "latin"], variable: "--font-baloo" }); // headings, buttons, large numbers

export const metadata: Metadata = {
  title: { default: "BCS or BCS: বিসিএস প্রিলিমিনারি প্রস্তুতি", template: "%s | BCS or BCS" },
  description: "Practise for the BCS preliminary exam on your phone: real marking, a server-side timer, and a vault that brings your mistakes back until you master them.",
};

export const viewport: Viewport = { themeColor: "#6434ee" }; // colour of the browser bar on phones

/** The outer frame of every page: font, colours, data cache. */
export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    // the script below adds data-theme before React starts, so React must not complain about it
    <html lang="bn" className={`${hind.variable} ${baloo.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
