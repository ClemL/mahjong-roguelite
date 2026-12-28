/**
 * What goes on between the opponents over a run: a few storylines, one to a
 * run, eight rounds long, told in what they say to each other as they sit down.
 *
 * The player never says a word and is never asked for one. Twice a story looks
 * at how they played and goes one way or the other, so where it has got to is
 * worked out from the run's seed and the rounds already on record, and nothing
 * more has to be kept.
 *
 * The cast comes back changed: nobody loses an upgrade once fitted, no three
 * sit down together twice, and the last round's boss is somebody who was never
 * fitted with one. The tests hold every path to that.
 */
import type { Form, Rival, Sign } from "./opponents";
import { SIGNS } from "./opponents";
import { createRng, shuffle } from "./rng";
import type { RoundRecord } from "./run";

export interface Line {
  sign: Sign;
  text: string;
}

export interface Scene {
  /** For seats 1 to 3. */
  table: readonly [Rival, Rival, Rival];
  lines: readonly Line[];
  /** The last scenes only: said once the player has won. */
  epilogue?: Line;
}

/** How a round was played, as a story sees it. */
interface Turn {
  /** For the README and the tests: when `yes` is taken. */
  when: string;
  asks: (round: RoundRecord) => boolean;
}

/** `opening` is rounds 1 to 3; then `yes` or `no` for 4 to 7; then one of that branch's two endings. */
interface Branch {
  scenes: readonly [Scene, Scene, Scene, Scene];
  yes: Scene;
  no: Scene;
}
export interface Story {
  title: string;
  opening: readonly [Scene, Scene, Scene];
  /** Asked of round 3. */
  first: Turn;
  yes: Branch;
  no: Branch;
  /** Asked of round 7. */
  second: Turn;
}

export const STORY_ROUNDS = 8;
/** The rounds whose play the two turns look at. */
const FIRST_TURN = 3;
const SECOND_TURN = 7;

const FORM_OF: Record<string, Form | undefined> = { f: "furnace", n: "neon", d: "demon" };

/** "tiger:n rat:f dog" at the table, then what is said, a line each: "rat: Listen, I tick." */
function scene(table: string, said: string, epilogue?: string): Scene {
  const line = (text: string): Line => {
    const at = text.indexOf(": ");
    return { sign: text.slice(0, at) as Sign, text: text.slice(at + 2) };
  };
  const seats = table.split(" ").map((who): Rival => {
    const [sign, form] = who.split(":");
    return form ? { sign: sign as Sign, form: FORM_OF[form] } : { sign: sign as Sign };
  });
  return {
    table: seats as unknown as Scene["table"],
    lines: said.trim().split("\n").map((l) => line(l.trim())),
    ...(epilogue ? { epilogue: line(epilogue) } : {}),
  };
}

const WON_THREE: Turn = { when: "you won three hands or more", asks: (r) => r.wins >= 3 };
const AHEAD: Turn = { when: "you played your way to 120 chips or more", asks: (r) => (r.playedTo ?? r.chips) >= 120 };
// By round 7 a cleared round is a good one, and more so with the shop, so the second turn asks what neither settles.
const THREW_NONE: Turn = { when: "you never threw a winning tile", asks: (r) => r.thrown === 0 };
const OWN_DRAW: Turn = { when: "you won a hand on a tile you drew yourself", asks: (r) => (r.selfDrawn ?? 0) > 0 };
const TWICE_AS_EAST: Turn = { when: "you won two hands or more while you were East", asks: (r) => (r.eastWins ?? 0) >= 2 };

export const STORIES = {
  smith: {
    title: "The Smith’s Bargain",
    opening: [
      scene(
        "tiger ox rat",
        `tiger: Nine campaigns, and I lose my lunch money to a blacksmith.
         ox: You talk. I count tiles.
         rat: Marshal, I could lend you an edge. Niu builds it, I finance it. Everybody eats.
         tiger: An edge? I AM the edge. …What sort of edge?
         ox: The new one is quiet. I like the new one.`,
      ),
      scene(
        "tiger:f pig horse",
        `pig: Marshal! Smoke is coming out of your back. Is that a stove?
         tiger: A furnace. Niu’s work, Shu’s money. I can’t feel my left arm. Marvelous!
         horse: Does it come in red? Never mind. Fifty chips says it explodes.
         pig: I cook with fire, Marshal. I don’t let it cook with me.
         tiger: And you, silent one? No opinion? Then watch what iron can do.`,
      ),
      scene(
        "tiger:f dog horse",
        `dog: Marshal, your back is a fire hazard. I have brought a bucket.
         tiger: Keep your bucket! I won three hands before breakfast!
         horse: Against who? You were alone in there. I checked before I bet.
         dog: Old Niu says he only ever meant to build the one.
         tiger: Because he fears what comes second! Tonight I prove the first!`,
      ),
    ],
    first: WON_THREE,
    yes: {
      scenes: [
        scene(
          "tiger:f ox dog",
          `tiger: Beaten! In front of people! By someone who did not even gloat!
           ox: Iron was sound. The hand holding it was not.
           dog: Sir, the rules allow machinery. I checked twice. They don’t require it.
           tiger: Then build me the next one, Niu. The one you keep under the cloth.
           ox: That one’s not finished. …That one’s not for people.`,
        ),
        scene(
          "tiger:n rat:f dog",
          `rat: I took the small upgrade. Strictly to protect my investment. Listen, I tick.
           dog: Marshal, you haven’t boasted once tonight. Are you unwell?
           tiger: Boasting was inefficient. It has been removed.
           dog: Mr. Shu, what exactly did he sign?
           rat: Page nine. The small print. Everyone signs page nine.`,
        ),
        scene(
          "rat:f pig horse:f",
          `horse: New legs, on credit! I ran straight past the first three payments!
           rat: They run on my schedule, Rider. That is also on page nine.
           pig: You haven’t touched your soup, Shu. It was hot when you sat down.
           rat: I no longer need soup. I do need the building it is made in.
           pig: My kitchen’s not for sale. …Shu? Why are you smiling?`,
        ),
        scene(
          "rat:n ox horse:f",
          `ox: Came to take it back. The arms. The eyes. All of it.
           rat: You can’t repossess what I own, Niu. I bought the forge on Tuesday.
           ox: …Forge was my father’s.
           horse: Ooh. I have money on this. I won’t say which way.
           rat: I own Zhu’s kitchen too. Fire is such a reliable asset.
           ox: Then I know what burns.`,
        ),
      ],
      yes: scene(
        "tiger:n horse:n ox:d",
        `ox: Made every machine at this table. Never wore one.
         horse: Niu, buddy, your head’s on fire. Is that a feature? Is it for sale?
         ox: No more iron. No more debts. Only the forge.
         tiger: Warning. Warning. …Old friend, I am frightened. Is that permitted?
         ox: Quiet one. You never asked me for anything. I’ll be fair with you.`,
        "ox: Fire’s out. Leave the hammer where it is. I’ll make spoons from now on.",
      ),
      no: scene(
        "rat:n tiger:n pig:d",
        `rat: Niu’s fire went out. Yours, Zhu, was not in my projections.
         pig: You took my kitchen, Shu. Forty years of soup.
         tiger: His temperature exceeds all known soups.
         pig: I said I’d never let the fire cook me. It was hungry. So was I.
         pig: Sit, quiet one. I fed this whole street. Tonight I eat.`,
        "pig: Ohh, my head. Did I scorch anyone? Sit, sit. I’ll put some soup on.",
      ),
    },
    no: {
      scenes: [
        scene(
          "rat:f pig dog",
          `rat: Did you see that iron at work? I bought a pair of arms myself. Wholesale.
           dog: Citizens, remain calm. Half the street is lined up outside the forge.
           pig: And nobody’s at my kitchen. They say they don’t get hungry any more.
           rat: That is progress, Zhu. I hold your deed, by the way. No pressure.
           dog: Is that legal? I’ll look it up. I look everything up.`,
        ),
        scene(
          "dog:f rat:n ox",
          `ox: Captain. You too.
           dog: Regulation equipment, sir. A guard should match what he guards against.
           rat: The city ordered forty sets. Smile, Niu. You are rich.
           ox: Hands I fitted don’t shake mine any more.
           dog: I no longer look the rules up. They are simply here. Always.`,
        ),
        scene(
          "horse:f ox pig",
          `pig: Sit, Niu. You’re the last one on the street who still takes seconds.
           ox: Forty sets. I watch them go by the window.
           horse: I’m forty-one! No brakes! I never thought to ask about brakes!
           pig: And when they come for my stove?
           ox: Let them have the stove. Keep the fire. If it’s heavy, I’ll carry it.`,
        ),
        scene(
          "dog:n horse:f pig",
          `dog: Uncle Zhu. That is an unlicensed flame. Step away from the stove.
           pig: Gou, it’s me. I fed you when you were a pup.
           dog: Record not found.
           horse: Hey, hey. Even I wouldn’t bet against the soup.
           pig: You want my fire? Then have it. Have all of it.`,
        ),
      ],
      yes: scene(
        "tiger:n dog:n pig:d",
        `pig: Come in, come in! Everything’s on the stove. EVERYTHING.
         dog: Flame exceeds regulation. Flame exceeds… Uncle?
         tiger: I do not eat. I do not feel. Why can I smell dumplings?
         pig: Because I remember what you like, Marshal. I remember all of you.
         pig: And you, quiet one. You never said if you were hungry.`,
        "pig: There. Down to a simmer. Now, who wants the first bowl?",
      ),
      no: scene(
        "rat:n horse:n ox:d",
        `ox: Zhu gave me his fire to look after. I looked at it too long.
         rat: Forty sets sold, Niu! You cannot recall forty sets!
         ox: Not recalling. Melting.
         horse: New bet. New bet! I’m taking the quiet one!
         ox: Good. So would I.`,
        "ox: Cold forge. Quiet morning. You can stay. You don’t talk much.",
      ),
    },
    second: THREW_NONE,
  },
  stage: {
    title: "The Vermilion Stage",
    opening: [
      scene(
        "goat rooster rabbit",
        `goat: My opera is finished, except the ending. I dream it, and then I wake.
         rooster: Does it need an ending? It has me.
         rabbit: And who plays the Demon King, dear poet? The page is blank.
         goat: He hasn’t told me who he is yet.
         rabbit: How thrilling. And this one says nothing at all. A perfect audience.`,
      ),
      scene(
        "rooster:f monkey snake",
        `monkey: Ji! There’s a stove in your chest! Do you do dumplings?
         rooster: It is a RESONATOR. I can now hold one note for nine minutes.
         snake: We heard. The street has asked me to find out why.
         monkey: Somebody stole the last page of the script, by the way. Not me. This time.
         snake: How interesting that you should mention it first.`,
      ),
      scene(
        "rooster:f pig goat",
        `pig: Opening night! Two hundred dumplings! Where does everybody want them?
         rooster: Nowhere near my resonator. Grease gives me an echo.
         goat: I have an Act One and an Act Two. After that, one blank page, breathing.
         pig: Is it meant to breathe, Yang?
         rooster: No matter! Tonight they will look at me, and at nothing else.`,
      ),
    ],
    first: AHEAD,
    yes: {
      scenes: [
        scene(
          "rooster:f rabbit:f monkey",
          `rooster: They watched the silent one all night. The AUDIENCE. In MY theater.
           rabbit: So I had a little work done, darling. Only to support you.
           rooster: You are the understudy.
           rabbit: For now.
           monkey: Ooh. Nobody move. I’m getting a cushion.`,
        ),
        scene(
          "rabbit:n snake pig",
          `pig: Dumplings! Programs! …Where’s Maestro Ji? I saved him the crispy ones.
           rabbit: Resting, dear. He sounded so tired. I merely found the switch.
           snake: He is in the prop room, standing very still. I looked.
           pig: You switched him OFF?
           rabbit: The show goes on. Don’t I glow, Uncle? They can see me from the back row.`,
        ),
        scene(
          "monkey:f goat snake",
          `monkey: Lady Tu gave me new hands! For free! Nobody gives me things!
           snake: She gave you nothing, dear. The old ones knew where her switch was.
           goat: I asked for a stagehand. I did not mean it so exactly.
           monkey: They keep going through my pockets. Is it stealing if they’re mine?
           snake: Do tell me when they find something.`,
        ),
        scene(
          "rabbit:n monkey:f goat",
          `monkey: Found your last page, Yang! It was up my sleeve. Strange place for it.
           goat: I know what it says now. I would rather not read it aloud.
           rabbit: Then give it to me. Every word in this theater is mine.
           goat: It is only one line. “The Demon King was never acting.”
           monkey: Huh. I liked it better lost.`,
        ),
      ],
      yes: scene(
        "rooster:n monkey:n goat:d",
        `goat: I dreamed the ending at last. It dreamed me back.
         monkey: Yang, you’re on fire. I mean that as a review AND as a warning.
         rooster: They switched me on again for this? Second billing, to a POET?
         goat: Everyone has a part. The quiet one has the best. No lines to forget.
         goat: Curtain.`,
        "goat: And then I woke, and you were still here. I think that is the ending.",
      ),
      no: scene(
        "rabbit:n monkey:n snake:d",
        `snake: I know who stole the page. I know who found the switch. I know it all.
         rabbit: Madam, you’re smoking. More than usual.
         snake: A secret burns, little rabbit. I have swallowed thousands.
         monkey: For the record, I only told her half of them.
         snake: And you, silent one. The only one here I could never read. Sit.`,
        "snake: How light I feel. I believe I have forgotten something. Good.",
      ),
    },
    no: {
      scenes: [
        scene(
          "rooster:f goat snake",
          `rooster: Nine curtain calls! I counted. I had a counter installed.
           goat: You changed my words, Maestro. The hero wept in Act Two. You cut it.
           rooster: Weeping rusts me.
           snake: The poet hasn’t slept since. He writes one name on every page.
           goat: It isn’t a name. It is a cast list.`,
        ),
        scene(
          "rooster:n rabbit:f pig",
          `pig: Packed house, and nobody’s buying dumplings. Nobody’s even coughing.
           rabbit: The front rows were replaced, Uncle. So much better behaved.
           rooster: APPLAUSE. You see? On cue. Perfect every time.
           pig: That’s not a crowd, Ji. That’s a cupboard.
           rabbit: Hush, dear. He is so happy. And I am next in line.`,
        ),
        scene(
          "rabbit:n goat snake",
          `rabbit: I glow now, dears. The back row complained, so I had it replaced.
           snake: I used to hear forty secrets a night in here. Tonight I heard one.
           goat: Was it mine?
           snake: It was a cupboard, ticking.
           rabbit: Cheer up, poet. Nobody walks out any more.
           goat: Nobody walks in.`,
        ),
        scene(
          "rooster:n monkey:f goat",
          `monkey: I snuck in to boo, and my hands clapped. My own hands!
           rooster: You were upgraded at the door. It was on the ticket.
           goat: Then nobody is left to hear it. Only the silent one.
           rooster: The poem was always optional.
           goat: No. The music was.`,
        ),
      ],
      yes: scene(
        "rabbit:n monkey:n goat:d",
        `goat: Every seat is full and no one is here. So I wrote it for the fire.
         rabbit: Dear poet, wherever did you get those horns?
         goat: They were in the script. Everything was in the script.
         monkey: My hands are clapping again. I would like them to stop now.
         goat: Last act. The silent guest sits down. The stage is real.`,
        "goat: You stayed to the end. One listener. It turns out that is enough.",
      ),
      no: scene(
        "rooster:n rabbit:n snake:d",
        `rabbit: Where have all the real ones gone, Madam? The living audience?
         snake: They left. I knew, and I kept it. It was the last secret that would fit.
         rooster: There is smoke in my theater, and for once it is not mine.
         snake: They left because it was perfect, Maestro. I never told you.
         snake: The silent one stayed. Let us see what you are keeping.`,
        "snake: Nothing. You were keeping nothing at all. How restful. Do come again.",
      ),
    },
    second: OWN_DRAW,
  },
  throne: {
    title: "The Empty Throne",
    opening: [
      scene(
        "dragon dog horse",
        `dragon: Father left a throne, and a note. “To whoever wins the last table.” Tedious.
         dog: I have guarded that chair for nine years, Highness. It is a very good chair.
         horse: A whole THRONE in the pot? Deal me in. Deal me in twice!
         dragon: And who invited the quiet one?
         dog: The note did, Highness. It says, “and one who does not speak.”`,
      ),
      scene(
        "horse:f tiger monkey",
        `horse: Feel that? Eight cylinders! I got here before I left!
         tiger: A throne wants a soldier. I would sit on it superbly.
         monkey: I already sat on it. It’s cold. It asked me my name.
         tiger: Chairs do not ask names.
         monkey: That’s what I said! It said, “Wrong.”`,
      ),
      scene(
        "dragon tiger dog",
        `dragon: The note has a second page. “It will choose. Kindly keep it company.”
         tiger: It need look no further! I have brought my own cushion!
         dog: Marshal, please don’t salute the chair. It has started saluting back.
         tiger: Good manners! I shall promote it!
         dragon: Father never wrote “kindly” in his life. …Deal the tiles.`,
      ),
    ],
    first: WON_THREE,
    yes: {
      scenes: [
        scene(
          "horse:f tiger:f dog",
          `tiger: The silent one is winning! So I, too, have taken the iron. For the realm.
           horse: For the race! You chase whoever’s ahead. Nothing personal, quiet one.
           dog: Nobody told me we could change. I have only ever had this body.
           tiger: Then guard the door, Captain, and leave thrones to engines.
           dog: …Yes, sir. I am good at doors.`,
        ),
        scene(
          "tiger:n dragon monkey:f",
          `dragon: Marshal. You are humming. And faintly pink.
           tiger: Claim filed. Rival claims rejected. Long live me.
           monkey: He’s polished that throne four times. With the guard’s own cape!
           dragon: Where is Gou? He is always at the door. It is the one thing I rely on.
           monkey: They told him he wasn’t needed. He’s still standing there.`,
        ),
        scene(
          "snake dragon dog",
          `dragon: Gou. You are away from the door. You are never away from the door.
           dog: The Marshal says engines need no guard, Highness. Where do I go?
           dragon: Go? You are the one thing in this palace that stays where I left it.
           dog: …Then I’ll go back, Highness. It was calling me anyway.
           snake: Doors do not call, Captain. …Captain?`,
        ),
        scene(
          "horse:n monkey:f dog",
          `horse: Again! Again! Nothing’s any fun once you’ve already finished it!
           monkey: Captain, go home. There’s no king. There’s barely a door.
           dog: I was told to guard it until somebody came. Somebody will come.
           horse: Wait. What’s that light under the throne room door?
           dog: It talks to me now. It asked my name. I got it right.`,
        ),
      ],
      yes: scene(
        "tiger:n monkey:n dog:d",
        `dog: Nine years I kept everyone out. Nobody asked what I was keeping in.
         tiger: Stand down, Captain. That is an order. That is… that is a request.
         dog: You said thrones were for engines. The throne disagreed.
         monkey: Good dog? Very large, very on fire, good dog?
         dog: Silent one. You never sent me away. I am sorry about this part.`,
        "dog: The door is closed. You can go home. I think I might go home too.",
      ),
      no: scene(
        "horse:n tiger:n dragon:d",
        `dragon: Gou held the door for me, as ever. So I sat down. It was warm.
         horse: Highness, you’re molten! I mean, great look! I mean, help!
         dragon: For once I am not bored. How dreadful. How wonderful.
         tiger: Claim withdrawn. Claim withdrawn.
         dragon: Come, quiet one. Win it from me. I believe that was always the note.`,
        "dragon: It is only a chair. Keep it or burn it. I am going to see the sea.",
      ),
    },
    no: {
      scenes: [
        scene(
          "snake dragon horse:f",
          `snake: Nobody has won it yet, Highness. The throne is growing… restless.
           dragon: Furniture does not grow restless.
           snake: Your father said the same. Then he sat in it.
           horse: What happened to him? Did he win? He won, right?
           snake: He stopped answering. I have his last words. They are expensive.`,
        ),
        scene(
          "horse:n snake:f dog",
          `dog: Madam Shé, that arm is new. And it is holding the throne room key.
           snake: Copied, Captain, not stolen. I had it cast in metal, so as not to forget.
           horse: I’ve run to the throne and back nine times. It’s closer every time!
           dog: Rooms do not move, Rider.
           horse: This one’s coming to us!`,
        ),
        scene(
          "monkey dog dragon",
          `monkey: The throne room’s next to the pantry now! And I didn’t do it!
           dog: Confirmed, Highness. I guarded the door all night, and it walked.
           dragon: And where is the Marshal, when there is finally something to fight?
           dog: At the forge, Highness. He said he would come back as an army.
           monkey: It asked my name again. I gave it his.`,
        ),
        scene(
          "tiger:f snake:n dragon",
          `tiger: I have brought an army! It is all me. The rest is on order.
           snake: The old king’s last words, Highness. A gift. “It wants a heart.”
           dragon: And you two have sold yours for parts. How convenient for you.
           tiger: Ha! Then it must take somebody who kept theirs!
           dragon: Look around you, Marshal. That is a very short list.`,
        ),
      ],
      yes: scene(
        "snake:n tiger:n dog:d",
        `dog: It wanted a heart. I said, take the guard’s. That is what a guard is for.
         snake: Captain, you fool. That was not in any of my secrets.
         tiger: He stood in front of us. Us! We are mostly bolts!
         dog: It is loud in here. It says nobody may leave. I am so good at that.
         dog: Silent one. Please win.`,
        "dog: …Is my helmet on straight? Good. Then everything is all right.",
      ),
      no: scene(
        "horse:n tiger:n dragon:d",
        `dragon: A heart, it said. I did not think I had one. Imagine my embarrassment.
         horse: I can outrun it! I can outrun it! …I can’t outrun it.
         tiger: Highness, I yield the realm! I yield several realms!
         dragon: Father is in here. He is still playing. He never was any good.
         dragon: Sit, quiet one. Finish his game.`,
        "dragon: He folded at last. Thank you. The chair is only a chair now.",
      ),
    },
    second: TWICE_AS_EAST,
  },
  moon: {
    title: "The Borrowed Moon",
    opening: [
      scene(
        "rabbit rat rooster",
        `rabbit: Somebody has taken the moon, darling. I had it on the shelf this morning.
         rat: Not taken. Pawned. You signed for it, Lady Tu. In rather a lovely hand.
         rooster: No moon? And what am I to be lit by? Candles? Like a SOUP?
         rabbit: It was a small loan. I meant to pay it back before anyone looked up.
         rat: Interest falls due nightly. And it is always night now. Do sit, quiet one.`,
      ),
      scene(
        "horse:f rabbit monkey",
        `horse: Can’t sleep, so I got new legs! Can’t sleep in those either!
         monkey: Everybody’s awake! Best week of my life! I’ve stolen a whole street!
         rabbit: Without moonlight my sleeping drops are only very pretty water.
         horse: Fifty says the rat’s got the moon in a hatbox.
         rabbit: Do lower your voice. And how well you look, considering.`,
      ),
      scene(
        "horse:f rat goat",
        `goat: I have not dreamed in nine nights. My last page is asleep without me.
         rat: Then buy a dream back. I sell them by the ounce, while the moon lasts.
         horse: You’re SHAVING it? You’re shaving the MOON?
         rat: I am realizing its value. You will notice our quiet friend has chips.
         goat: One good hand could redeem the whole sky. I would have dreamt it, once.`,
      ),
    ],
    first: AHEAD,
    yes: {
      scenes: [
        scene(
          "rat:f horse:f rabbit",
          `rat: You won enough to redeem it. So naturally the price has gone up.
           rabbit: Shu, you are glowing. It is not a compliment. You are actually glowing.
           rat: A small furnace, to keep the vault warm. The moon is cold company.
           horse: I raced round the vault all night! It’s ALWAYS all night! I won!
           rabbit: Then I shall brew something stronger. For the moon. Only for the moon.`,
        ),
        scene(
          "horse:n monkey:f rooster",
          `monkey: So I broke into the vault. Got the moon! Got bitten! Got a metal arm!
           rooster: And where is it now, you dreadful creature?
           monkey: Dropped it down a well. It’s fine! It’s still round! Mostly!
           horse: Sleep is for the slow. I removed the part that asks for it.
           rooster: Nine nights I have crowed for a dawn. It does not come. It does not CLAP.`,
        ),
        scene(
          "rat:f goat rabbit",
          `goat: I looked down the well. The moon looked up. One of us was crying.
           rat: Cracked goods. Worth half. I shall be charging the well.
           rabbit: I have been giving it drops, darling. And tasting them first, to be safe.
           goat: Lady Tu, your shadow has the wrong number of ears.
           rabbit: How observant. Have a sip. You look as though you could use the rest.`,
        ),
        scene(
          "rat:n monkey:f rooster",
          `rooster: I have stopped singing. Did anybody notice? Nobody noticed.
           rat: Applause fell to zero on Tuesday. I have written you off, Maestro.
           monkey: I noticed. It’s horrible. Sing something. Sing badly! Sing like always!
           rooster: There is one note left that would bring the sun. It burns on the way up.
           monkey: Then don’t. …Ji? And has anyone seen Lady Tu? Her lamp’s still lit.`,
        ),
      ],
      yes: scene(
        "rat:n monkey:n rabbit:d",
        `rabbit: I drank what was left of it, darlings. All that lovely cold light.
         monkey: Lady Tu, you’re on fire! COLD fire! That’s not even a real thing!
         rat: That light is collateral. Kindly return… kindly… it is very bright.
         rabbit: Nobody could sleep without me. So now I shall never close.
         rabbit: And you, quiet one. So restful. I have saved you the last cup.`,
        "rabbit: Oh, look. It is back up there, where I can’t lose it. Sleep well, darling.",
      ),
      no: scene(
        "rat:n horse:n rooster:d",
        `rooster: No dawn came when I called. So I have COME INSTEAD.
         horse: He’s the sun! He swallowed the sun! I had money on the moon!
         rat: Daylight was never in the forecast. My ledgers are curling.
         rooster: They will not look away from me now. They cannot look AT me.
         rooster: You always listened, silent one. Stay for the last note.`,
        "rooster: …Was that the real sun? It was early. It did not even wait for my bow.",
      ),
    },
    no: {
      scenes: [
        scene(
          "rabbit goat rooster:f",
          `rooster: Since there is no moon, I have installed a lamp. In my chest. You are welcome.
           goat: Nobody could pay, so it stays in the vault. It hums through the wall.
           rabbit: How bright you are, Maestro. One can see every feather you’ve lost.
           goat: Shu goes in to count it each night. He comes out having forgotten the number.
           rabbit: Then it is not the moon I should be worrying about.`,
        ),
        scene(
          "horse:n rat snake:f",
          `snake: You have not left the vault in days, Shu. I know, because I know everything.
           rat: It is safer if I watch it. It is safer if I am near it. Write that down.
           horse: He bet me his abacus! He never bets! He didn’t even look at it!
           snake: I had an eye made, to see in the dark. I rather wish I had not looked.
           rat: One moon. One. I have counted it four thousand times. It is always one.`,
        ),
        scene(
          "rooster:f goat:f rat",
          `goat: I bought a small engine that dreams for me. It only dreams of engines.
           rooster: Mine plays my old applause. It is not the same. It claps on the wrong beat.
           rat: Take them all back. The loans, the deeds. I only want the one thing.
           goat: Shu, you just forgave a debt. Are you unwell?
           rat: I am holding the moon. Everything else is small change.`,
        ),
        scene(
          "rabbit horse:n rooster:n",
          `rabbit: I went to ask for it back. I said please. I have never said please.
           horse: What did he say? What did he say? I’ve got odds on both!
           rabbit: He said, “What is a rabbit to a moon?” And then he shut the door.
           rooster: Applause. Applause. Error. Somebody turn the night off.
           rabbit: One of us will have to go in there and be less polite.`,
        ),
      ],
      yes: scene(
        "rooster:n snake:n rat:d",
        `rat: Stay back. I will lend you anything. Not this. Anything but this.
         snake: It has burned through your pockets, Shu. And your coat. And you.
         rat: I know what everything costs. I never once knew what anything was WORTH.
         rooster: Light level: sublime. I withdraw my lamp.
         rat: One hand, quiet one. Stake whatever you like. I have already lost count.`,
        "rat: Zero. I have counted twice. Do you know, I have never felt so light.",
      ),
      no: scene(
        "goat:n horse:n rabbit:d",
        `rabbit: I asked nicely. Then I asked the fire. The fire was so much more helpful.
         goat: Dream engine reports: this is not a dream. I have asked it again.
         horse: The vault’s melted! The rat’s fine! He’s just sitting there! Blinking!
         rabbit: I only wanted everyone to sleep. Now nobody dares to shut their eyes.
         rabbit: Except you. How calm you are. What ARE you taking, darling?`,
        "rabbit: There. One moon, slightly used. I’ll hang it higher this time.",
      ),
    },
    second: THREW_NONE,
  },
} satisfies Record<string, Story>;

export type StoryId = keyof typeof STORIES;
export const STORY_IDS = Object.keys(STORIES) as StoryId[];

/** What a story needs of a run. */
export interface Told {
  seed: number;
  round: number;
  rounds: readonly RoundRecord[];
}

export function storyOf(seed: number): StoryId {
  return STORY_IDS[Math.floor(createRng((seed ^ 0x2f6e2b1) >>> 0).next() * STORY_IDS.length)];
}

/** One way through a story: the scenes of its eight rounds. */
export function pathOf(id: StoryId, first: boolean, second: boolean): Scene[] {
  const story: Story = STORIES[id];
  const branch = first ? story.yes : story.no;
  return [...story.opening, ...branch.scenes, second ? branch.yes : branch.no];
}

/** Which way each turn has gone so far. A round not played yet has turned nothing. */
function turns(run: Told): [boolean, boolean] {
  const story: Story = STORIES[storyOf(run.seed)];
  const took = (turn: Turn, round: number) => {
    const record = run.rounds.find((r) => r.round === round);
    return record !== undefined && turn.asks(record);
  };
  return [took(story.first, FIRST_TURN), took(story.second, SECOND_TURN)];
}

/**
 * Where a story has got to, as the screens are told it: enough to look the
 * words up, and nothing of the seed they came from. Null once it is over.
 */
export interface Chapter {
  story: StoryId;
  round: number;
  first: boolean;
  second: boolean;
}

export function chapterOf(run: Told): Chapter | null {
  if (run.round > STORY_ROUNDS) return null;
  const [first, second] = turns(run);
  // The turns still ahead are not given away.
  return { story: storyOf(run.seed), round: run.round, first: run.round > FIRST_TURN && first, second: run.round > SECOND_TURN && second };
}

export function sceneOf({ story, round, first, second }: Chapter): Scene {
  return pathOf(story, first, second)[round - 1];
}

/** Bosses to a stretch of later rounds, one each: as many as were left alone, whichever story it was. */
const LATER = SIGNS.length / 3;
/** Past the end of a story, everybody is met once in this many rounds. */
export const MEET_AGAIN_EVERY = LATER;

/**
 * The three at the table, for seats 1 to 3. The story's cast to begin with;
 * past its end everyone is met once every four rounds, two with the second
 * upgrade beside a boss, who is still never one the run has upgraded.
 */
export function tableOf(run: Told): readonly [Rival, Rival, Rival] {
  const chapter = chapterOf(run);
  if (chapter) return sceneOf(chapter).table;
  const [first, second] = turns(run);
  const path = pathOf(storyOf(run.seed), first, second);
  const fitted = new Set(path.flatMap((s) => s.table).filter((r) => r.form && r.form !== "demon").map((r) => r.sign));
  const deal = (signs: Sign[], n: number) => shuffle(signs, createRng((run.seed ^ Math.imul(n + 1, 0x51ed270b)) >>> 0));
  const boss = path[STORY_ROUNDS - 1].table[2].sign;
  // Settled once for the run, or somebody could be a boss after an upgrade.
  const spared = [boss, ...deal(SIGNS.filter((s) => s !== boss && !fitted.has(s)), 0)].slice(0, LATER);
  const cycle = Math.floor((run.round - STORY_ROUNDS - 1) / LATER);
  const at = (run.round - STORY_ROUNDS - 1) % LATER;
  const [a, b] = deal(SIGNS.filter((s) => !spared.includes(s)), cycle + 1).slice(at * 2, at * 2 + 2);
  return [
    { sign: a, form: "neon" },
    { sign: b, form: "neon" },
    // The story's own boss is the last to come round again, not the first.
    { sign: [...deal(spared.slice(1), cycle + 1), boss][at], form: "demon" },
  ];
}
