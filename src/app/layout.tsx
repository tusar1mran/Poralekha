import type { Metadata } from "next";
import {
  Anek_Bangla,
  Inter,
  Noto_Sans_Bengali,
  Noto_Serif_Bengali,
  Tiro_Bangla,
} from "next/font/google";
import { getProgress } from "@/lib/data-store";
import "./globals.css";

const notoSerifBengali = Noto_Serif_Bengali({
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-serif",
  display: "swap",
});

const tiroBangla = Tiro_Bangla({
  subsets: ["bengali", "latin"],
  weight: ["400"],
  variable: "--font-tiro-bangla",
  display: "swap",
});

const notoSansBengali = Noto_Sans_Bengali({
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-noto-sans",
  display: "swap",
});

const anekBangla = Anek_Bangla({
  subsets: ["bengali", "latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-anek-bangla",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

export const metadata: Metadata = {
  title: "পড়ালেখা | সরকারি চাকরি প্রস্তুতি (১১–২০তম গ্রেড)",
  description:
    "বাংলাদেশের ১১ থেকে ২০তম গ্রেডের সরকারি চাকরির ২৪ সপ্তাহের সাপ্তাহিক লেকচার শিট, MCQ প্রশ্নব্যাংক, প্রগ্রেস ট্র্যাকার এবং মডেল টেস্ট অ্যাপ।",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  let theme = "light";
  let fontSize = "md";
  let fontFamily = "noto-serif";
  let layoutWidth = "comfortable";

  try {
    const progress = await getProgress();
    theme = progress.settings.theme ?? theme;
    fontSize = progress.settings.fontSize ?? fontSize;
    fontFamily = progress.settings.fontFamily ?? fontFamily;
    layoutWidth = progress.settings.layoutWidth ?? layoutWidth;
  } catch {
    // fallback to defaults
  }

  return (
    <html
      lang="bn"
      data-theme={theme}
      data-font-size={fontSize}
      data-font={fontFamily}
      data-layout={layoutWidth}
      className={`${notoSerifBengali.variable} ${tiroBangla.variable} ${notoSansBengali.variable} ${anekBangla.variable} ${inter.variable}`}
      suppressHydrationWarning
    >
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
