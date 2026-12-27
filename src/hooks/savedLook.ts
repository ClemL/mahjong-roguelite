import { type Appearance, DEFAULT_APPEARANCE, STORAGE_KEY, normalizeAppearance } from "@/game/appearance";
import { recall } from "./device";

/** The look saved on this device, sent with a new table so the hand can match it. */
export function savedLook(): Appearance {
  try {
    return normalizeAppearance(JSON.parse(recall(STORAGE_KEY) ?? "null"));
  } catch {
    return DEFAULT_APPEARANCE;
  }
}
