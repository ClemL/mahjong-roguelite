/** Tile height over width, as drawn by `.tile`, and the space between two discards. */
import { TILE_RATIO } from "./tableLayout";

export const POND_GAP = 3;
/** A discard is never drawn smaller than this, however full its pond. */
const SMALLEST = 11;

/** The widest tile, up to `most`, at which `count` of them fit a box in rows. */
export function pondTile(width: number, height: number, count: number, most: number): number {
  for (let tile = most; tile > SMALLEST; tile--) {
    const cols = Math.floor((width + POND_GAP) / (tile + POND_GAP));
    const rows = Math.floor((height + POND_GAP) / (tile * TILE_RATIO + POND_GAP));
    if (cols * rows >= count) return tile;
  }
  return SMALLEST;
}
