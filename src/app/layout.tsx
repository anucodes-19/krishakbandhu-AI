import type { Metadata, Viewport } from "next";
import { Noto_Sans_Bengali, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { FarmProvider } from "@/components/FarmProvider";
import { LanguageProvider } from "@/components/LanguageProvider";

const notoBengali = Noto_Sans_Bengali({
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-bengali",
  display: "swap",
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-latin",
  display: "swap",
});

export const metadata: Metadata = {
  title: "KrishakBandhu AI (কৃষকবন্ধু AI) — মাটির বন্ধু, কৃষকের সাথী।",
  description:
    "পশ্চিমবঙ্গের ক্ষুদ্র কৃষকদের জন্য জলবায়ু-সহনশীল ও স্মৃতি-ভিত্তিক বাংলা কৃষি সহায়ক। Powered by Geniffy, Gemini API & Open-Meteo.",
};

export const viewport: Viewport = {
  themeColor: "#14452f",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="bn"
      className={`${notoBengali.variable} ${plusJakarta.variable}`}
    >
      <body className="font-sans antialiased bg-farm-canvas text-ink min-h-screen">
        <LanguageProvider>
          <FarmProvider>{children}</FarmProvider>
        </LanguageProvider>
      </body>
    </html>
  );
}
