type Entries = Map<string, string>;
type Named = { name: string };

function numbered<T extends Named>(list: T[], value: (item: T) => unknown): Entries {
  const seen = new Map<string, number>();
  const out: Entries = new Map();
  for (const item of list) {
    const n = (seen.get(item.name) ?? 0) + 1;
    seen.set(item.name, n);
    out.set(n > 1 ? `${item.name} (${n})` : item.name, JSON.stringify(value(item)));
  }
  return out;
}

export const READ: Record<string, (doc: any) => Entries> = {
  'build/data/districts.geojson': (doc) => numbered(
    doc.features.map((f: any) => ({ name: f.properties.name, geometry: f.geometry })),
    (f: any) => f.geometry,
  ),
  'data/cache/streets.json': (doc) => numbered(doc, ({ name, ...rest }: Named) => rest),
  'data/cache/shapes.json': (doc) => new Map([...new Set([...Object.keys(doc.shapes), ...Object.keys(doc.streets)])]
    .map((key) => [key, JSON.stringify([doc.shapes[key], doc.streets[key]])])),
};

export function moved(before: Entries, after: Entries): { added: string[], gone: string[], changed: string[] } {
  return {
    added: [...after.keys()].filter((key) => !before.has(key)),
    gone: [...before.keys()].filter((key) => !after.has(key)),
    changed: [...before.keys()].filter((key) => after.has(key) && after.get(key) !== before.get(key)),
  };
}

export function report(file: string, before: string, after: string, most = 12): string[] {
  if (before === after) return [`- \`${file}\`: the same, byte for byte`];
  const read = READ[file];
  const was = read(JSON.parse(before));
  const diff = moved(was, read(JSON.parse(after)));
  const lines = [`- \`${file}\`: differs, of ${was.size} before`];
  for (const [what, names] of Object.entries(diff)) {
    if (names.length) lines.push(`  - ${names.length} ${what}: ${names.slice(0, most).join(', ')}${names.length > most ? ', …' : ''}`);
  }
  if (lines.length === 1) lines.push('  - the same entries, written differently');
  return lines;
}
