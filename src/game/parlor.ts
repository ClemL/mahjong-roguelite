/**
 * The parlor between rounds: all twelve of them about the place, talking among
 * themselves for as long as the shop is open.
 *
 * It is a list of short exchanges, each between people who have something to
 * say to each other. The server draws which are heard at each shop, because
 * that follows the run's seed and what has become of everyone in it; a screen
 * is told their numbers and how long the shop has been open, and works out from
 * that what has been said so far. Both screens are then at the same line, and
 * so is one that has been closed and opened again.
 *
 * As at the table, the player never has a line, nobody hurries them, and
 * nobody advises them on what to buy.
 */
import type { Form, Sign } from "./opponents";
import { createRng, shuffle } from "./rng";
import { type Line, type Told, tableOf } from "./story";

export interface Exchange {
  /** Only heard once every one of these has had an upgrade. */
  rebuilt?: readonly Sign[];
  /** Only heard while none of these has. */
  plain?: readonly Sign[];
  lines: readonly Line[];
}

/** "pig: Who wants the last dumpling?", a line each. */
function talk(said: string, who: Pick<Exchange, "rebuilt" | "plain"> = {}): Exchange {
  const lines = said.trim().split("\n").map((l): Line => {
    const at = l.indexOf(": ");
    return { sign: l.slice(0, at).trim() as Sign, text: l.slice(at + 2).trim() };
  });
  return { ...who, lines };
}

/** Numbered by where they stand, and a shop that is open goes by the numbers: add at the end. */
export const EXCHANGES: readonly Exchange[] = [
  talk(`pig: Who wants the last dumpling?
        dog: Regulations say it goes to the guest.
        pig: Everybody’s a guest, Captain.
        monkey: Problem solved. It’s gone.`),
  talk(`rooster: Did you hear my humming? That was in four keys.
        ox: Heard it.
        rooster: And?
        ox: Pick one.`),
  talk(`rat: Somebody owes the tea jar three coins.
        horse: I’ll flip you for it. Double or nothing.
        rat: You said that when it was one coin.`),
  talk(`goat: The tiles sound like rain when they are washed.
        snake: They sound like gossip, dear. Listen closer.
        goat: …Now I hear it. Who is Mrs. Fong?`),
  talk(`tiger: I once won a hand with one eye shut!
        rabbit: How brave, Marshal. Which eye?
        tiger: The one that knew the rules.`, { plain: ["tiger"] }),
  talk(`dragon: This tea is lukewarm.
        pig: You’ve been holding it for an hour, Highness.
        dragon: And at no point did it improve.`),
  talk(`monkey: I swapped the salt and the sugar.
        pig: I know. I swapped them back.
        monkey: Then I swapped them again.
        dragon: That would explain the tea.`),
  talk(`dog: Lost property: one glove, one fan, one set of teeth.
        horse: The teeth are mine. I won them.
        dog: From whom?
        horse: He couldn’t say.`),
  talk(`snake: I know what everybody in this room is hiding.
        monkey: What am I hiding?
        snake: My left shoe.
        monkey: …She’s good.`),
  talk(`rabbit: What a lovely robe, Maestro. So brave, at your age.
        rooster: Thank you! …Wait.`),
  talk(`ox: Fixed the wobbly table.
        goat: I liked the wobble. It had opinions.
        ox: Can put it back.`),
  talk(`tiger: In my day we played with tiles of solid iron!
        ox: I made those. They were tin.
        tiger: HEAVY tin.`, { plain: ["tiger"] }),
  talk(`horse: Fifty chips says it rains before supper.
        goat: It is raining now.
        horse: And I’d like to be paid.`),
  talk(`rat: Do you know what this building is worth?
        pig: To me? Everything.
        rat: I was hoping for a number.`),
  talk(`dragon: My ninth brother has written again. He has learned the flute.
        rooster: A rival! Is he any good?
        dragon: He enclosed an apology.`),
  talk(`dog: Who left the back door open?
        snake: A friend of mine was leaving.
        dog: I saw no one leave.
        snake: Yes. She is very good.`),
  talk(`pig: Eat something, Yang. You’re all beard.
        goat: I had a very large sunset at four o’clock.
        pig: I’ll get you some noodles.`),
  talk(`rabbit: Captain, would you hold my fan? And this. And this.
        dog: Yes, ma’am. How long for, ma’am?
        rabbit: Oh, until spring.`),
  talk(`monkey: Knock knock.
        dog: Who is it? State your business.
        monkey: You’re no fun at this.
        dog: Sir, step away from the door.`),
  talk(`ox: Eight Bamboo’s chipped.
        rat: Then it is a Seven and a half. I can offer a discount.
        ox: It’s chipped. Not for sale.`),
  talk(`rooster: I should sing something for the interval.
        snake: I heard the interval has been cancelled.
        rooster: By whom?
        dragon: By popular request.`),
  talk(`horse: What’s the longest anybody ever sat at one table?
        ox: My uncle. Eleven years.
        horse: Did he win?
        ox: Fell asleep.`),
  talk(`tiger: Who moved my chair? I had it facing the enemy!
        rabbit: It was facing the soup, Marshal.
        tiger: I stand by what I said.`),
  talk(`goat: What rhymes with “Nine of Dots”?
        monkey: “Lots and lots and lots and lots.”
        goat: …That is better than mine.`),
  talk(`rat: Madam, that secret about the harbor. What would it cost me?
        snake: One of yours.
        rat: That is outrageous. I have only the one.`),
  talk(`pig: Seasons came up twice last night. Spring and winter together.
        goat: They were always fond of each other.
        ox: Makes a mess of the roof.`),
  talk(`dragon: Must it always be mahjong? Is there no other game?
        dog: There is checkers, Highness.
        dragon: Deal the mahjong.`),
  talk(`rabbit: I never cheat. It is so unladylike.
        monkey: There’s a Red Dragon in your sleeve.
        rabbit: He was cold.`),
  talk(`horse: I bet the chandelier falls this year.
        dog: I inspected it myself.
        horse: So that’s a no? Shame. I’ve had it at nine to one since March.`),
  talk(`tiger: This stool is beneath me.
        ox: That’s how stools work.`),
  talk(`snake: The lady at table six is in love.
        rooster: With me?
        snake: With her hand. Three dragons, poor thing.`),
  talk(`monkey: Zhu, what’s in the soup?
        pig: Ginger, bone, and patience.
        monkey: I got a button.
        pig: That’s where that went.`),
  talk(`rat: I have counted the lanterns. We are paying for forty and lighting thirty-nine.
        goat: The dark one is mine. I am resting my eyes on it.`),
  talk(`dog: New rule. No running indoors.
        horse: Is walking fast running?
        dog: …I’ll look it up.`),
  talk(`rooster: They say every tile has a voice.
        dragon: Then why do we only ever hear yours?`),
  talk(`rabbit: The quiet one has such nice manners. Never interrupts.
        monkey: Maybe they’re a statue.
        pig: Statues don’t finish my dumplings.`),
  talk(`ox: Swept up. Found eleven flowers.
        dog: There are only eight in a set.
        ox: Know that.
        monkey: Don’t look at me. All right, look at me a little.`),
  talk(`snake: A letter came for you, Highness. It is from your father.
        dragon: What does it say?
        snake: I would never read it! …He wants his umbrella back.`),
  talk(`horse: Heads I sit, tails I stand.
        rat: You’ve been flipping that coin for ten minutes.
        horse: It keeps landing on Zhu.`),
  talk(`pig: Quiet tonight.
        ox: Good.
        goat: Listen. Even the kettle is thinking.`),

  // Once the workshop has had them.
  talk(`pig: Marshal, could you stand closer to the stove?
        tiger: Why? Is it under attack?
        pig: No, it went out. You’re warmer.`, { rebuilt: ["tiger"] }),
  talk(`monkey: Marshal, there’s a bird nesting in your shoulder.
        tiger: She has been promoted to lieutenant.`, { rebuilt: ["tiger"] }),
  talk(`rat: My new arms count twice as fast.
        snake: And how much richer are you?
        rat: I am twice as sure that I am not.`, { rebuilt: ["rat"] }),
  talk(`horse: Watch this! Zero to the door in one second!
        dog: Sir, the door was closed.
        horse: It isn’t now!`, { rebuilt: ["horse"] }),
  talk(`goat: Does it hurt, being faster?
        horse: Only when I stop. So I don’t.`, { rebuilt: ["horse"] }),
  talk(`ox: Maestro. You’re leaking.
        rooster: That is EMOTION.
        ox: It’s oil.`, { rebuilt: ["rooster"] }),
  talk(`dragon: You are humming, Maestro.
        rooster: I am switched off.
        dragon: Then what is that dreadful sound?
        monkey: Reviews.`, { rebuilt: ["rooster"] }),
  talk(`pig: Lady Tu, you’re glowing!
        rabbit: How sweet of you, Uncle.
        ox: No. You’re glowing. Sit away from the curtains.`, { rebuilt: ["rabbit"] }),
  talk(`monkey: My new hand does tricks by itself. Pick a card.
        dog: This is my badge.
        monkey: I said by itself. I’m as surprised as you are.`, { rebuilt: ["monkey"] }),
  talk(`goat: Trickster, do machines dream?
        monkey: Mine does. It dreams about your wallet.`, { rebuilt: ["monkey"] }),
  talk(`pig: Captain, have some soup.
        dog: I run on lamp oil now, Uncle.
        pig: I’ll put scallions in it.`, { rebuilt: ["dog"] }),
  talk(`rabbit: Madam, does the new arm keep secrets too?
        snake: It keeps them alphabetically.`, { rebuilt: ["snake"] }),

  // And more for everybody, since a run came to have eight rounds.
  talk(`dog: Somebody has been feeding the statue.
        pig: He looked hungry.
        dog: He is granite, Uncle.
        pig: He finished the bowl.`),
  talk(`rooster: I shall be remembered for a hundred years!
        rat: At what rate?`),
  talk(`goat: I wrote a poem about the North Wind.
        ox: How’s it go?
        goat: South, mostly.`),
  talk(`monkey: I can walk past the Captain without him seeing.
        dog: I see you now.
        monkey: This is me coming back.`),
  talk(`dragon: At the palace we had a servant just to shuffle.
        rabbit: How grand, Highness. And who played?
        dragon: Also him.`),
  talk(`horse: Guess how many beans are in the jar!
        snake: Four hundred and twelve.
        horse: You counted them?
        snake: I asked the jar.`),
  talk(`tiger: I shall now demonstrate the Silent Advance!
        goat: I heard a vase.
        tiger: The vase is part of it!`),
  talk(`ox: Who’s been sharpening the chopsticks?
        tiger: A soldier is always prepared.
        pig: So THAT’S what happened to the tablecloth.`),
  talk(`rat: One of these coins is false.
        monkey: Which one?
        rat: The one with your face on it.
        monkey: It’s a good likeness, though.`),
  talk(`rabbit: I heard two people came to blows over a White Dragon.
        dragon: I am told it was a very plain argument.`),
  talk(`pig: My grandmother could tell a tile by the smell.
        horse: What does the One of Dots smell like?
        pig: Pancakes. She lost a lot.`),
  talk(`snake: Your tea leaves show a tall stranger, Captain.
        dog: Did they sign in?`),
  talk(`goat: I counted the stairs going up, and there were twelve.
        horse: And coming down?
        goat: I have not come down yet.`),
  talk(`rooster: The echo in the cellar is magnificent.
        ox: That’s the plumber.
        rooster: He has a gift!`),
  talk(`dragon: What is this stain on my ledger of grievances?
        rat: Soy sauce, Highness.
        dragon: Add it to the ledger.`),
  talk(`rabbit: Do I look mysterious from here, Madam?
        snake: You look like someone standing in a cupboard.
        rabbit: But a mysterious one.`),
  talk(`monkey: What’s the opposite of a kong?
        tiger: Retreat!
        ox: Three tiles and a grudge.`),
  talk(`pig: Somebody left a lute in the rice.
        goat: I hoped it would grow.`),
];

/** Fresh exchanges to a shop: a couple of minutes of them, and enough of the rest for all eight. */
export const FRESH = 6;

export type Rebuilt = Partial<Record<Sign, Exclude<Form, "demon">>>;

/**
 * What the run has made of everyone by the end of a round. A boss is not among
 * them: beaten, they are themselves again.
 */
export function rebuiltBy(run: Told, round = run.round): Rebuilt {
  const forms: Rebuilt = {};
  for (let r = 1; r <= round; r += 1) {
    for (const { sign, form } of tableOf({ ...run, round: r })) if (form && form !== "demon") forms[sign] = form;
  }
  return forms;
}

function fits({ rebuilt = [], plain = [] }: Exchange, forms: Rebuilt): boolean {
  return rebuilt.every((s) => forms[s]) && !plain.some((s) => forms[s]);
}

/**
 * The exchanges to hear at the shop after a round, in order: some not heard at
 * an earlier shop of this run, two at most about somebody's upgrades, and then
 * all the rest that suit, for a player who stays.
 */
export function drawTalk(run: Told): number[] {
  const order = shuffle(EXCHANGES.map((_, i) => i), createRng((run.seed ^ 0x7ea40b5) >>> 0));
  const heard = new Set<number>();
  for (let round = 1; ; round += 1) {
    const forms = rebuiltBy(run, round);
    const suits = order.filter((i) => fits(EXCHANGES[i], forms));
    const unheard = suits.filter((i) => !heard.has(i));
    const machines = unheard.filter((i) => EXCHANGES[i].rebuilt).slice(0, 2);
    const picked = [...machines, ...unheard.filter((i) => !EXCHANGES[i].rebuilt)].slice(0, FRESH);
    // Back in the drawn order, or every shop would open on the machines.
    const fresh = order.filter((i) => picked.includes(i));
    if (round >= run.round) {
      const rest = suits.filter((i) => !fresh.includes(i));
      // What has not been heard yet before what has.
      return [...fresh, ...rest.filter((i) => !heard.has(i)), ...rest.filter((i) => heard.has(i))];
    }
    for (const i of fresh) heard.add(i);
  }
}

/**
 * The exchanges before round 1, when nobody has been rebuilt: the run's own
 * order from its far end, which the shops after it are the last to get to.
 */
export function openingTalk(run: Pick<Told, "seed">): number[] {
  return drawTalk({ seed: run.seed, round: 1, rounds: [] })
    .filter((i) => fits(EXCHANGES[i], {}))
    .reverse();
}

/** The parlor as a screen is told of it. */
export interface ParlorView {
  talk: number[];
  rebuilt: Rebuilt;
  /** How long the shop had been open when this was sent, in ms. */
  openFor: number;
}

export interface Said extends Line {
  key: string;
  form?: Form;
  /** Opens an exchange, which a little space sets apart from the last. */
  first: boolean;
}

/** Long enough to read a line before the next one comes, and a breath between exchanges. */
const lineMs = (text: string): number => 1500 + text.length * 50;
const BREATH_MS = 2500;

/**
 * The last `keep` lines said once the shop has been open this long, and how
 * long until the next. The talk starts over when it runs out.
 */
export function parlorAt({ talk: order, rebuilt }: Pick<ParlorView, "talk" | "rebuilt">, openFor: number, keep: number): { said: Said[]; next: number } {
  const script = order.flatMap((i) =>
    (EXCHANGES[i]?.lines ?? []).map((line, n, all) => ({
      line,
      id: `${i}.${n}`,
      first: n === 0,
      ms: lineMs(line.text) + (n === all.length - 1 ? BREATH_MS : 0),
    })),
  );
  const length = script.reduce((ms, s) => ms + s.ms, 0);
  if (length === 0) return { said: [], next: Infinity };
  const elapsed = Math.max(0, openFor);
  const lap = Math.floor(elapsed / length);
  let left = elapsed - lap * length;
  let at = 0;
  while (at < script.length - 1 && left >= script[at].ms) left -= script[at++].ms;
  const upTo = lap * script.length + at;
  const said: Said[] = [];
  for (let n = Math.max(0, upTo - keep + 1); n <= upTo; n += 1) {
    const { line, id, first } = script[n % script.length];
    said.push({ ...line, key: `${Math.floor(n / script.length)}:${id}`, form: rebuilt[line.sign], first });
  }
  return { said, next: Math.max(1, script[at].ms - left) };
}
