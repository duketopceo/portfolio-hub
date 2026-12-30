import type { Metadata, Viewport } from "next";
import Script from "next/script";
import { Archivo, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import Header from "@/components/Header";
import UmamiOutbound from "@/components/UmamiOutbound";
import { SiteBackground, SiteFooter } from "@/components/SiteChrome";
import Footer from "@/components/Footer";
import CosmosPlate from "@/components/cosmos/CosmosPlate";

/** Star Chart system: Archivo industrial grotesk (display + body), JetBrains Mono for all meta/labels */
const archivo = Archivo({
  subsets: ["latin"],
  variable: "--font-archivo",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jbmono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://luke-the-duke.com"),
  title: {
    default: "Luke Kimball · Applied AI engineer",
    template: "%s · Luke Kimball",
  },
  description:
    "Luke Kimball, applied AI engineer. Evals, retrieval and agent runtimes in Python, TypeScript, Rust and Go, with measured results and live demos. Provo, Utah; open to remote.",
  icons: {
    icon: [
      { url: "/brand/favicon.svg", type: "image/svg+xml" },
      { url: "/brand/favicon-32.png", sizes: "32x32", type: "image/png" },
      { url: "/brand/favicon-16.png", sizes: "16x16", type: "image/png" },
    ],
    shortcut: "/brand/favicon.ico",
    apple: "/brand/apple-touch-icon.png",
  },
  openGraph: {
    title: "Luke Kimball · Applied AI engineer",
    description:
      "Applied AI engineer: evals, retrieval and agent runtimes, each with measured results, live demos and source.",
    type: "website",
    images: [{ url: "/brand/og-image.png", width: 1200, height: 630 }],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true },
  },
};

/** Edge to edge on iPhone (safe-area insets in CSS keep content clear of the notch); true-black browser chrome. */
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#000000",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body
        className={`${archivo.variable} ${jetbrainsMono.variable} antialiased`}
      >
        <SiteBackground plate={<CosmosPlate />} />

        <Header />
        <main className="flex-1 relative">{children}</main>
        <SiteFooter>
          <Footer />
        </SiteFooter>
        <UmamiOutbound />
        <Script
          src="https://analytics.pacehq.io/script.js"
          data-website-id="85c70ffd-c5dc-4f8a-a18e-b13bbe101904"
          strategy="afterInteractive"
        />
      </body>
    </html>
  );
}
