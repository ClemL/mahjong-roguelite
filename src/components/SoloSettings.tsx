"use client";

import type { RoomView, SpeedLevel } from "@/game/room";
import type { TabletDisplay } from "@/hooks/useLocalSetting";
import type { RoomApi } from "@/hooks/useRoom";
import type { SoundToggle } from "@/hooks/useRoomSound";
import { Segmented, SwitchRow } from "./SettingControls";
import { ANNOUNCE_OPTIONS, LANGUAGE_OPTIONS, SPEEDS } from "./TableSettings";

/** What a tablet would set for the table, for a screen that is the table too. */
export function SoloSettings({ api, view, sound, display }: { api: RoomApi; view: RoomView; sound?: SoundToggle; display: TabletDisplay }) {
  return (
    <>
      <Segmented
        label="Computer speed"
        options={SPEEDS}
        value={`${view.settings.speed}` as `${SpeedLevel}`}
        onChange={(value) => void api.control({ type: "speed", value: Number(value) })}
      />
      <SwitchRow
        label="Spoken calls"
        hint="碰, 上, 槓 and 食糊 said aloud, then a winning hand's main pattern and its faan; not while the sound is off"
        checked={display.callouts === "on"}
        onChange={(on) => display.setCallouts(on ? "on" : "off")}
      />
      <Segmented
        label="Announce discards"
        options={ANNOUNCE_OPTIONS}
        value={display.announce}
        note={sound?.muted && display.announce !== "off" ? "Silent while the sound is off" : undefined}
        onChange={display.setAnnounce}
      />
      <Segmented label="Spoken language" options={LANGUAGE_OPTIONS} value={display.language} onChange={display.setLanguage} />
      <SwitchRow
        label="Achievements"
        hint="A small pop-up when you earn one. Switched off, they still count and still unlock things"
        checked={view.settings.achievements !== false}
        disabled={api.busy}
        onChange={(value) => void api.control({ type: "achievements", value })}
      />
    </>
  );
}
