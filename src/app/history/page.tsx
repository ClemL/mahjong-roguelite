import type { Metadata } from "next";
import { RunHistoryPage } from "@/components/RunHistory";

export const metadata: Metadata = { title: "Run history · Mahjong Roguelite" };

export default function Page() {
  return <RunHistoryPage />;
}
