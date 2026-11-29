import type { Crowd } from '../types/game.ts';

type Live = { recent?: number, tries?: number[], settled?: () => void };

export function crowdCard(options?: { onPractise?: () => void, onRefresh?: () => void }): {
  node: HTMLElement,
  update(crowd: Crowd, names: string[], live?: Live): void,
  pause(at: Date | null): void,
  ready(): boolean,
};
