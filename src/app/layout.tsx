
import type { Metadata } from "next";
import {
  Inter,
  Playfair_Display,
  Cinzel,
  Dancing_Script,
} from "next/font/google";
import { Suspense } from "react";

import VisitTracker from "@/components/VisitTracker";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const playfair = Playfair_Display({
  variable: "--font-playfair",
  subsets: ["latin"],
});

const cinzel = Cinzel({
  variable: "--font-cinzel",
  subsets: ["latin"],
});

const dancingScript = Dancing_Script({
  variable: "--font-dancing",
  subsets: ["latin"],
});

const siteUrl = "https://vanka-universe.online";
const ogImage = `${siteUrl}/og-vanka-universe.jpg`;
const facebookAppId = "1693325248883353";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),

  title: "Vanka Universe",
  description:
    "Semesta kenangan yang dibuat khusus untuk Vanka: pengalaman ulang tahun, arsip kenangan setiap tahun, dan arsip pribadi untuk nanti.",

  keywords: [
    "Vanka",
    "memories",
    "birthday",
    "universe",
    "archive",
  ],

  alternates: {
    canonical: "/",
  },

  openGraph: {
    type: "website",
    url: siteUrl,
    siteName: "Vanka Universe",
    title: "Vanka Universe",
    description:
      "Semesta kenangan yang dibuat khusus untuk Vanka: pengalaman ulang tahun, arsip kenangan setiap tahun, dan arsip pribadi untuk nanti.",
    images: [
      {
        url: ogImage,
        width: 1200,
        height: 630,
        alt: "Vanka Universe — A Universe of Memories. A Lifetime of Love.",
      },
    ],
  },

  twitter: {
    card: "summary_large_image",
    title: "Vanka Universe",
    description:
      "Semesta kenangan yang dibuat khusus untuk Vanka: pengalaman ulang tahun, arsip kenangan setiap tahun, dan arsip pribadi untuk nanti.",
    images: [ogImage],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${playfair.variable} ${cinzel.variable} ${dancingScript.variable} h-full antialiased`}
    >
      <head>
        <meta
          property="fb:app_id"
          content={facebookAppId}
        />
      </head>

      <body className="cosmos-body min-h-full font-sans">
        {children}
        {/* Anonymous page-view counter for the admin "Pengunjung" page. */}
        <Suspense fallback={null}>
          <VisitTracker />
        </Suspense>
      </body>
    </html>
  );
}
