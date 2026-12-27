/**
 * What achievements leave a player with for good. Every one unlocks a little of
 * one of these, they add up, and a run is given the sum when it starts: one
 * earned halfway through a run counts from the next.
 *
 * None of them touches the table. The chips go in the purse, not on the felt,
 * since a round is scored from an equal stake and the chip objectives read it.
 */
export interface Perks {
  /** In the purse when a run starts, to spend before round 1 if they would buy anything. */
  chips: number;
  /** Steps up the shop's odds of something rare; see `rarityOdds`. */
  luck: number;
  /** Upgrades the shop puts out past the usual number. */
  offers: number;
  /** Percent off everything it sells. */
  discount: number;
}

export const NO_PERKS: Perks = { chips: 0, luck: 0, offers: 0, discount: 0 };

export function sumPerks(all: readonly Partial<Perks>[]): Perks {
  const sum = (key: keyof Perks) => all.reduce((n, p) => n + (p[key] ?? 0), 0);
  return { chips: sum("chips"), luck: sum("luck"), offers: sum("offers"), discount: sum("discount") };
}

/** What one achievement unlocks, in words. */
export function perkText(perk: Partial<Perks>): string {
  return [
    perk.chips ? `+${perk.chips} starting chips` : null,
    perk.luck ? "Better odds of rare upgrades" : null,
    perk.offers ? `+${perk.offers} upgrade in every shop` : null,
    perk.discount ? `${perk.discount}% off in the shop` : null,
  ]
    .filter(Boolean)
    .join(", ");
}
