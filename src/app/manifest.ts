import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "পড়ালেখা — সরকারি চাকরি ও ব্যাংক প্রস্তুতি",
    short_name: "পড়ালেখা",
    description:
      "সরকারি চাকরি (১১–২০তম গ্রেড) ও ব্যাংক চাকরির সাপ্তাহিক লেকচার শিট, MCQ প্রশ্নব্যাংক, মডেল টেস্ট ও প্রগ্রেস ট্র্যাকার।",
    lang: "bn",
    dir: "ltr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#f3efe6",
    theme_color: "#1d3557",
    categories: ["education"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "ব্যাংক প্রস্তুতি", url: "/bank", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "প্রশ্নব্যাংক", url: "/questions", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
