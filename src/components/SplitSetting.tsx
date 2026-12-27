"use client";

import { SPLIT_KEY, SPLITS, type Split, pane } from "@/hooks/oneScreen";
import { useLocalSetting } from "@/hooks/useLocalSetting";
import { Segmented } from "./SettingControls";

const OPTIONS: { value: Split; label: string; hint: string }[] = [
  { value: "table", label: "Bigger table", hint: "Larger discards; your hand keeps its tiles and loses the space above them" },
  { value: "even", label: "Balanced", hint: "Room to read both" },
  { value: "hand", label: "Bigger hand", hint: "Larger claims and sets, and with the Shelves layout larger tiles; the discards shrink" },
];

/**
 * How one screen is shared between the table and the hand. It is in the settings
 * of both halves, and in neither's on a device that is only one of the two. The
 * page around them hears of a change through storage.
 */
export function SplitSetting() {
  const [split, setSplit] = useLocalSetting<Split>(SPLIT_KEY, "even", SPLITS);
  if (pane() === null) return null;
  return <Segmented label="Share of the screen" options={OPTIONS} value={split} onChange={setSplit} />;
}
