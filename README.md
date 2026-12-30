# Mahjong Roguelite

Hong Kong old-style mahjong as a solo run. A tablet is the table, your phone
holds your hand, and three computer players fill the other seats; or one screen
is both, such as a foldable like the OnePlus Open, open or folded. A run is a
series of rounds; every round asks for more than the last, and missing an
objective ends the run. Built with Next.js and deployed to Vercel.

It grew out of [ClemL/mahjong](https://github.com/ClemL/mahjong), the
multiplayer table: the rules engine, the felt and the phone controller are from
there, and everything about playing with other people is gone.

![CI](https://github.com/ClemL/mahjong-roguelite/actions/workflows/ci.yml/badge.svg)

## A run

1. Open the site on a tablet and press **Be the table on this screen**. It shows
   one QR code.
2. Scan it with your phone, type a name and sit down. One phone, one player: the
   code is spent, and a second phone is refused. **Change phone** on the tablet
   frees the seat and shows a new code; the hand waits as it is.
   Or press **Play on this screen alone** on any device: no code and no second
   device ([One screen](#one-screen)).
3. Start the run, from either screen, and choose one of three [perks](#perks).
4. **You open every round as East, and the round ends when the deal comes back
   to you**: it has passed all four seats. A dealer who wins keeps the deal, so
   a round is at least four hands. Everyone starts each round on 100 chips.
5. **Meet every objective to clear the round.** Round 1 asks for
   three. Every later round keeps those and either raises two of them, or adds a
   new one and raises another; the list marks which are new or raised. Each is
   something to reach, so it is met for good the moment you reach it. If the deal
   comes back with one still short, the run ends there.
   **Once all of them are met, you win the rest of the round**: you finish the hand
   you are in, and every hand left is yours without being played, as a win on your
   own draw at the most a hand pays. The deal passes on each of them, yours included.
6. **Eight rounds win the run**, and tell its story. You can stop there or carry on for as long as
   you last.

### What a hand pays, and running out of wall

A hand is paid for at most **3 faan in rounds 1 to 3, 5 in rounds 4 to 6, and 7 from
round 7** (8, 24 and 48 chips from each payer). A hand worth more still counts in full
for an objective or an achievement.

The wall is a **mini wall**: once everyone has been dealt in, 56 tiles are left to draw
and the rest are set aside, unseen, until the next deal. A gem or the Second Draw can
still take its tile from those when the wall itself has none.

When the wall runs out, the hand does not end. **The computer player with the most
tiles face up**, flowers included, is **knocked out**: their hand and everything in
front of them but their discards is shuffled into a new wall, and play goes on past
their empty chair. On a tie it is whoever would have played next. They still pay if
somebody wins, and are back for the next hand. If it runs out again, the next one
goes; only with all three gone is the hand washed out.

### Gems

Every round starts by giving you **two gems**; any you do not spend are kept.
When an opponent is about to win, the table waits and your phone asks: spend a
gem to turn the win away, or let it stand, with what it would cost you beside it.
There is no hurry. Turned away, the winning tile goes back to a random place in
the wall and another, drawn at random, takes its place:

* **They drew it:** they get the new tile and play on.
* **Somebody threw it:** the new tile lies in the pond instead, and anybody may
  claim it.
* **They were robbing a kong:** the kong is not made, and its owner plays on with
  the new tile.

The new tile can win too, and then you are asked again. With no gem, the win
simply stands. Both screens see who is about to win, on
what and for how much; nobody sees a tile that went into a hand.

The computer players need **2 faan** to win. You need 1.

### The tutorial

Before a first run the phone opens four short pages: objectives, perks, gems and the
shop. **Skip tutorial**, or Back, closes it at any point, and it does not come back on
its own. **Tutorial** in the phone’s or the tablet’s lobby opens it again.

### Perks

Before round 1 you are offered three of these thirteen, drawn from the run's seed.
The one you choose lasts for the run, and you can change your mind until the first
deal. They are in [`src/game/charms.ts`](src/game/charms.ts), where they are called
charms, because the code calls what an achievement unlocks a perk.

| Perk | What it does |
| --- | --- |
| Trading Post 交換 | Once a hand, when you chow, swap that chow for a set another player has on show. A concealed kong is not on show. If nobody has a set yet, it waits for a later chow |
| Flower Thief 偷花 | Discard the same tile twice in a row and take a flower or season of your own wind from whoever has one |
| Jewel Box 寶盒 | +1 gem at the start of every round |
| Second Draw 重摸 | Once a hand, on your turn, send the tile you just drew back to the wall for another at random |
| Long Reach 長手 | Chow from any player's discard, not only the one before you |
| Host’s Bouquet 迎春 | Every hand you deal opens with a flower or season of yours, if the wall has one |
| Red Envelope 利是 | +30 chips in your purse for every round you clear |
| Haggler 講價 | 25% off everything in the shop between rounds, on top of what achievements take off |
| Keen Eye 慧眼 | One more upgrade in the shop between rounds, with better odds of rare ones |
| Gem Cutter 玉匠 | When you clear a round, every gem you still hold pays 10 chips, and you keep the gem |
| Spoils 戰利 | +1 gem for every opponent knocked out, once the hand is over |
| Paper Umbrella 紙傘 | You pay half when an opponent wins on their own draw |
| Dragon’s Whisker 龍鬚 | Every hand you deal starts with a pair of dragons, if the wall has one |

Measured over 31 to 50 runs each, on the same seeds and with the shop, the Normal computer
cleared 46% of its rounds with the Red Envelope, which changes nothing in play. With the
Haggler, Keen Eye and Gem Cutter it was 45%, Spoils and Paper Umbrella 49%, Jewel Box 57%
and Dragon’s Whisker 65%. Each is good to about 9 points. The computer buys whatever costs
most, so the perks for the shop should be worth more to a person than these say.

### Seeing them work

Every perk and upgrade has a small picture that moves once, when it is chosen or bought.
During a hand a badge on both screens says what just happened, and the tiles cross the
felt between the racks and the wall: a win turned away with a gem, a player knocked out,
a set traded, a flower stolen, a tile drawn again. Tiles nobody has shown cross face down.
An objective says so as it is met. On a win, each upgrade that paid lights up its line of
the breakdown in turn, and the shop shows what the Haggler, Keen Eye, Gem Cutter and Red
Envelope did for it.

The larger moments have scenes of their own, on the tablet:

* **Somebody comes back rebuilt.** As the round is dealt, the picture you knew gives way
  to the new one. In round 8 the lights drop and the boss comes in with their rule.
* **A hand is counted.** Its patterns land one at a time and the total goes up with them,
  what your upgrades add last.
* **The wall runs low.** From ten tiles the count is lit, and the rack of whoever would be
  knocked out is marked “At risk”.
* **The opponents react.** Their sprites jump for a win, shake at a gem, fret when at risk
  and fall over when knocked out.
* **A run ends.** Both screens open their summary on the rounds cleared, the final chips,
  the best hand, and everything the run was built from.

**Skip** cuts an entrance short. Play never waits for any of this. With reduced motion the badges
still come up, and nothing moves.

### The shop

The chips you finish a cleared round with go into your purse, and the shop opens
until the next round is dealt, on both screens. It puts out three upgrades,
drawn from the run's seed, and never one you own. Buy as many as the purse
allows; what is left is kept. They last for the run, and the next round still
opens on 100 chips each. No upgrade carries over to another run; what your
[achievements](#achievements) unlock does.

**↻ Others** puts out different upgrades for 10 chips, and 10 more each time after that
until the shop closes. **Sell…** gives back half the price of an upgrade you own.

Own two upgrades that go together and you get a bonus as well, worked out from what you
own. They are in [`src/game/synergies.ts`](src/game/synergies.ts):

| Synergy | Any two of | Adds |
| --- | --- | --- |
| Dragon Court 龍庭 | Red Lantern, Jade Seal, Blank Page, Lantern Festival | +2 faan with a set or the pair of any Dragon |
| Alliance 結盟 | Ink Brush, Loose Change, Bamboo Grove, Three Kingdoms | +1 faan with sets of two suits or more |
| Three Gorges 長江 | Long River, Both Ends, Twin Dragons | +1 faan with three chows or more |
| Quarry 石場 | Weather Vane, Bookends, Middle Path, Fourth Wheel, Stone Garden, Jade Mountain | +1 faan with two pungs or kongs or more |
| Full Garden 花園 | Flower Basket, Hundred Flowers | +1 faan with a flower or season |
| Sunrise 日出 | Morning Sun, Dragon Throne | +1 faan once the deal has passed on from you |
| Night Tide 夜潮 | Lucky Fingers, Closed Fan, Moon from the Sea | +1 faan when you draw the winning tile yourself |
| Market Day 市集 | Open House, Much Obliged, Empty Chairs | +1 faan when you win on a discard with a claimed set |

It also opens **before round 1** for a player whose achievements gave them chips
enough to buy something in it, with round 1's objectives beside it to shop
against and the perks above it. Anyone else only chooses a perk.

| Upgrade | Adds | Chips |
| --- | --- | --- |
| Red Lantern 紅中, Jade Seal 發財, Blank Page 白板 | +3 faan for a set of that dragon, or +2 for the pair | 40 |
| Fourth Wheel 槓 | +3 faan for each kong, or +1 for two pungs without one | 40 |
| Weather Vane 風牌 | +2 faan for each set of Winds, whichever wind, and +1 for a pair | 50 |
| Bookends 幺九 | +1 faan for each pung or kong of 1s or 9s | 50 |
| Long River 平糊 | +1 faan when all four sets are chows | 50 |
| Morning Sun 莊家 | +1 faan while you are East | 50 |
| Middle Path 中張 | +1 faan for each pung or kong of 4s, 5s or 6s | 50 |
| Open House 開門 | +1 faan when you have claimed three or more sets | 50 |
| Bare Branch 無花 | +1 faan with no flowers or seasons | 50 |
| Both Ends 老少 | +1 faan with a chow of 1-2-3 and a chow of 7-8-9, in any suits | 40 |
| Three Kingdoms 三國 | +1 faan with a set of each suit | 60 |
| Lucky Fingers 自摸 | +1 faan when you draw the winning tile | 60 |
| Closed Fan 門前清 | +1 faan when you have claimed no set | 60 |
| Flower Basket 花 | +1 faan with two or more flowers or seasons | 60 |
| Much Obliged 多謝 | +1 faan when you win on somebody’s discard | 80 |
| Ink Brush 萬子, Loose Change 筒子, Bamboo Grove 索子 | +1 faan with any set of that suit | 110 |
| Family Shrine 神位 | The objective for Winds or Dragons counts each set twice | 60 |
| Heavy Hand 重手 | Objectives for sets, pungs or kongs count your pungs and kongs twice | 60 |
| River Crossing 過江 | Objectives for sets or chows count your chows twice | 60 |
| Lucky Abacus 算盤 | Each win counts as 10 more chips towards a chips objective | 60 |
| **Rare** · Lantern Festival 三元 | +3 faan for each set of Dragons, whichever dragon, and +2 for a pair | 70 |
| **Rare** · Stone Garden 碰碰 | +2 faan with two or more pungs or kongs | 100 |
| **Rare** · Missing Ink 缺門 | +2 faan when your four sets leave out one suit or more | 110 |
| **Rare** · Hundred Flowers 百花 | +1 faan for every two flowers or seasons | 110 |
| **Rare** · Twin Dragons 雙龍 | +2 faan with two chows exactly alike | 100 |
| **Rare** · Empty Chairs 空櫈 | +2 faan for each opponent knocked out of the hand | 100 |
| **Rare** · Good Name 名聲 | Objectives count each win twice, and as one drawn and one as East | 100 |
| **Legendary** · Dragon’s Pearl 龍珠 | +1 faan on every win | 150 |
| **Legendary** · Moon from the Sea 撈月 | +2 faan when you draw the winning tile | 150 |
| **Legendary** · Dragon Throne 龍椅 | +2 faan while you are East | 150 |
| **Legendary** · Jade Mountain 玉山 | +1 faan for each pung or kong, whatever it is of | 150 |
| **Legendary** · Benefit of the Doubt 通融 | Clears one round an objective short, then is used up | 150 |

The first place in the shop is always a common upgrade of 80 chips or less. Each of the others is
rare 15% of the time and legendary 3%, and more often with the right
achievements.

The extra faan counts like any other: towards your minimum of 1, the most the round pays,
the payout and the objectives. The computer players never have any. They are in
[`src/game/upgrades.ts`](src/game/upgrades.ts).

Six of them add no faan and help with the objectives instead. An offer names the
objectives of the round just played that it would have helped with, which the next round
still asks, and an objective names whatever moved it. What they count is for the
objective alone: the chips on the table, the score sheet and the achievements are as they were.

What each upgrade is worth was measured over 124 rounds, each replayed with it and without
for the Normal computer, which neither saves dragons nor plays towards an objective:

| Upgrade | Chips a round | Per 100 chips of its price |
| --- | --- | --- |
| Ink Brush, Loose Change, Bamboo Grove | +18 to +21 | 17 to 19 |
| Missing Ink | +10 | 9 |
| Stone Garden, Weather Vane | +6 | 6, 13 |
| Fourth Wheel | +3 | 8 |
| Lantern Festival | +3 | 4 |
| Red Lantern, Jade Seal, Blank Page | +1 to +2 | 3 to 4 |

The three single dragons are still the least of them for this player: it seldom holds a pair.
The dear ones are good to about 6 chips and the cheap ones to 1 or 2.
Over rounds 5 to 8, whatever they asked for, those that help with the objectives cleared more
of them: Family Shrine 9 points, Good Name 6, Heavy Hand and River Crossing 3, and Lucky Abacus
1 or 2, with 14 in rounds 2 to 4. Those are good only to about 4 to 9 points, so their order is not
settled. Benefit of the Doubt cleared the round it was used on 31 points more often in
rounds 5 to 8, give or take 11.

While it is open, all twelve opponents chat around the parlor beside it, a line
every few seconds: general banter in small exchanges, drawn from the run's seed,
six of them new at each shop. Anyone the run has upgraded looks it, and a few
exchanges are about that. You are not in the conversation, and nobody tells you
what to buy. Both screens are at the same line, and **Table talk** turns it off.
The exchanges are in [`src/game/parlor.ts`](src/game/parlor.ts).

### Achievements

There are sixteen. Each can be earned once a run, and the first time ever it
unlocks something for good, from the next run on:

| Achievement | How | Unlocks |
| --- | --- | --- |
| 🎯 Off the Mark | Win a hand | +10 starting chips |
| ✋ Self-Made 自摸 | Win on a tile you drew yourself | +10 starting chips |
| 🥋 Pung Fu | Claim 3 pungs in one round | +10 starting chips |
| 🍜 Chow Hound | Claim 4 chows in one round | +10 starting chips |
| 🔔 Kong Gong | Make a kong | +10 starting chips |
| 🌸 Flower Garden | Hold 4 flowers or seasons at once | +10 starting chips |
| 🏆 Top of the Table | Finish a round with the most chips | +20 starting chips |
| 🍵 Regular | Clear 10 rounds, over all your runs | +20 starting chips |
| 🀄 Old Hand | Win 50 hands, over all your runs | +20 starting chips |
| 📜 Story’s End | Win a run | +50 starting chips |
| 🐟 Big Fish | Win a hand worth 5 faan or more | Better odds of rare upgrades |
| 🎩 Hat Trick | Win 3 hands in one round | Better odds of rare upgrades |
| 🐋 Whale | Win a hand worth 8 faan or more | Better odds of rare upgrades |
| 💎 Rare Find | Buy a rare or legendary upgrade | Better odds of rare upgrades |
| ⛰️ Halfway House | Clear 4 rounds in one run | +1 upgrade in every shop |
| 🧧 Good Customer | Own 4 upgrades in one run | 10% off in the shop |

They add up: with all sixteen a run starts with 170 chips, the shop puts out four
upgrades at 10% off, and the odds are 35% rare and 11% legendary, five points and
two for each step. The starting chips go into the purse, to spend before round 1, not onto the table:
every round is still scored from 100 each, which the objectives read.

What was earned is saved with each run and added up when a run starts, so runs
played before this existed count for what their figures show. If the record cannot
be read at that moment the run starts without the unlocks and says so. The list is
on the phone beside **Your progress**, and past the discards during a round.
They are in [`src/game/achievements.ts`](src/game/achievements.ts).

### The opponents

Three opponents a round, one for each sign of the zodiac. Who sits down is up to
the run's story, and they change as it goes on:

| Form | When |
| --- | --- |
| As they are | Everyone, until something is done to them |
| First upgrade, **Furnace** | From round 2 |
| Second upgrade, **Neon** | From round 5 |
| Boss, the **Demon** | Round 8, the last |

The boss is always somebody the run never fitted with machinery. Carried on past
round 8, two in Neon and a Demon sit down each round, everybody once every four.

| <img src="public/opponents/furnace/tiger.webp" width="180" alt="Marshal Hu with riveted iron arms, a lens for an eye and smokestacks"><br>**Furnace** | <img src="public/opponents/neon/monkey.webp" width="180" alt="Trickster Hou with a glowing visor, circuit arms and cables"><br>**Neon** | <img src="public/opponents/demon/ox.webp" width="180" alt="Old Niu cracked with fire, flames behind"><br>**Demon** |
| :---: | :---: | :---: |

| <img src="public/opponents/underworld/rat.webp" width="180" alt="Abacus Shu, the Rat"><br>鼠 **Abacus Shu**<br>moneylender | <img src="public/opponents/underworld/ox.webp" width="180" alt="Old Niu, the Ox"><br>牛 **Old Niu**<br>smith of few words | <img src="public/opponents/underworld/tiger.webp" width="180" alt="Marshal Hu, the Tiger"><br>虎 **Marshal Hu**<br>boastful general | <img src="public/opponents/underworld/rabbit.webp" width="180" alt="Lady Tu, the Rabbit"><br>兔 **Lady Tu**<br>sweet and poisonous |
| :---: | :---: | :---: | :---: |
| <img src="public/opponents/underworld/dragon.webp" width="180" alt="Prince Long, the Dragon"><br>龍 **Prince Long**<br>bored royalty | <img src="public/opponents/underworld/snake.webp" width="180" alt="Madam Shé, the Snake"><br>蛇 **Madam Shé**<br>keeper of secrets | <img src="public/opponents/underworld/horse.webp" width="180" alt="Rider Ma, the Horse"><br>馬 **Rider Ma**<br>reckless gambler | <img src="public/opponents/underworld/goat.webp" width="180" alt="Poet Yang, the Goat"><br>羊 **Poet Yang**<br>dreamer |
| <img src="public/opponents/underworld/monkey.webp" width="180" alt="Trickster Hou, the Monkey"><br>猴 **Trickster Hou**<br>prankster | <img src="public/opponents/underworld/rooster.webp" width="180" alt="Maestro Ji, the Rooster"><br>雞 **Maestro Ji**<br>vain performer | <img src="public/opponents/underworld/dog.webp" width="180" alt="Captain Gou, the Dog"><br>狗 **Captain Gou**<br>earnest guard | <img src="public/opponents/underworld/pig.webp" width="180" alt="Uncle Zhu, the Pig"><br>豬 **Uncle Zhu**<br>generous cook |

As a round opens they talk among themselves on the tablet, until you throw a tile
or tap through. During a hand they remark on a claim, a kong or now
and then a discard, in a bubble by their rack and at the top of the phone; both
screens say the same thing. The hand's result and the round's end each carry a
last word. **Table talk** in either device's settings turns it off there.

They differ in what they say and how they look, not in how they play: all twelve,
upgraded or not, are the Normal computer, and only the [boss](#the-boss) has a rule of their own. That is which is what the pass rates below were measured against. What they
say about the play is in [`src/game/opponents.ts`](src/game/opponents.ts), and
when in [`src/game/banter.ts`](src/game/banter.ts).

The pictures come in four styles, under Settings › Look › Opponents: Underworld
(the default), Lacquer, Woodblock and Ink wash. Racks, scores and chat bubbles
use a pixel sprite instead, forty pixels square with a second frame to blink. All
of them are drawn by code in `scripts/portraits`, one drawing per character
printed five ways, and committed to `public/opponents`. The upgrades and the
boss look the same in every style.

| <img src="public/opponents/underworld/tiger.webp" width="180" alt="Marshal Hu in the Underworld style"><br>**Underworld** | <img src="public/opponents/lacquer/tiger.webp" width="180" alt="Marshal Hu in the Lacquer style"><br>**Lacquer** | <img src="public/opponents/woodblock/tiger.webp" width="180" alt="Marshal Hu in the Woodblock style"><br>**Woodblock** | <img src="public/opponents/inkwash/tiger.webp" width="180" alt="Marshal Hu in the Ink wash style"><br>**Ink wash** |
| :---: | :---: | :---: | :---: |

After changing a drawing:

```bash
node scripts/portraits/render.mjs
```

### The stories

Each run tells one of four stories over its eight rounds, drawn from its seed. The
opponents do all the talking; you never have a line and are never asked for one.
A story turns twice on how you played, so each has four endings, sixteen in all.
(Spoilers: which way leads to which boss.)

| Story | After round 3 | After round 7 | Bosses: yes‑yes, yes‑no, no‑yes, no‑no |
| --- | --- | --- | --- |
| **The Smith’s Bargain** | Did you win three hands or more? | Did you never throw a winning tile? | Old Niu, Uncle Zhu, Uncle Zhu, Old Niu |
| **The Vermilion Stage** | Did you play your way to 120 chips or more? | Did you win on a tile you drew yourself? | Poet Yang, Madam Shé, Poet Yang, Madam Shé |
| **The Empty Throne** | Did you win three hands or more? | Did you win two hands or more as East? | Captain Gou, Prince Long, Captain Gou, Prince Long |
| **The Borrowed Moon** | Did you play your way to 120 chips or more? | Did you never throw a winning tile? | Lady Tu, Maestro Ji, Abacus Shu, Lady Tu |

Clear round 8 and the boss has the last word. The scenes are in
[`src/game/story.ts`](src/game/story.ts).

### The boss

The boss of round 8 bends one rule of the table, one to each story. The shop before the
round says which, and it stays on both screens while the round is played. The rules are in
[`src/game/bosses.ts`](src/game/bosses.ts):

| Story | Rule |
| --- | --- |
| The Smith’s Bargain | **Cold Iron 寒鐵**: turning the boss’s win away takes 2 gems |
| The Vermilion Stage | **Encore 返場**: every win of the boss’s pays half as much again |
| The Empty Throne | **Seated for Good 王座**: the boss is never knocked out when the wall runs out |
| The Borrowed Moon | **New Moon 月蝕**: the wall is 12 tiles shorter |

### Harder runs

Winning a run opens a harder way to play, chosen before round 1. Each keeps what the one
before it asked and adds something:

| Tier | Adds |
| --- | --- |
| Teahouse 茶樓 | The run as it is |
| Back Alley 後巷 | The run opens with one more objective, and each round brings 1 gem, not 2 |
| Gambling Den 賭坊 | From round 3, every other round raises one more objective, and the shops between rounds charge 25% more |
| Dragon Gate 龍門 | From round 7, opponents may win with 1 faan |

### The daily run

**Daily run**, beside **Start the run**, is one run a day that is the same for everybody:
the same deals, perks and shop, without what achievements unlock and never at a harder
tier. Play it as often as you like; the day’s best is kept with your progress. A day runs
from midnight to midnight in New York. The day's seed is worked out on the server from a
secret (`src/server/daily.ts`) and never sent to a browser.

### Objectives

Round 1 opens on three. Each later round starts from the last one's and either
raises two, or adds a new one and raises another, a coin toss drawn from the
run's own seed. There are never two of a kind. The steps are in
[`src/game/objectives.ts`](src/game/objectives.ts), each with the first round that
may ask it:

| Objective | Steps (from round) |
| --- | --- |
| Win hands | 1 (R1), 2 (R7), 3 (R10) |
| Win a hand of this many faan | 2 (R3), 3 (R5), 4 (R7) |
| Win on tiles you drew | 1 (R8), 2 (R11) |
| Win while you are East | 1 (R8), 2 (R11) |
| Reach this many chips after any hand | 104 (R1), 108 (R2), 112 (R3), 120 (R4), 130 (R5), 140 (R6), 150 (R7), 160 (R8) |
| Make sets from discards or kongs | 2, 3 (R1), 4 (R3), 5 (R5), 6 (R7), 7 (R9) |
| Claim chows | 1 (R3), 2 (R4), 3 (R6), 4 (R9) |
| Claim pungs, or make kongs | 1 (R4), 2 (R5), 3 (R8) |
| Make pungs or kongs of Winds or Dragons | 1 (R1), 2 (R6), 3 (R11) |
| Finish hands without throwing the winning tile | 1 (R1), 2 (R2), 3 (R4) |

A run has at most one of the two that lean hardest on luck, winning on your own
draw and winning as East, until its story is over.

Measured in December 2026 with the Normal computer in the player's chair, which
plays its hand and ignores the objectives. It chose the first perk offered, spent a
gem on every win it could, and bought the dearest upgrades it could afford. Every
round was simulated whether or not the one before was cleared: 245 runs with the shop,
122 with every achievement as well, and 104 without the shop:

| Round | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Objectives, on average | 3.0 | 3.7 | 4.3 | 4.9 | 5.4 | 5.9 | 6.4 | 6.9 |
| Cleared, buying nothing | 73% | 67% | 63% | 55% | 40% | 24% | 24% | 16% |
| Cleared, with the shop | 76% | 73% | 68% | 67% | 59% | 46% | 38% | 41% |
| Cleared, with every achievement too | 73% | 71% | 70% | 72% | 64% | 39% | 45% | 39% |
| Met early, with the shop | 69% | 67% | 62% | 51% | 47% | 35% | 28% | 29% |

Each figure is good to about 6 points with the shop, 9 with every achievement and 10
without the shop. Multiplied out, that is about a 0.07% chance of winning an eight-round
run without the shop, 1.1% with it and 1.2% with every achievement, much as it was with
the whole wall. A person who plays towards the objectives should do better; how
much better has not been measured.

Synergies, rerolls and the boss's rule came later and were measured against the version
before them with the same player, who here only spends a gem on a win that would cost
8 chips or more, and who buys what completes a synergy first and rerolls with chips to spare:

| Round | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Before, 302 runs | 64% | 63% | 64% | 56% | 49% | 41% | 37% | 31% |
| With synergies, rerolls and the boss, 334 runs | 64% | 64% | 64% | 57% | 55% | 45% | 37% | 31% |

Good to about 5 points in the first row and 6 in the second. All four tiers were measured
again with the suit upgrades at 110 chips and the six that help with objectives, by the same player:

| Round | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | All |
| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Teahouse, the shop before, 335 runs | 65% | 61% | 57% | 63% | 58% | 43% | 33% | 28% | 50.9% |
| Teahouse, 301 runs | 65% | 63% | 60% | 64% | 61% | 49% | 45% | 45% | 56.6% |
| Back Alley, 289 runs | 56% | 57% | 55% | 54% | 56% | 45% | 37% | 36% | 49.5% |
| Gambling Den, 280 runs | 56% | 56% | 52% | 50% | 43% | 40% | 30% | 30% | 44.8% |
| Dragon Gate, 296 runs | 56% | 55% | 52% | 51% | 45% | 40% | 25% | 18% | 42.9% |
| Dragon Gate, the shop before, 336 runs | 56% | 55% | 51% | 52% | 45% | 34% | 21% | 12% | 40.8% |

On the same deals the new shop clears 9.7 points more of rounds 5 to 8 in the Teahouse (give or
take 2.3) and 3.4 more in Dragon Gate (2.1), where there are fewer chips to buy with. Buying what helps with the
objectives ahead of everything else came out the same as buying the dearest: 0.4 points less in the Teahouse (1.5),
0.9 more in Dragon Gate (1.4).

Over all eight rounds each tier is still harder than the one before it on the same deals: Back Alley
by 7.2 points (give or take 2.7), Gambling Den by 4.4 more (1.2) and Dragon Gate by 2.1 more (1.1).
What the tiers are made of was measured with the shop as it was. Fewer gems without the extra objective cost 2.5 points (2.2), and prices up 60% on top of that
1.2 (1.3): this player leaves gems unspent and has chips to spare late in a run. Raising one more
objective in every round, not every other, took Gambling Den to 15% in round 8 and Dragon Gate to 9%. Allowing the opponents 1 faan all run long, before the tiers asked for more
objectives, took round 8 to 15%, which is why it starts at round 7. Without a boss's rule round 8 was cleared 35% of the time against 31% with one, and by
story with one: The Smith’s Bargain 31%, The Vermilion Stage 34%, The Empty Throne 26%, The Borrowed Moon
32%, each good to about 10 points.

Somebody is knocked out about once a round, 0.9 to 1.3 on average, in about one hand in
six. Half to six in ten rounds see at least one. With the whole wall it was one hand in 170.

Of the rounds that were cleared, a story's first turn went the first way in 38–48%
without the shop and 35–56% with it, and its second in 49–71% with it. Too few cleared round 7
without the shop, 25, to say more than that both ways are seen.

### Run history

**Run history**, on the start page and beside **Your progress** on the phone, lists every run
this device's player has on record, newest first, twenty at a time: the tier or the day of a
daily run, how it ended and in which round, the objectives it was lost for, the perk, upgrades
and synergies it was built from, and its hands, best hand and final chips. A daily run says how
it did among that day's tries. **Won**, **Daily** and **Harder** narrow it down.

The history belongs to the device that plays the hand, as the rest of the progress does. Runs
from before this page show what they had bought by the end, where that was kept, and not what
they were lost for. A run left alone for three days, after which its table is gone, reads
"Unfinished".

### The codex

**Codex** is on the start page, in the tablet's controls, and on the phone before
a run and in its settings during one. It has four pages: how a run goes and what a
round may ask, the rules with every pattern's faan, every upgrade at the price and
odds this player gets, and the twelve characters. It gives away nothing of a story.
An upgrade is written up once the player has bought it, and a character once they have sat
down at a table with them, in any run; until then there is a price or an outline. Each run's
saved summary lists both, so runs saved before that was kept count for nothing here. A tablet
does not know who is playing until the run starts.
Prices, targets and rules are read from the code that uses them; the words are in
[`src/game/codex.ts`](src/game/codex.ts).

## What is implemented

**Tiles and the deal**

- The full 144-tile set: Characters (萬), Dots (筒) and Bamboo (索) 1–9 in four
  copies, four Winds and three Dragons in four copies, and eight bonus tiles
  (four Flowers, four Seasons).
- 13 tiles per player, 14 to the dealer. Bonus tiles are revealed on sight and
  replaced from the back of the wall, recursively.

**Play**

- Turn order East → South → West → North.
- Chow (上), Pung (碰), exposed Kong (明槓), concealed Kong (暗槓) and added
  Kong (加槓), each with the correct replacement draw.
- Claim priority Win > Kong > Pung > Chow; a chow is only offered to the player
  to the discarder's right. When two or three players can win on the same
  discard, the seat nearest the discarder takes it (截糊).
- Robbing the kong (搶槓) — an added kong is exposed to a claim before it
  completes.
- Washed-out wall (流局).

**Scoring**

- Four sets and a pair, plus Thirteen Orphans (十三么) and Nine Gates (九蓮寶燈).
- Heavenly Hand (天糊: the dealer wins on the tiles dealt) and Earthly Hand
  (地糊: a win on the dealer's first discard, or a self-draw on your first draw,
  before anyone has claimed) score the limit.
- Every valid reading of a hand is enumerated and the highest-scoring one is
  used, so 111 222 333 is read as triplets or sequences — whichever pays more.
- Faan patterns with correct exclusions (Big Three Dragons suppresses the
  individual dragon triplets, Full Flush suppresses Half Flush, and so on).
- Classic Hong Kong payout table, paid up to 3, 5 or 7 faan as the run goes on, doubling
  1 · 2 · 4 · 8 · 16 · 24 · 32 · 48 · 64 · 96 · 128.
- The faan minimum is **1** for you, not the Hong Kong standard of 3, and **2** for the
  computer players.
- Self-draw: all three opponents pay. Win on a discard: the discarder pays the
  hand's value and the other two pay half of it each, rounded up.
- Liability (包): whoever discards the tile that gives a player their third
  dragon set, or their fourth set of any kind (十二張落地), pays that player's
  whole self-drawn win alone.

Every run is played by the same rules, so runs can be compared. The engine keeps
the other house rules it can play (two winners on a discard, Seven Pairs, a
sacred discard, a dead wall, other faan minimums) in `RuleConfig`; nothing in the
app turns them on.

The exact ruleset is listed in the app, in the tablet's and the phone's settings,
and lives in [`src/game/rules.ts`](src/game/rules.ts). Hong Kong scoring is a
house-rules affair, so every number is in one file and is easy to change.

## The computer opponents

The three other seats play at Normal. Easy and Hard are still in the engine, and
a random player is kept as the measured baseline.

**Normal.** Counts *shanten* — how many tile changes a hand is from
completion — and discards whatever leaves the hand closest to ready, breaking
ties on how many useful tiles are still unseen, then on letting go of terminals
and honors first. It plays for the faan minimum: each candidate discard or claim
is judged against routes to a hand worth enough to win (a flush, all triplets,
staying concealed, honor sets already held — see
[`src/game/plan.ts`](src/game/plan.ts)), so it keeps a hand concealed or chases
a flush rather than finishing a hand it could not declare. It always declares a
win it is entitled to.

**Easy.** Normal's hand, but one discard in five is a tile it should have
kept, and it claims any set that brings the hand closer without asking whether
the hand will still be worth declaring. It never misses a win.

**Hard.** Normal's hand, played for what it is worth as well as for speed:
every route still open is weighed by what it would pay, discounted for each
step still to take (more steeply as the wall empties), and the richest is
played for. Reading the discards for danger — throwing the safest tile once
another hand looks ready, folding a poor hand — was built and measured, and
left out: it cut this seat's deal-ins from 20% to 17%, but slowed it down
enough that the people at the table won *more* (33% of hands against three
such seats), not less.

How a person fares against each level, measured with one Normal seat standing
in for the person against three computer seats, over 1,000 hands per row at the
default 1-faan minimum (October 2026):

| Computer seats | Person wins | Person's points a hand | Washed out (four computers) |
| --- | --- | --- | --- |
| Easy | 42.4% | +2.92 | 2.5% |
| Normal | 27.0% | +0.01 | 0.0% |
| Hard | 26.2% | −0.13 | 0.0% |

Easy is a clear step down. Hard is only a small step up — at the 3-faan Hong
Kong standard too (21.4% against 22.1%, −0.15 points a hand against +0.45, over
800 hands) — because at this table's rules the quickest hand is usually the
richest one as well. A clearly stronger Hard needs a deeper search, which this
does not have yet.

Normal against the random baseline, over 300 simulated all-AI hands per row
(October 2026):

| Opponents | Table minimum | Hands won | Washed out | Avg. faan |
| --- | --- | --- | --- | --- |
| Random | 0 faan | 3.0% | 97.0% | 2.33 |
| Random | 3 faan | 1.0% | 99.0% | 4.33 |
| Random | 5 faan | 0.3% | 99.7% | 6.00 |
| **Normal** | **0 faan** | **100%** | **0%** | 1.58 |
| **Normal** | **3 faan** | **82.7%** | **17.3%** | 3.40 |
| **Normal** | **5 faan** | **22.0%** | **78.0%** | 5.59 |

At a 3-faan minimum about one hand in six washes out. At 5 faan most do: the
route planner does not yet aim high enough.

The shanten calculator decomposes each suit independently and caches per suit,
since a candidate discard changes only one of the four groups. That took a
greedy turn from 13.2 ms to 2.2 ms.

Adding another strategy is a single file: implement `AiStrategy` in
[`src/game/ai.ts`](src/game/ai.ts) and register it in `STRATEGIES`.

```ts
export interface AiStrategy {
  name: string;
  chooseTurnAction(state: GameState, seat: Seat, rng: Rng): AiTurnDecision;
  chooseClaim(state: GameState, seat: Seat, options: ClaimOption[], rng: Rng): ClaimOption | null;
}
```

## The two screens

**The table** (a tablet in the middle) carries everything shared: the ponds, each
in front of its seat, the open sets and flowers, the chips, whose turn it is, and
the round's objectives with where each stands. On a widescreen tablet these sit
in a panel beside a square felt; on one closer to square the felt runs edge to
edge with the controls in its corners. It never receives anyone's concealed
tiles. **Pause** stops the hand where it stands; **Give up run** ends it.

**The phone** shows your hand, held sideways, and the decisions that are yours,
with the round's objectives above the hand while there is nothing to decide. The
flag in its header counts how many are met and opens the full list.

There is no upright layout: a device held upright turns its page on its side.

- **The table keeps the screen awake.** The lock is re-taken whenever the page
  becomes visible again, and the table says so when the browser cannot hold one.
- **Discarding takes two taps on touch.** The first arms the tile and offers
  *Discard* / *Keep*; the second throws it.
- **Both pick up where they were.** Reloading, or coming back through the start
  page, returns each device to its table or its hand.
- **Installable**, from the start page, as the phone sits down, or in either
  device's settings, except on an iPhone used as the hand: an installed app there
  keeps its storage apart from Safari's and cannot open a scanned code.

### One screen

**Play on this screen alone** is on the start page of every device. The table and
your hand share the screen, and a foldable such as a OnePlus Open changes between
two layouts when it is folded or opened, with nothing lost: a tile picked up on
one is still picked up on the other.

- **Opened out** (560 px or more on the short side, so a tablet too) it is a
  round table with everybody the right way up: the three opponents in their
  places, each with their discards, and the last tile thrown in the middle.
- **Folded** (and on an ordinary phone) it is a strip: a card for each opponent
  with their discards, in the order they play. Your own discards are behind the
  discards button. Held upright, it is turned on its side like every other page.
- Under the table, in both, are the objectives, the coach's line and your hand
  with your sets beside it. Discards are drawn as large as their space allows:
  50 px wide at most opened out and 38 folded.
- **The coach's line** names the throw that leaves you ready, what you would then
  be waiting on, how many are left, and the faan and chips a win would pay. Its
  button picks the tile up; throwing it is a second press. It reads your own
  tiles and the open table only, never hurries you, and goes with the helper
  setting. A claim, or an opponent's win to turn away, takes its place.
- The hand is dealt face up, since nobody else is at the screen. **Hide hand**, in
  the menu, turns it down.
- One menu, **⋯**, has the pause, the run so far, everyone's discards sorted, the
  codex, full screen and all the settings, the table's included.
- **Between rounds the shop has the screen to itself.** Opened out, every upgrade is
  tried on a hand you have won in the run, the newest unless you pick another: what
  it is worth with what you own, what it would be worth with the upgrade as well,
  and which upgrades and synergies make the difference. It is scored by the rules of
  the round to come, so with its limit. An upgrade that helps with objectives adds
  no faan, and names the objectives instead. Folded, the parlor talks beside a list
  of what is for sale. **Round summary** has the objectives, the scores and the
  chart, and a way back. Once the last round is won, the summary comes first.
- Its run is kept apart from the one a device has as a table or as a hand, so
  the same phone can still sit down at a tablet.

## How it is kept

- **A run lives in a temporary database of its own.** Setting up a table asks
  `POST https://upstash.com/start-redis` for a fresh Upstash Redis database, as
  [tablet-parks](https://github.com/ClemL/tablet-parks) does. It needs no account
  and no key, and an unclaimed database is deleted after three days; the table's
  own key expires a day after the last move. If that service cannot be reached the
  table is kept in the regular database instead, and the tablet says which.
- **Your progress lives in the regular database** (`UPSTASH_REDIS_REST_URL`):
  every run you started, the rounds cleared, objectives met, hands and best hand.
  It is written when a round ends, once, under a random id your phone makes up the
  first time it sits down. There are no accounts: clearing the browser's storage,
  or another phone, starts a new record.
- **Devices hold sealed handles.** The database's address and token, the player's
  id and the seat are encrypted (AES-GCM) with `TABLE_SECRET`, so a browser never
  sees them. The QR code's ticket rides in the address's fragment, which is never
  sent to a server, and is dropped from the address once read.
- **Redaction happens on the server.** The phone's view carries your tiles and
  opaque stand-ins for everyone else's; the table's carries no concealed tiles;
  the wall and the seed are never sent. Tests assert on the wire format.
- **Version polling, no sockets.** Each device asks about once a second while a
  hand is live, every 2.5 seconds while nothing moves on its own, and every 20
  once it has been left alone for ten minutes. An unchanged table answers with a
  bare marker. Whichever poll comes after a computer's move is due plays it.
- **Writes compare and set on the version**, so two devices acting at once cannot
  overwrite each other.
- **Taking a discard back.** Unless the phone turned the assist off, the server
  holds the table as it was for five seconds after a throw.
- **Rate limits**, per address: 12 new tables and 40 seat claims per ten minutes.

### Configuration

```bash
UPSTASH_REDIS_REST_URL=...    # the regular database: progress, and the fallback for tables
UPSTASH_REDIS_REST_TOKEN=...
TABLE_SECRET=...              # any long random string; without it a redeploy ends every run in progress
```

`KV_REST_API_URL` and `KV_REST_API_TOKEN`, as Vercel's Upstash integration names
them, work too. The rest are for tests and local runs; see
[`.env.example`](.env.example). Without the regular database a run still plays,
and the progress of finished rounds is not kept.

## Running it

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # engine, room, server and component tests, plus the fuzz run
npm run typecheck  # tsc --noEmit
npm run build      # production build
npm run test:e2e   # Playwright smoke tests against that build
```

`npm run dev` provisions a real temporary database for every table; run
`MAHJONG_STORE=memory npm run dev` to stay offline. For a phone on the same
Wi-Fi, open the tablet's page by the computer's LAN address rather than
`localhost`, or the QR code points nowhere the phone can reach.

The unit and browser tests need `redis-server` on the PATH: they run the storage
against a real one, behind a stand-in for Upstash (`scripts/mock-upstash.mjs`).

CI (`.github/workflows/ci.yml`) runs all four, in one job, on every pull request; doc-only changes skip it.

## Deploying to Vercel

The project is a stock Next.js app — Vercel detects it with no configuration.
Set the two Upstash variables and `TABLE_SECRET` above for production.

**From the dashboard:** import the Git repository at
[vercel.com/new](https://vercel.com/new). Framework preset *Next.js*, build
command `npm run build`, output directory `.next`. All defaults.

**From the CLI:**

```bash
npm i -g vercel
vercel          # preview deployment
vercel --prod   # production
```

`/` is prerendered as static content (`○ (Static)`) and served from the CDN
edge, as are `/table` and `/play`; `/api/*` runs on demand.

### Appearance

A **Table & tiles** panel in the sidebar carries three independent settings,
remembered in `localStorage` between visits:

- **Table** — Jade, Slate, Mahogany, Midnight, or Parchment (a light table).
- **Tile faces** — Hong Kong (the default: painted dots and bamboo as on a
  Hong Kong set), Pips, Indexed, Numerals or Western.
- **Suit colors** — Vivid (furthest apart), Classic (traditional ink, blue and
  green), or Monochrome (one ink; the pips carry the suit).

Each setting is a `data-` attribute on the document element consumed entirely by
CSS, so switching costs no React re-render, and a small inline script restores
the choice before first paint rather than flashing the default theme. Both tile
faces are always in the DOM with one hidden, which is why the switch is instant.

The phone takes on the tablet's look once per run: the table, the faces, the
body, the backs and the suit colors all start out matching. Anything changed on
the phone after that stays. The **Every tile** sheet shows the back the tiles share as well
as each face.

Light and dark tables get chart palettes **selected for their own surface**
rather than one flipped from the other, each validated against the surface it
actually sits on.

### Changelog

A footer strip carries the build version and the most recent changelog entry;
clicking it opens the full changelog, newest first. Entries live in
[`public/updates.txt`](public/updates.txt), one per line, oldest first — add a
line there whenever you ship a user-visible change.

## Project layout

```
src/game/          Rules engine — no React, no DOM
  tiles.ts         Tile codes, the 144-tile set, display glyphs
  melds.ts         Meld shapes and chow partners
  winning.ts       Hand decomposition, special hands, waits
  scoring.ts       Faan patterns, exclusions, payout
  rules.ts         House ruleset — every tunable number
  engine.ts        The state machine: deal, draw, discard, claims, settlement
  shanten.ts       Distance-to-ready, hand acceptance, visible-tile counting
  plan.ts          Routes to a hand worth the faan minimum, for the opponents
  ai.ts            AiStrategy interface + the random, easy, normal and hard opponents
  controller.ts    Steps the table one beat at a time
  sets.ts, waits.ts, helper.ts   Hints: finished sets, waits, sets started
  patternTiles.ts  The tiles behind each faan pattern, for the result
  summary.ts       A finished round's standings and facts
  replay.ts        A finished hand rebuilt move by move from its log
  objectives.ts    What a round asks for, by round, and where each stands
  run.ts           A run: its rounds, how one is judged, its purse, what is kept of it
  opponents.ts     The twelve opponents, what each says, and who sits down when
  banter.ts        What is said about a change at the table, from two views of it
  upgrades.ts      What the shop sells: each upgrade's price and when it pays
  room.ts          The table: the player's seat, draining, redaction
  sound.ts         Web Audio cues, synthesised at runtime
  rng.ts           Seeded PRNG (mulberry32) for reproducible games
src/server/        start-redis provisioning, the table's store, sealing, progress, the run service
src/app/api/       runs (set up, join, state, action, control) and progress
src/hooks/         React bindings for a table and each device's own settings
scripts/           mock-upstash.mjs: Upstash's stand-in for the tests
src/film/          The explainer film — hand-drawn canvas animation
src/components/    Tiles, pip artwork, the felt, the phone controller, settings, results
src/app/           Next.js App Router entry and styles
e2e/               Playwright smoke tests against the production build
public/updates.txt Changelog, oldest first
```

The engine is a pure state machine: every mutator takes a `GameState` and
returns a new one. That is what lets the test suite fuzz 150 complete hands
without a browser, asserting on every one that all 144 tiles are still
accounted for, that hand sizes match the melds exposed, that every chow is a
real run and every pung is three of a kind, and that the scores stay zero-sum.

## Playing

- On your phone, **tap a tile to arm it and tap again to throw it**, or flick it
  up off the hand. Drag a tile sideways to put it where you want it.
- When you can use a discard, Chow / Pung / Kong / Win buttons appear with the
  meld they would make; **Pass** declines. The table waits for as long as you
  take: nothing times out.
- Whenever you can win, off a discard or self-drawn, the faan it would score
  sits beside **Win**; tap it to see the patterns behind it before you take it.
- **Take back** appears for five seconds after you throw a tile, to the right of
  your flowers, and the table waits those seconds out. Turn it off among your
  assists for a quicker table; it is always on for a player named Louis, unless
  the table has turned it off.
- A set you make — a claimed chow, pung or kong, or a kong from your hand —
  forms in the middle of the phone and then shrinks into place among your open
  sets. With reduced motion it is only marked where it lands.
- **Win** is three times the width of the other buttons, so a hurried tap
  cannot land on its neighbour.
- **Hide hand** turns your tiles face down for when the phone is put down; every
  hand arrives face down until you turn it up.
- **Set hints** (the line under tiles that already make a set), the **helper**
  and **take back** are the assists. All three are on until the phone turns them
  off.
- **Stretch to the edges**, under the phone's settings, runs the hand out to
  the edges of the screen and scales its tiles up to fill it; the fewer tiles
  in hand, the larger they get.
- **Everyone's discards** come to the phone too. On a phone, swipe right across
  the middle of the screen (or tap the tiles button in the header) and they
  slide in over it, one row a person starting with you and going round in the
  order of play; swipe left, tap ×, or press Escape to put them away. They put
  themselves away when a discard is offered to you, a win or a kong, since they
  would cover those buttons. On a foldable opened out or a tablet used as the
  controller, **Discards beside your hand** in its settings keeps them in the
  middle right for good. Either way they are shown **as thrown**, with a space
  marked with the taker's wind where a tile was claimed, or **by suit**, sorted
  by suit and number to count what has gone; the newest discard is ringed.
- The dealer keeps the deal after winning (連莊); a loss or a washout passes it
  on.
- **Achievements** pop up as they are earned, once each a run, unless the tablet
  turns that off under **Pace & play**. Switched off, they still count and still
  unlock things. All sixteen are [listed above](#achievements).
- **Sound** is each device's own. The tablet also calls claims and wins aloud —
  碰, 上, 槓, 食糊, 自摸 — in Cantonese where the device has a voice for it and in
  English where not; **Spoken calls**, under **This tablet**, turns that off, and
  it is silent whenever the tablet's sound is.

### Table and tiles

A tile is a bone face set into a rounded body: the shell carries the edge and
the drop shadow, an inset ring is the bevel catching the light from above, and
a radial sheen sits over the top-left. Glyphs are given a light lip below the
stroke and shade above, so they read as carved rather than printed. Tile backs
get the same treatment with a moulded recessed panel.

Dots (筒) and Bamboo (索) are drawn as **original SVG artwork**, sized on a
0–100 square and stroked in `currentColor` so they stay crisp from the 22px
pond to the zoomed hand and recolor with the chosen palette:

- **Dots** are concentric rings around a solid centre, the way the pips are
  carved. The one of Dots takes an extra ring.
- **Bamboo** canes are stalks broken by node gaps, narrow enough that each
  segment stays taller than it is wide — split any further and they read as a
  stack of beads.
- **One Bamboo is a bird**, as on every traditional set, drawn as a perched
  sparrow with a fanned tail. A faithful peacock would be mud at 22px.

Nothing is filled with the tile's face color: rings are strokes and canes are
separate segments, so the suit's faint wash shows through the gaps rather than
being covered by a near-match.

Characters (萬) and honors keep their glyph faces, which is already how those
tiles look. Traditional sets color individual pips (a red five, a green one
bamboo); we draw every pip in its suit color instead, since the suits have to
stay apart at a glance and a red pip would read as a Red Dragon.

Suits are set far apart in both hue and lightness — blue Characters,
burnt-orange Dots, green Bamboo, purple bonus tiles — with a matching wash
across the tile face, which also keeps them separable for red-green color
vision deficiency.

Discards stack **six to a row** in front of each seat, the way a pond is laid
out at a real table, rather than in one long wrapping line. A tile claimed by
another player leaves its space behind, outlined with the wind of whoever took
it, so a pond still reads in the order it was thrown.

Tiles are animated so the table is readable at a glance: a discard flies in
from the direction of the player who threw it, a tile retrieved from the pond
pops into the meld that claimed it, and the tile you just drew slides into your
hand. All motion respects `prefers-reduced-motion`.

### Sound

Tile clacks and the claim, kong, win and washout cues are **synthesised at
runtime with the Web Audio API** — a filtered noise burst for the clack, short
triangle blips for the pitched cues. Nothing is loaded as an audio file, so the
deployment stays a single static bundle with no media to fetch. Cues are derived
by diffing consecutive game states, which keeps the engine free of presentation
concerns. Audio is created lazily on your first action, since browsers refuse to
start it before a gesture, and every call is wrapped so a failed cue can never
interrupt play. Toggle it with **Sound**, and set how loud it is with two sliders
under it, **Tile volume** and **Effects volume**, on each device for itself: tiles are
draws, discards, claims and the end of a hand, and effects are everything in the table
below. At 50% both are as they were written, and a slider plays a sample as it comes to
rest. Spoken calls keep the device's own volume.

What a gem, a perk or an upgrade does has a sound of its own:

| What happened | What it sounds like |
| --- | --- |
| A gem turns a win away | Glass rings, and a tile knocked back |
| A player is knocked out | A chair going over, and tiles after it |
| Trading Post, Second Draw, Long Reach | Two voices changing places · a whoosh out and back · an arm across the felt |
| Flower Thief, Host’s Bouquet | Three tiptoes and a snatch · a harp |
| Gems handed over | A handful poured out |
| Dragon’s Whisker, Paper Umbrella | A low rumble · rain dripping off |
| An objective, or all of them | Two bells · a trumpet call |
| An upgrade pays on a win | A coin, a note higher for each one, as its line lights up |
| Choosing a perk, buying an upgrade, a perk at work in the shop | A chord · a till · coins on the counter |

They wait for the sound of play itself, and for each other, so no two of them start together.

### Hand results and the end of a round

At the end of a hand the tablet lays its result over the felt: who won and what
it paid them, the winning hand in its sets with the tile it went out on ringed,
the faan ledger, and who paid. The ledger shows the tiles behind each pattern
when there are four or fewer of them — a dragon or wind set, a flower, the
self-drawn tile; a pattern about the whole hand, such as a flush, shows none,
since the hand is already above it. **Who pays** draws each seat's payment as a
bar either side of one line, paid to the left and received to the right, with
the signed amount and each seat's chips after it.

Each phone shows its own result in the space above the hand: what the hand cost
or paid you and why ("You threw the winning tile, so you pay the full share"),
the winner's hand and faan, and the table's chips. **Hide** puts it aside;
**Result** brings it back.

Every settled hand is recorded — winner, faan, value, its biggest pattern,
per-seat payments and the cumulative scores after it. When the round ends the
tablet says whether it was cleared, objective by objective, with the final chips
in order, four facts about the round (the biggest hand, self-draws, who threw the
most winning tiles, washouts) and everyone's chips after each hand, as a line
chart or, under **Hand by hand**, as a table. The phone shows the objectives and
your progress across runs. **Share scores**, on both, draws the round as a square
picture and hands it to the device's share sheet, or saves it where there is none.

**Replay hand**, on the tablet's hand result, plays the hand back move by move
from its log: the four ponds filling and the sets going down in order, each move
said in words, stepped through, scrubbed or played. On a short tablet the final
scores keep their heading, with its buttons, in view,
and only the body under it scrolls.

The chart's four series use categorical slots 1–4 of a reference palette,
validated against each theme's chart surface: on the dark themes, worst adjacent
CVD ΔE 8.4, normal-vision ΔE 19.8, all four above 3:1 contrast. On Parchment
three slots fall below 3:1 against the light surface, so the values are always
readable another way. A colour follows the seat, not the standings. Identity is
never carried by color alone — every line is named at its end, keyed in the
final chips, and repeated in the table.

## Known limitations

- There are no upgrades that outlast a run.
- Progress belongs to a browser, not a person: it cannot be moved to another phone.
- The objectives are balanced against a computer that ignores them, not against
  people. Expect the targets to move once real runs have been played.
