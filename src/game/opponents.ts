/**
 * Who sits across the table: twelve opponents, one for each sign of the
 * zodiac. Which three sit down in a round, and what has become of them by then,
 * is in `story.ts`; what each says about the play is here.
 *
 * They differ in what they say and how they look, not in how they play: the
 * objectives' pass rates were measured against three of the same computer. No
 * line may hurry the player, who is never on a clock, or let on anything the
 * table cannot see.
 */

/** In the order of the years. */
export const SIGNS = [
  "rat",
  "ox",
  "tiger",
  "rabbit",
  "dragon",
  "snake",
  "horse",
  "goat",
  "monkey",
  "rooster",
  "dog",
  "pig",
] as const;
export type Sign = (typeof SIGNS)[number];

/** What has been done to an opponent by the time you meet them. */
export const FORMS = ["furnace", "neon", "demon"] as const;
export type Form = (typeof FORMS)[number];

/** How each is announced. */
export const FORM_LABELS: Record<Form, string> = {
  furnace: "Upgrade 1 · Furnace",
  neon: "Upgrade 2 · Neon",
  demon: "Boss · Demon",
};

/** Somebody at the table: who, and what they have become. No form, as they were born. */
export interface Rival {
  sign: Sign;
  form?: Form;
}

/** What an opponent has something to say about. */
export const MOMENTS = [
  /** Sitting down at the start of a round. */
  "hello",
  /** They claimed a chow or a pung. */
  "claim",
  /** They made a kong. */
  "kong",
  /** They threw a tile, and felt like talking. */
  "discard",
  /** The player claimed something. */
  "playerClaim",
  /** They won, by their own draw or off another opponent. */
  "win",
  /** They won on the player's discard. */
  "winOffPlayer",
  /** The player won, not on their tile. */
  "playerWin",
  /** The player won on the tile they threw. */
  "playerWinOffMe",
  /** The player spent a gem to turn their win away. */
  "denied",
  /** The wall ran out and they were knocked out of the hand. */
  "out",
  "washout",
  /** The player cleared the round, or missed an objective. */
  "roundCleared",
  "roundLost",
] as const;
export type Moment = (typeof MOMENTS)[number];

export interface Opponent {
  name: string;
  /** The sign, as it is written. */
  chinese: string;
  title: string;
  lines: Record<Moment, readonly string[]>;
}

export const OPPONENTS: Record<Sign, Opponent> = {
  rat: {
    name: "Abacus Shu",
    chinese: "鼠",
    title: "The Rat, lender of last resort",
    lines: {
      hello: [
        "A hundred chips each. I have counted yours twice. Do sit down.",
        "I keep a ledger on everyone I play. Yours is a clean page. For now.",
      ],
      claim: ["I’ll take that. Waste not.", "Entered under assets.", "You weren’t using it."],
      kong: ["Four of a kind. That is what I call reserves.", "Compound interest, my friend."],
      discard: ["Depreciated. Off the books.", "This one costs me nothing. Probably."],
      playerClaim: ["Noted. In red ink.", "Spending already? Interesting."],
      win: ["And the books balance. In my favor.", "Pay at the counter, please."],
      winOffPlayer: ["How generous. I shall record it as a gift.", "Your tile, my profit. A classic arrangement."],
      playerWin: ["A cost of doing business.", "Well earned. I will want to see the receipt."],
      playerWinOffMe: ["That tile was an error in accounting.", "I paid for that? I paid for that."],
      denied: ["That was mine to the last chip. I will be itemizing this."],
      out: ["Removed from the books? On account of too much on show? Outrageous."],
      washout: ["Nobody pays. The worst of all outcomes."],
      roundCleared: ["You leave with more than I forecast. I dislike being wrong.", "Take your chips. I know what they are worth in the shop."],
      roundLost: ["Every account closes eventually. Yours just did."],
    },
  },
  ox: {
    name: "Old Niu",
    chinese: "牛",
    title: "The Ox, smith of the lower forge",
    lines: {
      hello: ["Hm. Sit. The table holds.", "I made these tiles. Mind the edges."],
      claim: ["Mine.", "Good. Solid.", "That fits."],
      kong: ["Four. Heavy. Good.", "Now that is a wall."],
      discard: ["No use for it.", "Too light."],
      playerClaim: ["Hm. Sturdy choice.", "Building something. I see."],
      win: ["Slow hammer. Good blade.", "Done. Next."],
      winOffPlayer: ["You handed me the last nail.", "Thank you. I mean it."],
      playerWin: ["Good work. I know good work.", "Hm. Well made."],
      playerWinOffMe: ["My tile. My fault. Fair.", "Hm. Walked into that."],
      denied: ["Hm. It was finished. Now it is not."],
      out: ["My tiles go back in the wall. They were good tiles."],
      washout: ["Cold forge. It happens."],
      roundCleared: ["You did not crack. Most crack.", "Go on, then. You have earned the road."],
      roundLost: ["It broke. So you make it again, thicker."],
    },
  },
  tiger: {
    name: "Marshal Hu",
    chinese: "虎",
    title: "The Tiger, undefeated by own account",
    lines: {
      hello: ["Forty campaigns, forty victories! This table is the forty-first!", "I shall announce my attacks in advance. It is only sporting!"],
      claim: ["CHARGE!", "The enemy’s supplies are ours!", "Seized! In the name of me!"],
      kong: ["The whole legion has arrived!", "Four abreast! Magnificent!"],
      discard: ["A scout! Pay it no mind.", "A tactical withdrawal. Of one tile."],
      playerClaim: ["Ha! It fights back! Good!", "A bold maneuver. I invented it."],
      win: ["VICTORY! Someone write this down!", "And so the citadel falls!"],
      winOffPlayer: ["You opened the gate yourself! I am moved!", "Struck down by your own arrow!"],
      playerWin: ["A fine blow! I felt it from here!", "I let you have that hill. It is a poor hill."],
      playerWinOffMe: ["Betrayed by my own vanguard!", "That was a feint! It was SUPPOSED to be a feint!"],
      denied: ["Victory, snatched from my very jaws! Outrageous! Do it again!"],
      out: ["I do not fall! I am merely regrouping, some distance from the table!"],
      washout: ["A truce? I have never seen one. How dull!"],
      roundCleared: ["Forty victories and ONE strategic lesson! I salute you!", "You may tell people we fought side by side."],
      roundLost: ["A glorious defeat! Yours, I mean. Come again!"],
    },
  },
  rabbit: {
    name: "Lady Tu",
    chinese: "兔",
    title: "The Rabbit, apothecary to the moon",
    lines: {
      hello: ["You look tired, dear. I have something for that. It is only slightly poisonous.", "How lovely, company. The last ones never write."],
      claim: ["Just a pinch of this.", "Oh, may I? I already have.", "The recipe calls for it."],
      kong: ["Four parts, stirred gently.", "A strong dose. Do sit back."],
      discard: ["That one had gone off.", "Too bitter for me, dear."],
      playerClaim: ["How nice for you. Truly.", "Such an appetite. It is charming."],
      win: ["There, now. That did not hurt a bit.", "Take two of these and lose in the morning."],
      winOffPlayer: ["You shouldn’t have. But you did, sweet thing.", "A gift? For me? I shall press it in a book."],
      playerWin: ["Well done, dear. I am hardly upset at all.", "Lovely. I will remember it. Always."],
      playerWinOffMe: ["Oh. I see. Do drink your tea, dear.", "My own tile. How… refreshing."],
      denied: ["What a pretty gem. What a shame about the timing."],
      out: ["Put out for having too much on display. I have been called worse."],
      washout: ["Nothing took. It must be the weather."],
      roundCleared: ["I did so want to keep you. Off you hop.", "You were a delight. I have thrown out the other cup."],
      roundLost: ["Hush now. It is over. That is the nice thing about it."],
    },
  },
  dragon: {
    name: "Prince Long",
    chinese: "龍",
    title: "The Dragon, ninth in line and bored of it",
    lines: {
      hello: ["You may look directly at me. Most ask first.", "I had a sea to rule this evening. Do be worth it."],
      claim: ["That was always mine.", "Tribute. Accepted.", "I permit it. To myself."],
      kong: ["Four. As is my due.", "Do you hear thunder? That is applause."],
      discard: ["Beneath me.", "I am told this is a tile."],
      playerClaim: ["You reach. How daring.", "I did not want it. Let the record show."],
      win: ["As foretold. By me. This morning.", "You may be seated. You are? Good."],
      winOffPlayer: ["You kneel so gracefully.", "An offering, laid at my feet. Correct."],
      playerWin: ["Hm! I nearly raised an eyebrow.", "Enjoy it. I shall have the sun sent round."],
      playerWinOffMe: ["I dropped that. Princes do not discard, we drop.", "We will not speak of this at court."],
      denied: ["You would bribe the heavens? How quaint. How effective."],
      out: ["Dismissed? I was leaving. The wall may have my tiles as a gift."],
      washout: ["The heavens decline to comment."],
      roundCleared: ["You have not bored me. It is my highest honor.", "Go. Tell them a dragon learned your name."],
      roundLost: ["Mortals. You do end so suddenly."],
    },
  },
  snake: {
    name: "Madam Shé",
    chinese: "蛇",
    title: "The Snake, keeper of everybody’s secrets",
    lines: {
      hello: ["I know three things about you, darling. I will tell you two.", "Come closer to the lamp. I like to see who I am ruining."],
      claim: ["Mmm. Swallowed whole.", "I have been waiting for that one.", "Such a careless little tile."],
      kong: ["Four coils, darling. Snug.", "Now it tightens."],
      discard: ["A skin I have outgrown.", "Take it. I dare you to wonder why."],
      playerClaim: ["Ah. So that is what you are hiding.", "You blinked, darling."],
      win: ["You felt nothing, did you? You never do.", "Sssplendid."],
      winOffPlayer: ["I only had to sit still. You came to me.", "I would have told you not to. Had you asked."],
      playerWin: ["Oh, you have teeth. I adore that.", "Clever. I will have to stop underestimating you. Tomorrow."],
      playerWinOffMe: ["Bitten. In my own garden.", "Careful, darling. I collect debts slowly."],
      denied: ["I had not said a word yet. You were listening very closely."],
      out: ["Showing one’s sets is so costly. I did wonder when somebody would notice."],
      washout: ["Everyone kept their secrets. How disappointing."],
      roundCleared: ["The third thing? That you would win. Goodnight, darling.", "Slither along. We will meet again when you are comfortable."],
      roundLost: ["Shh. I will tell them you were brave."],
    },
  },
  horse: {
    name: "Rider Ma",
    chinese: "馬",
    title: "The Horse, who bets the saddle",
    lines: {
      hello: ["I lost my hat at the last table and won a boat. No idea where to put it!", "All or nothing, friend. I have tried the middle. Terrible scenery."],
      claim: ["Yes! Deal me in!", "Double it! Can I double it?", "I had a feeling about that one!"],
      kong: ["Four legs! That’s a horse!", "Oh, now we’re galloping!"],
      discard: ["Let it ride!", "Ah, who needs a plan?"],
      playerClaim: ["Ha! You felt it too!", "That’s the spirit! Bet on it!"],
      win: ["I had NO idea that would work!", "Long odds! Best kind!"],
      winOffPlayer: ["You gave me the winner! I could kiss you!", "Friend! I owe you a boat!"],
      playerWin: ["WHAT a hand! I’d lose to that twice!", "Beautiful! Do it again!"],
      playerWinOffMe: ["Threw it right to you! Worth it for the look on my face!", "Easy come, easy gone!"],
      denied: ["I was over the line! Who moved the line?"],
      out: ["Out of the race with three sets down? Who builds a wall that short?"],
      washout: ["All that wind and nowhere to go. Again!"],
      roundCleared: ["Take my scarf. No, take it, I’ll win another.", "I bet against you, you know. Best money I ever lost."],
      roundLost: ["Thrown! Happens to every rider. Up you get."],
    },
  },
  goat: {
    name: "Poet Yang",
    chinese: "羊",
    title: "The Goat, author of one finished poem",
    lines: {
      hello: ["Is this the tea house? No matter. It is now.", "I was going to write about the rain. You will do instead."],
      claim: ["Oh. This one rhymes.", "It drifted to me. I did not ask.", "A fallen leaf, picked up."],
      kong: ["Four clouds. The same cloud, really.", "A stanza! A whole one!"],
      discard: ["Go gently, little tile.", "I liked it. That is why it must leave."],
      playerClaim: ["You have found a line I missed.", "How decisive. I must sit with that."],
      win: ["Did I? How strange. Like snow in the kitchen.", "The poem ended itself."],
      winOffPlayer: ["You finished my verse. I will put your name in small letters.", "What a kind thing to let go of."],
      playerWin: ["Oh, that was lovely. May I copy it down?", "The moon leans over to see your hand."],
      playerWinOffMe: ["It was always going to you. I only carried it.", "Good. It looked lonely with me."],
      denied: ["The last verse, struck out. I shall have to write another."],
      out: ["My unfinished hand, torn up and shuffled. It is the best thing I have done."],
      washout: ["An empty page. My favorite kind."],
      roundCleared: ["I have written you a couplet. It needs a second line.", "You go on, and the lamp stays lit a little longer."],
      roundLost: ["Even the tide goes out. It does not apologize."],
    },
  },
  monkey: {
    name: "Trickster Hou",
    chinese: "猴",
    title: "The Monkey, banned from eleven tables",
    lines: {
      hello: ["I did NOT hide a tile in your sleeve. Check. No? Other sleeve.", "They made me promise to behave. I had my toes crossed."],
      claim: ["Yoink!", "Finders keepers!", "Look, over there! Thanks."],
      kong: ["One, two, three… and one I found behind your ear!", "Four! I can count and everything!"],
      discard: ["Catch!", "This one’s cursed. Kidding! Am I?"],
      playerClaim: ["Hey, stealing is MY thing!", "Ooh, sticky fingers. I approve."],
      win: ["Ta-daaa! No refunds!", "And for my next trick, your chips!"],
      winOffPlayer: ["You fell for the banana! There wasn’t even a banana!", "Best. Assistant. Ever."],
      playerWin: ["Wait, how did you… teach me that one!", "Boo! Encore! Boo!"],
      playerWinOffMe: ["I slipped on my own peel!", "I meant to do that. It’s a very long joke."],
      denied: ["Hey! Making tiles vanish is MY trick!"],
      out: ["Hey, those were mine! Fine. I know where I put them last."],
      washout: ["Nobody wins? Who planned this? It wasn’t me!"],
      roundCleared: ["You out-tricked me! I’m telling everyone it was a tie.", "Fine, fine, here’s your watch back."],
      roundLost: ["Poof! And the player vanishes! …Come back, though."],
    },
  },
  rooster: {
    name: "Maestro Ji",
    chinese: "雞",
    title: "The Rooster, star of the vermilion stage",
    lines: {
      hello: ["You may applaud when I sit. There. Now.", "I trust you have rehearsed. I certainly have not needed to."],
      claim: ["My cue!", "And… scene.", "That tile was wasted on the chorus."],
      kong: ["Four! A curtain call!", "The orchestra swells! You can hear it, surely?"],
      discard: ["Cut from the final act.", "No. Wrong color entirely."],
      playerClaim: ["Upstaging me? In this light?", "A little stiff in the wrist, but passable."],
      win: ["Bravo! Oh, that was me. Bravo, me!", "Flowers may be sent to my dressing room."],
      winOffPlayer: ["You fed me the line perfectly. A born understudy.", "Every star needs a supporting player."],
      playerWin: ["Adequate. The ending ran a touch long.", "I have seen it done better. By me. But still."],
      playerWinOffMe: ["I was MISCAST!", "That was improvised. Badly. By my hand."],
      denied: ["In the middle of my final note? The nerve of it!"],
      out: ["Off the stage before my last verse? I shall hum it from here."],
      washout: ["No ending? The critics will be savage."],
      roundCleared: ["Fine. Take your bow. A SMALL bow.", "You have presence. I say that to no one. Tell no one."],
      roundLost: ["And the curtain falls. A tragedy. I wept, almost."],
    },
  },
  dog: {
    name: "Captain Gou",
    chinese: "狗",
    title: "The Dog, warden of the gate",
    lines: {
      hello: ["Rules are posted on the wall. I read them every morning. Welcome!", "I am meant to stop you. I hope we can be friends about it."],
      claim: ["On it!", "Secured. Thank you, whoever that was!", "That is in my jurisdiction."],
      kong: ["Full patrol, all four present!", "Formation! Look at them!"],
      discard: ["You are free to go, tile.", "Dismissed. With honors."],
      playerClaim: ["Properly declared. Very good!", "Good claim! I mean. Drat."],
      win: ["I did it! I did my duty!", "Gate held! Was that all right? Good game!"],
      winOffPlayer: ["Oh no, was that yours? I am sorry. I am also winning.", "I must accept it. It is the rule. Sorry!"],
      playerWin: ["Oh, well played! I should not cheer. Well played!", "That was all in order. I checked."],
      playerWinOffMe: ["I let one through! I will write the report myself.", "My mistake, my post, my chips. Fair is fair."],
      denied: ["I had it in writing. I suppose a gem outranks me."],
      out: ["Rules are rules. I will watch the wall from over here."],
      washout: ["Nothing to report. A quiet watch is a good watch."],
      roundCleared: ["You may pass! I am so proud. I mean, move along!", "Gate’s open. Look after yourself out there."],
      roundLost: ["This is the part of the job I like least. I will walk you back."],
    },
  },
  pig: {
    name: "Uncle Zhu",
    chinese: "豬",
    title: "The Pig, proprietor of the last kitchen",
    lines: {
      hello: ["You’re thin. Sit. We play, then we eat, then we play.", "First dumpling is free. The chips I take for the second."],
      claim: ["Don’t mind if I do!", "Ooh, that’ll go with the broth.", "Pass that down here!"],
      kong: ["Four helpings! That’s a proper plate!", "Now THAT is a full steamer!"],
      discard: ["Couldn’t eat another bite.", "Bit chewy, that one."],
      playerClaim: ["Good appetite! I like that.", "Take it, take it, there’s plenty!"],
      win: ["Dinner is served!", "Ahh. That hit the spot."],
      winOffPlayer: ["You brought dessert! You shouldn’t have!", "Delicious. My compliments to whoever threw it."],
      playerWin: ["Ha! Seconds for this one!", "Eat well while it’s hot, eh?"],
      playerWinOffMe: ["Fed you with my own chopsticks!", "Well, I never let a guest leave hungry."],
      denied: ["Oh, I was just about to dish up. Never mind, dear."],
      out: ["Too much on my plate, was it? I’ll put the kettle on."],
      washout: ["Pot’s empty! Put another one on."],
      roundCleared: ["I packed you something for the road. Don’t argue.", "Come by any time. The door sticks, just push."],
      roundLost: ["Come here. Eat something. It’ll look better after soup."],
    },
  },
};
