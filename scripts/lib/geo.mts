import type { Position } from '../../types/game.ts';
import type { Polygonal } from '../../types/data.ts';

type Bbox = [number, number, number, number];

const M_PER_DEG_LAT = 111320;
const LAT0 = 55.6;
const LON_SCALE = Math.cos((LAT0 * Math.PI) / 180);

export function distance(a: Position, b: Position): number {
  const dx = (a[0] - b[0]) * M_PER_DEG_LAT * LON_SCALE;
  const dy = (a[1] - b[1]) * M_PER_DEG_LAT;
  return Math.hypot(dx, dy);
}

export function lineLength(coords: Position[]): number {
  let sum = 0;
  for (let i = 1; i < coords.length; i++) sum += distance(coords[i - 1], coords[i]);
  return sum;
}

export function bboxOf(coords: Position[]): Bbox {
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const [x, y] of coords) {
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  return [minX, minY, maxX, maxY];
}

export function bboxGap(a: Bbox, b: Bbox): number {
  const dx = Math.max(0, Math.max(a[0] - b[2], b[0] - a[2])) * M_PER_DEG_LAT * LON_SCALE;
  const dy = Math.max(0, Math.max(a[1] - b[3], b[1] - a[3])) * M_PER_DEG_LAT;
  return Math.hypot(dx, dy);
}

function bboxContains(bb: Bbox, [x, y]: Position): boolean {
  return x >= bb[0] && x <= bb[2] && y >= bb[1] && y <= bb[3];
}

function crossings(ring: Position[], x: number, y: number): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [xi, yi] = ring[i];
    const [xj, yj] = ring[j];
    if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

function pointInGeometry(geometry: Polygonal, point: Position): boolean {
  const [x, y] = point;
  const polys = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  for (const rings of polys) {
    let inside = false;
    for (const ring of rings) if (crossings(ring, x, y)) inside = !inside;
    if (inside) return true;
  }
  return false;
}

export class PolygonIndex<F extends { geometry: Polygonal }> {
  declare entries: { feature: F, bbox: Bbox }[];

  constructor(features: F[]) {
    this.entries = features.map((f) => ({
      feature: f,
      bbox: bboxOf(flatCoords(f.geometry)),
    }));
  }

  find(point: Position): F | null {
    for (const e of this.entries) {
      if (!bboxContains(e.bbox, point)) continue;
      if (pointInGeometry(e.feature.geometry, point)) return e.feature;
    }
    return null;
  }
}

export function flatCoords(geometry: Polygonal): Position[] {
  const out: Position[] = [];
  const polys = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  for (const rings of polys) for (const ring of rings) for (const c of ring) out.push(c);
  return out;
}

export function representativePoint(lines: Position[][]): Position | null {
  let sx = 0, sy = 0, sw = 0;
  for (const coords of lines) {
    for (let i = 0; i < coords.length; i++) {
      const prev = coords[i - 1];
      const next = coords[i + 1];
      const w = (prev ? distance(prev, coords[i]) : 0) + (next ? distance(coords[i], next) : 0);
      const weight = w || 1;
      sx += coords[i][0] * weight;
      sy += coords[i][1] * weight;
      sw += weight;
    }
  }
  if (!sw) return null;
  const centre: Position = [sx / sw, sy / sw];

  let best: Position | null = null, bestD = Infinity;
  for (const coords of lines) {
    for (const c of coords) {
      const d = distance(c, centre);
      if (d < bestD) { bestD = d; best = c; }
    }
  }
  return best;
}

export function interiorPoint(geometry: Polygonal): Position {
  const coords = flatCoords(geometry);
  const [minX, minY, maxX, maxY] = bboxOf(coords);

  const polys = geometry.type === 'Polygon' ? [geometry.coordinates] : geometry.coordinates;
  let outer: Position[] = null!, outerLen = -1;
  for (const rings of polys) {
    if (rings[0] && rings[0].length > outerLen) { outerLen = rings[0].length; outer = rings[0]; }
  }
  let cx = 0, cy = 0, a2 = 0;
  for (let i = 0, j = outer.length - 1; i < outer.length; j = i++) {
    const cross = outer[j][0] * outer[i][1] - outer[i][0] * outer[j][1];
    a2 += cross;
    cx += (outer[j][0] + outer[i][0]) * cross;
    cy += (outer[j][1] + outer[i][1]) * cross;
  }
  const centroid: Position = a2 ? [cx / (3 * a2), cy / (3 * a2)] : [(minX + maxX) / 2, (minY + maxY) / 2];
  if (pointInGeometry(geometry, centroid)) return centroid;

  const STEPS = 32;
  let best: Position | null = null, bestD = Infinity;
  for (let i = 1; i < STEPS; i++) {
    for (let j = 1; j < STEPS; j++) {
      const p: Position = [minX + ((maxX - minX) * i) / STEPS, minY + ((maxY - minY) * j) / STEPS];
      if (!pointInGeometry(geometry, p)) continue;
      const d = distance(p, centroid);
      if (d < bestD) { bestD = d; best = p; }
    }
  }
  return best ?? centroid;
}

export function clusterByGap(boxes: Bbox[], gapM: number): number[][] {
  const parent = boxes.map((_, i) => i);
  const find = (i: number): number => { while (parent[i] !== i) { parent[i] = parent[parent[i]]; i = parent[i]; } return i; };
  for (let i = 0; i < boxes.length; i++) {
    for (let j = i + 1; j < boxes.length; j++) {
      if (bboxGap(boxes[i], boxes[j]) <= gapM) {
        const ra = find(i), rb = find(j);
        if (ra !== rb) parent[ra] = rb;
      }
    }
  }
  const groups = new Map<number, number[]>();
  for (let i = 0; i < boxes.length; i++) {
    const r = find(i);
    if (!groups.has(r)) groups.set(r, []);
    groups.get(r)!.push(i);
  }
  return [...groups.values()];
}

function signedArea(ring: Position[]): number {
  let a2 = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) a2 += ring[j][0] * ring[i][1] - ring[i][0] * ring[j][1];
  return a2 / 2;
}

export function dissolve(geometries: Polygonal[]): Polygonal {
  const key = ([x, y]: Position): string => `${x.toFixed(7)},${y.toFixed(7)}`;
  const edges = new Map<string, [Position, Position]>();
  for (const g of geometries) {
    for (const rings of g.type === 'Polygon' ? [g.coordinates] : g.coordinates) {
      rings.forEach((ring, i) => {
        const outer = i === 0;
        const r = (signedArea(ring) > 0) === outer ? ring : [...ring].reverse();
        for (let k = 1; k < r.length; k++) {
          const a = key(r[k - 1]);
          const b = key(r[k]);
          if (a === b) continue;
          if (edges.has(`${b}>${a}`)) edges.delete(`${b}>${a}`);
          else edges.set(`${a}>${b}`, [r[k - 1], r[k]]);
        }
      });
    }
  }
  const out = new Map<string, { from: Position, to: Position[] }>();
  for (const [a, b] of edges.values()) {
    if (!out.has(key(a))) out.set(key(a), { from: a, to: [] });
    out.get(key(a))!.to.push(b);
  }
  const rings: Position[][] = [];
  while (out.size) {
    const [start, { from }] = out.entries().next().value!;
    const ring = [from];
    let at = start;
    while (out.has(at)) {
      const step = out.get(at)!;
      const b = step.to.pop()!;
      if (!step.to.length) out.delete(at);
      ring.push(b);
      at = key(b);
      if (at === start) break;
    }
    if (at === start && ring.length >= 4) rings.push(ring);
  }
  const outers = rings.filter((r) => signedArea(r) > 0).map((r) => [r]);
  for (const hole of rings.filter((r) => signedArea(r) < 0)) {
    const [x, y] = hole[0];
    const home = outers
      .filter(([o]) => crossings(o, x, y))
      .sort((a, b) => signedArea(a[0]) - signedArea(b[0]))[0];
    home?.push(hole);
  }
  if (outers.length === 1) return { type: 'Polygon', coordinates: outers[0] };
  return { type: 'MultiPolygon', coordinates: outers };
}

export function roundPoint([x, y]: Position): Position {
  return [Number(x.toFixed(5)), Number(y.toFixed(5))];
}
