export const el = <T extends HTMLElement = HTMLElement>(id: string): T => document.getElementById(id) as T;

export function hide(...ids: string[]): void { for (const id of ids) el(id).hidden = true; }
export function reveal(...ids: string[]): void { for (const id of ids) el(id).hidden = false; }
