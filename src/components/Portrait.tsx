import type { CSSProperties } from "react";
import { PORTRAIT_STYLES } from "@/game/appearance";
import type { Sign } from "@/game/opponents";

/**
 * An opponent's picture: the bust for a dialog, or the mini for a name plate or
 * a toast. Every style's address is given, and the document's `data-portraits`
 * picks one in CSS, so changing styles needs no render and fetches one file.
 *
 * Decorative by default: wherever it is used, the name is beside it.
 */
export function Portrait({ sign, size, className }: { sign: Sign; size: "bust" | "mini"; className?: string }) {
  const file = size === "mini" ? `${sign}-mini` : sign;
  const style = Object.fromEntries(
    PORTRAIT_STYLES.map(({ value }) => [`--portrait-${value}`, `url("/opponents/${value}/${file}.webp")`]),
  ) as CSSProperties;
  return (
    <span
      className={`portrait portrait--${size}${className ? ` ${className}` : ""}`}
      style={style}
      data-sign={sign}
      aria-hidden
    />
  );
}
