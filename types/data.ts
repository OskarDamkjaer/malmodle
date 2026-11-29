import type { Decoy, Item, Made, MadeDay } from './game.ts';

export type Quiz = { items: Item[], decoys?: Decoy[], made?: Made };

export type Text = { text?: string, description?: string, source?: string, verified?: boolean };
export type Named = Text & { name: string };
export type PlaceEntry = Named & { category?: string, osm?: string[], apart?: string, changes?: Record<string, object> };

export type Core = { core: Record<string, string[]>, since?: Record<string, string[]> };
export type Pending = { areas?: string[], streets?: string[], bridges?: string[], landmarks?: PlaceEntry[] };
export type Places = { places: PlaceEntry[] };
export type Days = { days: Record<string, MadeDay & { sent?: unknown }> };
export type Played = Record<string, string>;

export type Docs = {
  about: { areas: Record<string, Text> },
  streets: { streets: Named[] },
  bridges: { bridges: Named[] },
  pending: Pending,
};
