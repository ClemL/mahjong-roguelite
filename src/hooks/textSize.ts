"use client";

import { useEffect } from "react";
import type { SegmentOption } from "@/components/SettingControls";
import { useLocalSetting } from "./useLocalSetting";

/**
 * Text size, per device, as in the owner's other apps: 70% to 130%. It scales
 * every font size the stylesheets give in px (they multiply by --text-scale,
 * set from data-text on <html> in text-size.css) and leaves tiles alone, since
 * the table and the hand are laid out around their sizes.
 */
export type TextSize = "70" | "80" | "90" | "100" | "115" | "130";
export const TEXT_SIZES: readonly TextSize[] = ["70", "80", "90", "100", "115", "130"];
export const DEFAULT_TEXT_SIZE: TextSize = "100";
export const TEXT_SIZE_KEY = "hk-mahjong.text-size";

export const TEXT_SIZE_OPTIONS: SegmentOption<TextSize>[] = [
  { value: "70", label: "70%", hint: "The smallest text, for the most room on a small screen" },
  { value: "80", label: "80%", hint: "Smaller text, more room for the table" },
  { value: "90", label: "90%", hint: "A little smaller than usual" },
  { value: "100", label: "100%", hint: "The usual size" },
  { value: "115", label: "115%", hint: "Larger text, tiles unchanged" },
  { value: "130", label: "130%", hint: "The largest text, for reading at arm's length" },
];

/**
 * Inlined in <head> so a saved size applies before first paint. Only the
 * listed values are applied; storage that throws leaves the default.
 */
export const TEXT_SIZE_INIT_SCRIPT = `try{var v=localStorage.getItem(${JSON.stringify(TEXT_SIZE_KEY)});if(${JSON.stringify(
  TEXT_SIZES.filter((s) => s !== DEFAULT_TEXT_SIZE),
)}.indexOf(v)>=0)document.documentElement.setAttribute("data-text",v)}catch(e){}`;

export function applyTextSize(size: TextSize): void {
  if (size === DEFAULT_TEXT_SIZE) document.documentElement.removeAttribute("data-text");
  else document.documentElement.setAttribute("data-text", size);
}

/** This device's text size, kept on <html> while the setting is read or changed. */
export function useTextSize(): [TextSize, (size: TextSize) => void] {
  const [size, setSize] = useLocalSetting<TextSize>(TEXT_SIZE_KEY, DEFAULT_TEXT_SIZE, TEXT_SIZES);
  useEffect(() => applyTextSize(size), [size]);
  return [size, setSize];
}
