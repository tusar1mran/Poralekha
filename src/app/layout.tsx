import type { Metadata, Viewport } from "next";
import {
  Anek_Bangla,
  Inter,
  Noto_Sans_Bengali,
  Noto_Serif_Bengali,
  Tiro_Bangla,
} from "next/font/google";
import { AppShell } from "@/components/AppShell";
import { AuthModal } from "@/components/AuthModal";
import { AuthProvider } from "@/components/AuthProvider";
import { ProgressProvider } from "@/components/ProgressProvider";
import { getProgress } from "@/lib/data-store";
import { DEFAULT_PROGRESS } from "@/lib/progress-utils";
import type { ProgressData } from "@/lib/types";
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
  applicationName: "পড়ালেখা",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: [{ url: "/icons/apple-touch-icon.png", sizes: "180x180", type: "image/png" }],
  },
  appleWebApp: {
    capable: true,
    title: "পড়ালেখা",
    statusBarStyle: "default",
  },
};

export const viewport: Viewport = {
  themeColor: "#1d3557",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  let initialProgress: ProgressData = DEFAULT_PROGRESS;
  let theme = DEFAULT_PROGRESS.settings.theme;
  let fontSize = DEFAULT_PROGRESS.settings.fontSize;
  let fontFamily = DEFAULT_PROGRESS.settings.fontFamily;
  let layoutWidth = DEFAULT_PROGRESS.settings.layoutWidth;

  try {
    initialProgress = await getProgress();
    theme = initialProgress.settings.theme ?? theme;
    fontSize = initialProgress.settings.fontSize ?? fontSize;
    fontFamily = initialProgress.settings.fontFamily ?? fontFamily;
    layoutWidth = initialProgress.settings.layoutWidth ?? layoutWidth;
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
      <body className="min-h-screen antialiased">
        <AuthProvider>
          <ProgressProvider initialGuestProgress={initialProgress}>
            <AppShell>{children}</AppShell>
            <AuthModal />
          </ProgressProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
