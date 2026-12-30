"use client";

import { type FormEvent, type ReactNode, useId, useState } from "react";
import type { RuleConfig } from "@/game/rules";
import type { AppearanceApi } from "@/hooks/useAppearance";
import type { PhoneLayout, PhoneLayoutApi } from "@/hooks/usePhoneLayout";
import type { PhoneDisplay, PhoneSize, PhoneZoomOut, PondOrder } from "@/hooks/useLocalSetting";
import { useRoomyScreen } from "@/hooks/useRoomyScreen";
import type { HandOrder, SortMode } from "@/hooks/useHandOrder";
import { canVibrate } from "@/hooks/useHaptics";
import type { FullscreenApi } from "@/hooks/useFullscreen";
import type { WakeLockState } from "@/hooks/useWakeLock";
import { type SegmentOption, Segmented, SwitchRow } from "./SettingControls";
import { SoundSettings } from "./SoundSettings";
import { TEXT_SIZE_OPTIONS, useTextSize } from "@/hooks/textSize";
import { AppearancePanel } from "./AppearancePanel";
import { FaanPanel, RulesPanel } from "./SidePanels";
import { InstallRow } from "./InstallRow";
import type { SoundToggle } from "@/hooks/useRoomSound";

const LAYOUT: SegmentOption<PhoneLayout>[] = [
  {
    value: "rail",
    label: "Rail",
    hint: "The tile in play on the left, your buttons on the right, the hand in one row along the bottom",
  },
  {
    value: "shelves",
    label: "Shelves",
    hint: "The hand in two rows split by suit, for the largest tiles; everything else in a column on the right",
  },
];

const SIZE: SegmentOption<PhoneSize>[] = [
  { value: "compact", label: "Compact", hint: "Smaller header, prompt and buttons" },
  { value: "standard", label: "Standard", hint: "The usual size" },
  { value: "comfy", label: "Comfy", hint: "Larger header, prompt and buttons, easier to tap" },
];

const ZOOM_OUT: SegmentOption<PhoneZoomOut>[] = [
  {
    value: "0",
    label: "Off",
    hint: "Everything fills the screen. Zoom out if an edge is hard to tap, or the browser's bars cover part of it",
  },
  { value: "5", label: "5%", hint: "Everything a little smaller in the middle, with a thin margin round the edges" },
  { value: "10", label: "10%", hint: "Smaller, with a wider margin round the edges" },
  { value: "15", label: "15%", hint: "Smaller still, well clear of every edge" },
];

const SORT: SegmentOption<SortMode>[] = [
  { value: "suits", label: "Suits", hint: "Characters, dots, bamboo, then winds and dragons" },
  { value: "honors", label: "Honors first", hint: "Winds and dragons on the left, then the suits" },
  {
    value: "manual",
    label: "My order",
    hint: "Your own order — drag a tile to move it. New tiles join at the right",
  },
];

const POND_ORDER: SegmentOption<PondOrder>[] = [
  { value: "thrown", label: "As thrown", hint: "Each person's discards in the order they went out, with a space where one was claimed" },
  { value: "sorted", label: "By suit", hint: "Each person's discards by suit and number, to count what has gone" },
  {
    value: "pooled",
    label: "By tile",
    hint: "Everyone's discards together, without names: a row a suit, each tile beside its copies",
  },
];

const HELPER =
  "A wheelchair button that shows what finishes each set you've started; how many of the last tile thrown have been seen; everyone's discards sorted by suit or by tile; and, where the table plays sacred discard, a 現打 warning when you wait on a tile you threw";

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="sgroup">
      <h2 className="sgroup__title">{title}</h2>
      <div className="sgroup__card">{children}</div>
    </section>
  );
}

/** The name this phone's player goes by at the table, and a way to change it at any point in the run. */
function YourName({
  name,
  busy,
  error,
  onRename,
}: {
  name: string;
  busy: boolean;
  error: string | null;
  onRename: (name: string) => Promise<boolean>;
}) {
  const id = useId();
  // Kept here rather than read from the view: the room keeps polling while the
  // menu is open, and a poll landing mid-edit must not snatch the text away.
  const [draft, setDraft] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  const next = (draft ?? "").trim();
  const changed = draft !== null && next !== "" && next !== name;

  // Refused, the box keeps what was typed so it can be sent again.
  const save = async (e: FormEvent) => {
    e.preventDefault();
    if (!changed || busy) return;
    const ok = await onRename(next);
    setFailed(!ok);
    if (ok) setDraft(null);
  };

  return (
    <form className="name-row" onSubmit={(e) => void save(e)}>
      <label className="name-row__label" htmlFor={id}>
        Your name
      </label>
      <span className="name-row__field">
        <input
          id={id}
          className="name-row__input"
          value={draft ?? name}
          maxLength={16}
          autoComplete="off"
          spellCheck={false}
          enterKeyHint="done"
          onChange={(e) => {
            setDraft(e.target.value);
            setFailed(false);
          }}
        />
        <button type="submit" className="btn name-row__save" disabled={!changed || busy}>
          Save
        </button>
      </span>
      {failed && error ? (
        <span className="name-row__error" role="alert">
          Not saved: {error}
        </span>
      ) : (
        <span className="name-row__hint">
          How the table shows you
        </span>
      )}
    </form>
  );
}

/**
 * A phone's own settings: how this phone sounds and buzzes, how the hand is
 * laid out, and the assists. The rules and
 * faan table are here as what someone mid-hand reaches for.
 */
export function PhoneSettings({
  sound,
  config,
  appearance,
  fullscreen,
  wakeLock,
  tableTakeBack = true,
  layout,
  display,
  sort,
  name,
  onRename,
  busy = false,
  error = null,
  onLeave,
  solo,
}: {
  sound: SoundToggle;
  config: RuleConfig;
  appearance: AppearanceApi;
  /** Full screen for this phone; where it cannot go full screen, the switch says so. */
  fullscreen?: FullscreenApi;
  /** How the keep-awake switch is faring, when it is on. */
  wakeLock?: WakeLockState;
  /** Whether the table allows take back at all. */
  tableTakeBack?: boolean;
  layout?: PhoneLayoutApi;
  /** This phone's display choices. */
  display?: PhoneDisplay;
  /** How the hand is laid out; absent where there is no hand yet. */
  sort?: HandOrder;
  /** The name this phone's player sits under, with `onRename` to change it. */
  name?: string;
  onRename?: (name: string) => Promise<boolean>;
  /** A command to the room is on its way; and the last one's refusal, if it was refused. */
  busy?: boolean;
  error?: string | null;
  /** Give up the seat. */
  onLeave?: () => void;
  /**
   * The table's own settings, on a screen that is the table as well. It has one layout, or two that it chooses
   * between by whether it is folded, so the choices about a controller's layout go.
   */
  solo?: ReactNode;
}) {
  const vibrates = canVibrate();
  const roomy = useRoomyScreen();
  const [textSize, setTextSize] = useTextSize();
  return (
    <>
      {name !== undefined && onRename ? (
        <Group title="You">
          <YourName name={name} busy={busy} error={error} onRename={onRename} />
        </Group>
      ) : null}

      <Group title="On this phone">
        {display ? (
          <SwitchRow
            label="Vibrate"
            hint={
              vibrates
                ? "Your turn, a claim, a win"
                : "This browser cannot vibrate the phone (iPhones never can)"
            }
            checked={vibrates && display.vibrate === "on"}
            disabled={!vibrates}
            onChange={(on) => display.setVibrate(on ? "on" : "off")}
          />
        ) : null}
        <SoundSettings sound={sound} />
        {display ? (
          <SwitchRow
            label="Table talk"
            hint={
              solo
                ? "Your opponents’ story as each round opens, what they say about a claim or a win, and the chat around the shop"
                : "What your opponents say about a claim or a win, popped up at the top of the screen, and the chat around the shop"
            }
            checked={display.tableTalk === "on"}
            onChange={(on) => display.setTableTalk(on ? "on" : "off")}
          />
        ) : null}
        {display ? (
          <SwitchRow
            label="Keep awake"
            hint={
              wakeLock === "unsupported"
                ? "This browser cannot keep the screen on"
                : wakeLock === "denied"
                  ? "The browser refused; low battery mode can block it"
                  : "The screen stays on while the table is open on this phone"
            }
            checked={display.keepAwake === "on" && wakeLock !== "unsupported"}
            disabled={wakeLock === "unsupported"}
            onChange={(on) => display.setKeepAwake(on ? "on" : "off")}
          />
        ) : null}
        {fullscreen ? (
          <SwitchRow
            label="Full screen"
            hint={
              fullscreen.supported
                ? solo
                  ? "Hides the browser bars, which leaves the tiles more room"
                  : "Hides the browser bars and holds the phone sideways"
                : "This browser cannot go full screen"
            }
            checked={fullscreen.active}
            disabled={!fullscreen.supported}
            onChange={(on) => (on ? fullscreen.enter() : fullscreen.exit())}
          />
        ) : null}
        <InstallRow device="phone" />
      </Group>

      {solo ? <Group title="The table">{solo}</Group> : null}

      {sort || layout || display ? (
        <Group title="Your hand">
          {sort ? <Segmented label="Sort tiles" options={SORT} value={sort.mode} onChange={sort.setMode} /> : null}
          {layout && !solo ? (
            <Segmented label="Layout" options={LAYOUT} value={layout.layout} onChange={layout.setLayout} />
          ) : null}
          {display ? (
            <>
              <Segmented label="Text size" options={TEXT_SIZE_OPTIONS} value={textSize} onChange={setTextSize} />
              {solo ? null : (
                <>
                  <Segmented label="Button size" options={SIZE} value={display.size} onChange={display.setSize} />
                  <Segmented
                    label="Zoom out"
                    options={ZOOM_OUT}
                    value={display.zoomOut}
                    onChange={display.setZoomOut}
                  />
                  <SwitchRow
                    label="Stretch to the edges"
                    hint={
                      layout?.layout === "shelves"
                        ? "Rail only: shelves already size their tiles to fill the space"
                        : "The hand runs to the edges of the screen and its tiles grow to fill it — the fewer in hand, the larger"
                    }
                    checked={layout?.layout !== "shelves" && display.stretch === "on"}
                    disabled={layout?.layout === "shelves"}
                    onChange={(on) => display.setStretch(on ? "on" : "off")}
                  />
                  <SwitchRow
                    label="Play log"
                    hint="The last four plays where your buttons go, while there is nothing to decide: discards, chows, pungs and kongs"
                    checked={display.playLog === "on"}
                    onChange={(on) => display.setPlayLog(on ? "on" : "off")}
                  />
                  <SwitchRow
                    label="Discards beside your hand"
                    hint={
                      roomy
                        ? "Everyone's discards, small, in the middle right of the screen"
                        : "A phone has no room to keep them there. Swipe right across the middle of the screen to see them, or tap Discards"
                    }
                    checked={roomy && display.ponds === "on"}
                    disabled={!roomy}
                    onChange={(on) => display.setPonds(on ? "on" : "off")}
                  />
                </>
              )}
              <Segmented
                label="Discard order"
                options={POND_ORDER}
                value={display.helper === "on" ? display.pondOrder : "thrown"}
                disabled={display.helper !== "on"}
                note={
                  display.helper === "on"
                    ? undefined
                    : "As thrown. Turn on the helper, under Assists, to sort them by suit or by tile"
                }
                onChange={display.setPondOrder}
              />
            </>
          ) : null}
        </Group>
      ) : null}

      {display ? (
        <Group title="Assists">
          <SwitchRow
            label="Set hints"
            hint="A line under tiles that already make a set: dashed for a run, solid for three of a kind, +1 or +2 where it scores"
            checked={display.setHints === "on"}
            onChange={(on) => display.setSetHints(on ? "on" : "off")}
          />
          <SwitchRow
            label="Helper"
            hint={solo ? `The line over your hand that says which throw leaves you ready, what you are waiting on and what it would pay. ${HELPER}` : HELPER}
            checked={display.helper === "on"}
            onChange={(on) => display.setHelper(on ? "on" : "off")}
          />
          <SwitchRow
            label="Take back"
            hint={
              !tableTakeBack
                ? "Take back is switched off on the tablet"
                : display.takeBackLocked
                  ? "Always on for Louis"
                  : "For five seconds after you throw a tile, a button puts it back in your hand. The table waits those seconds out"
            }
            checked={tableTakeBack && display.takeBack === "on"}
            disabled={!tableTakeBack || display.takeBackLocked}
            onChange={(on) => display.setTakeBack(on ? "on" : "off")}
          />
        </Group>
      ) : null}

      {onLeave ? (
        <div className="sgroup__leave">
          <button
            type="button"
            className="btn"
            onClick={() => {
              if (
                confirm("Leave your seat? The hand waits as it is until a phone scans the tablet’s code again.")
              ) {
                onLeave();
              }
            }}
          >
            Leave the seat
          </button>
          <span className="sgroup__note">
            To carry on with another phone, leave here and scan the tablet’s code with it.
          </span>
        </div>
      ) : null}

      <AppearancePanel api={appearance} />
      <RulesPanel config={config} />
      <FaanPanel config={config} />
    </>
  );
}
