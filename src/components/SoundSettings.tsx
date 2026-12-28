"use client";

import type { SoundToggle } from "@/hooks/useRoomSound";
import { SliderRow, SwitchRow } from "./SettingControls";

/** Whether this device sounds, and how loud each of the two kinds of sound is. The same on the tablet and the phone. */
export function SoundSettings({ sound }: { sound: SoundToggle }) {
  return (
    <>
      <SwitchRow
        label="Sound"
        hint="Tiles, claims and wins, and what gems, perks and upgrades do"
        checked={!sound.muted}
        onChange={(on) => sound.setMuted(!on)}
      />
      <SliderRow
        label="Tile volume"
        hint={sound.muted ? "Silent while the sound is off" : "Draws, discards, claims and the end of a hand"}
        value={sound.volume.tiles}
        disabled={sound.muted}
        onChange={(value) => sound.setVolume("tiles", value)}
      />
      <SliderRow
        label="Effects volume"
        hint={sound.muted ? "Silent while the sound is off" : "Gems, knockouts, perks, objectives, upgrades and the shop"}
        value={sound.volume.effects}
        disabled={sound.muted}
        onChange={(value) => sound.setVolume("effects", value)}
      />
    </>
  );
}
