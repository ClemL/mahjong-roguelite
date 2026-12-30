/**
 * The codex: what there is to know about a run, in plain words. Numbers are
 * read from the code that uses them, so nothing here has to be kept in step
 * with it by hand. The rules of the hand itself are `ruleNotes` in `rules.ts`,
 * and what each upgrade does is in `upgrades.ts`; neither is repeated here.
 *
 * It gives away nothing of a story: not who is upgraded, nor who the boss is.
 */
import { ACHIEVEMENTS } from "./achievements";
import { BOSS_RULES } from "./bosses";
import { CHARM_IDS, CHARM_OFFERS } from "./charms";
import { OBJECTIVE_KINDS, OPENING_OBJECTIVES, type ObjectiveKind, STEPS, objectiveTitle } from "./objectives";
import type { Form, Sign } from "./opponents";
import type { Perks } from "./perks";
import { MEET_AGAIN_EVERY, STORY_IDS, STORY_ROUNDS } from "./story";
import { DEFAULT_RULES, GEMS_PER_ROUND, MINI_WALL, type RuleNote, STARTING_CHIPS, limitFaanFor, minFaanFor } from "./rules";
import type { TileCode } from "./tiles";
import { type Rarity, SHOP_OFFERS, UPGRADES, UPGRADE_IDS, type UpgradeId, REROLL_CHIPS, priceOf, rarityOdds } from "./upgrades";
import { SYNERGIES, SYNERGY_IDS, SYNERGY_NEEDS } from "./synergies";
import { TIERS, tierTerms } from "./tiers";

const NUMBERS = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen"];
const inWords = (n: number) => NUMBERS[n] ?? String(n);

/** How a run goes, from the first deal to the last. */
export const RUN_NOTES: readonly RuleNote[] = [
  {
    title: "A run",
    body:
      `A run is ${inWords(STORY_ROUNDS)} rounds. You open each one as East, and it ends when the deal has been ` +
      "all the way round and would come back to you. A dealer who wins keeps the deal, so a round is four hands or more. " +
      "The round wind moves on with each round, from East to South, West and North.",
  },
  {
    title: "Objectives",
    body:
      `Round 1 asks for ${inWords(OPENING_OBJECTIVES)} things. Every later round makes two of them harder, or adds a new ` +
      "one and makes another harder. Each is met the moment you reach it, and stays met. Meet them all to clear the " +
      "round. If the deal comes back to you with one still short, the run ends there.",
  },
  {
    title: "Winning the rest",
    body:
      "Once every objective is met, you finish the hand you are in and every hand left in the round is yours without being " +
      "played: a win on your own draw, at the most a hand pays. Those chips go to your purse with the rest.",
  },
  {
    title: "The most a hand pays",
    body:
      `${inWords(limitFaanFor(1))[0].toUpperCase()}${inWords(limitFaanFor(1)).slice(1)} faan in rounds 1 to 3, ` +
      `${inWords(limitFaanFor(4))} in rounds 4 to 6, and ${inWords(limitFaanFor(7))} from round 7. A hand worth more still ` +
      "counts in full for an objective or an achievement; it is only paid no more.",
  },
  {
    title: "The mini wall",
    body:
      `Once everyone has been dealt in, only ${MINI_WALL} tiles are left to draw. The rest are set aside, unseen, until the next deal.`,
  },
  {
    title: "Knocked out",
    body:
      "When the wall runs out, the opponent with the most tiles face up, flowers included, is out of the hand. Everything they " +
      "had but their discards is shuffled into a new wall, and play goes on without them. They still pay if somebody wins.",
  },
  {
    title: "Your perk",
    body:
      `Before round 1 you choose one of ${inWords(CHARM_OFFERS)} perks, out of the ${inWords(CHARM_IDS.length)} there are. It ` +
      "lasts for the whole run. Until the first deal you can change your mind.",
  },
  {
    title: "Gems",
    body:
      `Every round starts by giving you ${inWords(GEMS_PER_ROUND)} gems, and any you do not spend are kept. When an opponent ` +
      "is about to win, the table waits and you may spend one: the winning tile goes back into the wall and another, drawn " +
      "at random, takes its place. In their hand, they play on with it. In a pond, it is the new discard, which anybody may " +
      "claim. If the kong was being robbed, it is not made. The new tile can win too, and then you are asked again. With no " +
      "tile left in the wall to swap, there is nothing to spend a gem on.",
  },
  {
    title: "Winning",
    body:
      `Clear ${inWords(STORY_ROUNDS)} rounds and the run is won. You can stop there, or carry on for as long as you ` +
      "keep clearing rounds.",
  },
  {
    title: "Chips",
    body:
      `Everybody opens every round on ${STARTING_CHIPS} chips. What you hold at the end of a round you clear goes into ` +
      "your purse, which pays for upgrades and is never at stake at the table.",
  },
  {
    title: "The shop",
    body:
      "Opens each time you clear a round. It also opens before round 1, beside your perks, if your achievements gave you chips enough to " +
      `buy something in it. There are ${inWords(SHOP_OFFERS)} upgrades to choose from, or more with the right ` +
      "achievement. You may buy as many as you can pay for, on either screen, and what you do not spend is kept. " +
      `Others can be put out in their place for ${REROLL_CHIPS} chips, and ${REROLL_CHIPS} more each time after that. ` +
      "An upgrade you own sells back for half its price. Playing on one opened-out screen, each is tried on a hand you have won, " +
      "with its faan before and after.",
  },
  {
    title: "Synergies",
    body:
      `Own ${inWords(SYNERGY_NEEDS)} upgrades that go together and you get a bonus as well, for as long as you keep both. The shop ` +
      "says so on whatever would start or complete one. They are listed with the upgrades.",
  },
  {
    title: "Help with objectives",
    body:
      "Some upgrades add no faan. They make what you do count for more towards an objective, and the shop says which of yours one " +
      `would help with. ${UPGRADES.grace.name} is for one round only: it lets you miss an objective, and is gone once you have.`,
  },
  {
    title: "The boss",
    body:
      `Round ${STORY_ROUNDS} has a boss, who bends one rule of the table. The shop before it tells you which: ` +
      `${Object.values(BOSS_RULES).map(({ name, detail }) => `${name}: ${detail.charAt(0).toLowerCase()}${detail.slice(1)}`).join(". ")}.`,
  },
  {
    title: "How hard",
    body:
      `The first time you win a run, a harder way to play opens: ${TIERS[1].name}. Winning that opens ${TIERS[2].name}, and that ` +
      `${TIERS[TIERS.length - 1].name}. You choose before round 1, and each keeps what the last one asked. ${tierTerms(TIERS.length - 1).join(". ")}.`,
  },
  {
    title: "The daily run",
    body:
      "One run a day is the same for everybody: its deals, its perks and its shop. Nothing your achievements unlock counts in it, and " +
      "it is never at a harder setting. Try it as often as you like. Your best of the day is kept until midnight in New York.",
  },
  {
    title: "Achievements",
    body:
      `There are ${ACHIEVEMENTS.length}. The first time you earn one it unlocks something small for good: chips to ` +
      "start with, better odds in the shop, more to choose from, or a discount. It counts from your next run.",
  },
  {
    title: "Run history",
    body:
      "Every run is kept: how hard it was, what it was built from, how it ended and what it was lost for. Run history is on the " +
      "start page, and beside your progress on the phone.",
  },
  {
    title: "No clock",
    body: "Nothing times you. The table waits for your discard and for your answer to a claim, however long you take.",
  },
];

/** Every kind of objective: what it first asks, the most it comes to, and the first round that may ask it. */
export const OBJECTIVE_NOTES: readonly { kind: ObjectiveKind; first: string; last: string; from: number; about: string }[] =
  OBJECTIVE_KINDS.map((kind) => {
    const steps = STEPS[kind];
    return {
      kind,
      first: objectiveTitle({ kind, target: steps[0][0] }),
      last: objectiveTitle({ kind, target: steps[steps.length - 1][0] }),
      from: steps[0][1],
      about: {
        winHands: "Any win counts, on your own draw or somebody’s discard.",
        bigHand: "Flowers and your upgrades count towards it.",
        selfDraw: "A replacement tile after a kong or a flower is your own draw too.",
        eastWin: "You are East for the first hand, and again for as long as you keep the deal. Once it passes on, it is missed.",
        chips: `You open on ${STARTING_CHIPS}. Have this many at the end of any hand and it stays met, whatever you lose after.`,
        claims: "Chows and pungs you claim, and every kong, concealed ones included.",
        chows: "Claimed from the player before you. One you draw into your own hand does not count.",
        pungs: "Pungs you claim and every kong, concealed ones included. Three alike in your own hand do not count until claimed or konged.",
        honors: "Pungs you claim and every kong, concealed ones included. Any Wind will do, not only yours.",
        safeHands: "Any hand that does not end with somebody winning on your discard, a washout included. They need not be in a row.",
      }[kind],
    };
  });

/** The sets a hand is made of, each with tiles to show it. */
export const SET_NOTES: readonly { title: string; chinese: string; tiles: readonly TileCode[]; about: string }[] = [
  { title: "Chow", chinese: "上", tiles: ["s4", "s5", "s6"], about: "Three in a row of one suit. Claimed only from the player before you." },
  { title: "Pung", chinese: "碰", tiles: ["p2", "p2", "p2"], about: "Three of the same tile. Claimed from anybody." },
  { title: "Kong", chinese: "槓", tiles: ["dr", "dr", "dr", "dr"], about: "Four of the same tile. It counts as one set, and you draw another tile." },
  { title: "Pair", chinese: "眼", tiles: ["m9", "m9"], about: "Two of the same tile. A winning hand has one, beside its four sets." },
];
export const EXAMPLE_HAND: readonly TileCode[] = ["m1", "m2", "m3", "p4", "p5", "p6", "s7", "s8", "s9", "dg", "dg", "dg", "we", "we"];

export const RARITY_NAMES: Record<Rarity, string> = { common: "Common", rare: "Rare", legendary: "Legendary" };

/** Every upgrade there is, by rarity, with what it costs this player and how often a place in the shop is one. */
export function upgradeShelves(perks: Pick<Perks, "luck" | "discount">): {
  rarity: Rarity;
  odds: number;
  upgrades: { id: UpgradeId; price: number }[];
}[] {
  const odds = rarityOdds(perks.luck);
  return (Object.keys(RARITY_NAMES) as Rarity[]).map((rarity) => ({
    rarity,
    odds: odds[rarity],
    upgrades: UPGRADE_IDS.filter((id) => UPGRADES[id].rarity === rarity).map((id) => ({ id, price: priceOf(id, perks.discount) })),
  }));
}

/** What goes together, and what owning enough of it adds. */
export const SYNERGY_NOTES: readonly RuleNote[] = SYNERGY_IDS.map((id) => {
  const { name, chinese, of, detail } = SYNERGIES[id];
  return { title: `${name} ${chinese}`, body: `${detail}. Any ${inWords(SYNERGY_NEEDS)} of ${of.map((u) => UPGRADES[u].name).join(", ")}.` };
});

/** Who each of them is, away from the table. */
export const CHARACTER_NOTES: Record<Sign, string> = {
  rat: "Lends to the whole street and forgets none of it. Counts everything, starting with your chips.",
  ox: "Made the tiles, the table and most of the doors. Uses few words, and means all of them.",
  tiger: "Has won every battle, going by the Marshal’s own memoirs. Old friends with Niu, who lets that pass.",
  rabbit: "Sells remedies, and pays compliments with a needle in them. Would look wonderful in the lead role.",
  dragon: "Eight brothers stand between Long and the throne, and all of them write letters. Seldom impressed.",
  snake: "Hears everything and says only that she has heard it. Trades one secret for another, never for coin.",
  horse: "Bets on the rain, the furniture and the next tile. Arrives first and finds out where afterwards.",
  goat: "Dreams the lines and writes them down on waking. Has been one page from the end for years.",
  monkey: "Moves whatever is not nailed down, then helps you look for it. Fond of everybody, in a trying way.",
  rooster: "The finest voice on the street, by a vote of one. Sings whether or not there is an interval.",
  dog: "Guards the gate, the rules and the lost property box. Has never left a post without being told to.",
  pig: "Feeds the street, paid or not, and worries when a bowl comes back full. The kitchen has never closed.",
};

export const FORM_NOTES: Record<Form, string> = {
  furnace: "Iron from the forge, with a fire inside it. Met from round 2.",
  neon: "The second fitting: less smoke, more light, and not much of the old warmth. Met from round 5.",
  demon: `The boss of round ${STORY_ROUNDS}. No machinery at all: somebody who was never upgraded, and burned instead.`,
};

export const CAST_NOTES: readonly RuleNote[] = [
  {
    title: "Who you meet",
    body: "Three of the twelve sit down in each round, never the same three twice in a story. They talk to each other; you never have to answer.",
  },
  {
    title: "How they play",
    body:
      "All twelve play the same game, upgraded or not. An upgrade changes how they look and what they say, never their tiles. " +
      "Only the boss of the last round has a rule of their own. " +
      `Their hands must be worth ${minFaanFor(DEFAULT_RULES, false)} faan to win. Yours need ${minFaanFor(DEFAULT_RULES, true)}.`,
  },
  {
    title: "The story",
    body:
      `Each run tells one of ${inWords(STORY_IDS.length)} stories. Twice it takes a turn that depends on how you played, so ` +
      `each has ${inWords(4)} endings. Past round ${STORY_ROUNDS} everyone comes round again, once every ${inWords(MEET_AGAIN_EVERY)} rounds.`,
  },
];
