"use client";

import { useEffect, useRef } from "react";
import { type Appearance, validAppearance } from "@/game/appearance";
import type { RoomView } from "@/game/room";
import type { AppearanceApi } from "./useAppearance";
import type { RoomApi } from "./useRoom";

/** The last table look this phone took on, as `<table>:<look>`. */
const ADOPTED_KEY = "hk-mahjong.look-adopted";

/**
 * Take on the look of the table — its felt, tile faces, body, backs and suit
 * colours — once each time the tablet changes it. Whatever the player changes
 * on the phone after that is theirs until the tablet's changes again. A screen
 * that is both has only its own look, and does not `follow`.
 */
export function useTableLook(view: RoomView, appearance: Pick<AppearanceApi, "replace">, follow = true): void {
  const look = view.look;
  const stamp = look ? `${view.roomId}:${look.id}` : null;
  const replace = appearance.replace;
  useEffect(() => {
    if (!follow || !look || !stamp) return;
    try {
      if (window.localStorage.getItem(ADOPTED_KEY) === stamp) return;
      window.localStorage.setItem(ADOPTED_KEY, stamp);
    } catch {
      // Without storage it is taken on at every visit, which is still the table's look.
    }
    replace(validAppearance(look));
    // Only a change on the tablet brings a new look.
  }, [stamp, follow]);
}

/**
 * The tablet's side of it: tell the table whenever the look on this tablet
 * differs from the one the table has, so the phone can follow a change of felt
 * or tiles.
 */
export function useSendLook(view: RoomView, api: Pick<RoomApi, "control">, appearance: Appearance): void {
  const wanted = JSON.stringify(appearance);
  const recorded = view.look ? JSON.stringify(validAppearance(view.look)) : null;
  const sent = useRef<string | null>(null);
  const settled = useRef(false);
  const { control } = api;
  useEffect(() => {
    // The first render has the default look; the saved one arrives with the next.
    if (!settled.current) {
      settled.current = true;
      return;
    }
    if (wanted === recorded || sent.current === wanted) return;
    sent.current = wanted;
    void control({ type: "look", look: JSON.parse(wanted) });
  }, [wanted, recorded, control]);
}
