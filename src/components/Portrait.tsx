import type { CSSProperties } from "react";
import { PORTRAIT_STYLES } from "@/game/appearance";
import type { Form, Sign } from "@/game/opponents";

/**
 * An opponent's picture. The bust is for the dialog: every style's address is
 * given, and the document's `data-portraits` picks one in CSS, so changing
 * styles needs no render and fetches one file. The pixel sprite is for a chat
 * bubble or a name plate, and is the same in every style: two frames, eyes open
 * and shut. One who has been rebuilt has one picture, whatever the style.
 *
 * Decorative: wherever it is used, the name is beside it.
 */
export function Portrait({ sign, form, size, className }: { sign: Sign; form?: Form; size: "bust" | "pixel"; className?: string }) {
  const style = (
    size === "pixel"
      ? { "--sprite": `url("/opponents/pixel/${form ? `${form}/` : ""}${sign}.png")` }
      : Object.fromEntries(PORTRAIT_STYLES.map(({ value }) => [`--portrait-${value}`, `url("/opponents/${form ?? value}/${sign}.webp")`]))
  ) as CSSProperties;
  return (
    <span
      className={`portrait portrait--${size}${className ? ` ${className}` : ""}`}
      style={style}
      data-sign={sign}
      data-form={form}
      aria-hidden
    />
  );
}
