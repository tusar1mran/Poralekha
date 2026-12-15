import type { Metadata } from "next";
import { BcsSyllabusClient } from "@/components/BcsSyllabusClient";

export const metadata: Metadata = {
  title: "বিসিএস প্রিলিমিনারি সিলেবাস ট্র্যাকার",
};

export default function SyllabusPage() {
  return <BcsSyllabusClient />;
}
