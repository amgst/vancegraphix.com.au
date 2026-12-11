// Print shop catalogue + pricing helpers.
// The live catalogue is published from Admin → Print Shop to Firestore
// (collection `print_catalogue`). Until the first publish, or if Firestore is
// unreachable, the static file built by scripts/build-print-shop.mjs is used.
// Both hold retail (GST-inclusive) prices only.

import { collection, getDocs } from 'firebase/firestore';
import { db } from './firebase';
import type { CategoryContent, GroupContent } from '../data/printShopContent';

export const PRINT_CATALOGUE_COLLECTION = 'print_catalogue';

export type Size = [number, number];

export interface FinishingField {
  key: string;
  type: 'select' | 'number';
  options?: string[];
  default: string | number;
}

export interface FinishingPrice {
  small: { a: number; d: number };
  large?: { a: number; d: number };
  byOption?: { key: string; values: Record<string, number> };
  numeric?: { key: string; default: number; perUnit: number };
  /** Extra's total at each quantity relative to one item (setup charged once). Missing = scales with qty. */
  qf?: Record<string, number>;
}

export interface PrintFinishing {
  id: string;
  name: string;
  fields: FinishingField[];
  price: FinishingPrice | null;
}

export interface PriceSize {
  w: number;
  h: number;
  a: number;
  unit: Record<string, number>;
}

export interface PrintProduct {
  id: string;
  name: string;
  group: string;
  category: string;
  hublinkPath: string;
  min: Size | null;
  max: Size | null;
  sizes: PriceSize[];
  included: string[];
  finishings: PrintFinishing[];
  /** Ticking extra `when` also adds extra `add` with these fixed values (e.g. eyelets need hemmed edges). */
  requires?: { when: string; add: string; values: Record<string, string | number> }[];
}

export interface PrintGroup {
  slug: string;
  name: string;
  category: string;
  products: string[];
  content?: Partial<GroupContent>;
}

export interface PrintCategory {
  slug: string;
  name: string;
  groups: string[];
  content?: Partial<CategoryContent>;
}

export interface PrintCatalogue {
  generatedAt: string;
  pricesCapturedAt: string | null;
  currency: string;
  gstPercent: number;
  roundUpTo: number;
  quantities: number[];
  categories: PrintCategory[];
  groups: PrintGroup[];
  products: PrintProduct[];
  publishedAt?: string;
}

export type ExtraSelection = Record<string, Record<string, string | number>>;

export interface PrintConfig {
  width: number;
  height: number;
  quantity: number;
  extras: ExtraSelection; // finishing id -> field values
}

export interface PriceResult {
  total: number | null;
  unit: number | null;
  exGst: number | null;
  unpricedExtras: string[];
}

const DEFAULT_MIN: Size = [100, 100];
const DEFAULT_MAX: Size = [3000, 5000];

let cataloguePromise: Promise<PrintCatalogue> | null = null;

/** Reads the published catalogue: a `meta` doc plus one `cat_<slug>` doc of products per category. */
export const readPublishedCatalogue = async (): Promise<PrintCatalogue | null> => {
  const snap = await getDocs(collection(db, PRINT_CATALOGUE_COLLECTION));
  const meta = snap.docs.find((d) => d.id === 'meta')?.data();
  if (!meta) return null;
  const products = snap.docs
    .filter((d) => d.id.startsWith('cat_'))
    .flatMap((d) => (d.data().products as PrintProduct[]) || []);
  return { ...(meta as Omit<PrintCatalogue, 'products'>), products };
};

const fetchStaticCatalogue = async (): Promise<PrintCatalogue> => {
  const res = await fetch('/print-shop/catalogue.json');
  if (!res.ok) throw new Error(`Catalogue request failed (${res.status})`);
  return res.json();
};

export const loadPrintCatalogue = (): Promise<PrintCatalogue> => {
  if (!cataloguePromise) {
    cataloguePromise = (async () => {
      try {
        const live = await readPublishedCatalogue();
        if (live) return live;
      } catch (err) {
        console.warn('[print-shop] Live catalogue unavailable, using the built-in copy.', err);
      }
      return fetchStaticCatalogue();
    })().catch((err) => {
      cataloguePromise = null;
      throw err;
    });
  }
  return cataloguePromise;
};

export const sizeLimits = (product: PrintProduct): { min: Size; max: Size } => ({
  min: product.min ?? DEFAULT_MIN,
  max: product.max ?? DEFAULT_MAX,
});

/** Returns the size (possibly rotated) if it is within the product's limits. */
export const fitSize = (product: PrintProduct, w: number, h: number): Size | null => {
  const { min, max } = sizeLimits(product);
  const ok = (W: number, H: number) => W >= min[0] && H >= min[1] && W <= max[0] && H <= max[1];
  if (ok(w, h)) return [w, h];
  if (ok(h, w)) return [h, w];
  return null;
};

export const sizeError = (product: PrintProduct, w: number, h: number): string | null => {
  if (!w || !h || w <= 0 || h <= 0) return 'Enter a width and height.';
  if (fitSize(product, w, h)) return null;
  const { min, max } = sizeLimits(product);
  return `Size must be between ${min[0]} x ${min[1]} mm and ${max[0]} x ${max[1]} mm.`;
};

const roundUp = (n: number, step: number) => (step > 0 ? Math.ceil(n / step - 1e-9) * step : n);

/**
 * Total for any quantity from totals captured at a few quantities.
 * Linear between captured quantities (so 7 never costs more than 10); past the
 * last one it continues at the last step's per-item rate.
 */
const byQty = (points: { q: number; v: number }[], qty: number): number | null => {
  const pts = points.filter((p) => p.q > 0 && Number.isFinite(p.v)).sort((x, y) => x.q - y.q);
  if (!pts.length) return null;
  if (qty <= pts[0].q) return (pts[0].v * qty) / pts[0].q;
  for (let i = 0; i < pts.length - 1; i++) {
    const p = pts[i];
    const n = pts[i + 1];
    if (qty <= n.q) return p.v + ((n.v - p.v) * (qty - p.q)) / (n.q - p.q);
  }
  const last = pts[pts.length - 1];
  if (pts.length === 1) return (last.v * qty) / last.q;
  const prev = pts[pts.length - 2];
  const slope = (last.v - prev.v) / (last.q - prev.q);
  return last.v + (slope > 0 ? slope : last.v / last.q) * (qty - last.q);
};

/** Piecewise-linear interpolation of a value over area; extrapolates past the largest point. */
const byArea = (points: { a: number; v: number }[], area: number): number | null => {
  const pts = points.filter((p) => Number.isFinite(p.v)).sort((x, y) => x.a - y.a);
  if (!pts.length) return null;
  if (pts.length === 1) return pts[0].v * Math.max(1, area / pts[0].a);
  if (area <= pts[0].a) return pts[0].v;
  for (let i = 0; i < pts.length - 1; i++) {
    const p = pts[i];
    const q = pts[i + 1];
    if (area <= q.a) return p.v + ((q.v - p.v) * (area - p.a)) / (q.a - p.a);
  }
  const p = pts[pts.length - 2];
  const q = pts[pts.length - 1];
  const slope = (q.v - p.v) / (q.a - p.a);
  return slope > 0 ? q.v + slope * (area - q.a) : (q.v / q.a) * area;
};

const extraUnitPrice = (
  finishing: PrintFinishing,
  values: Record<string, string | number>,
  area: number
): number | null => {
  const price = finishing.price;
  if (!price) return null;
  // Extras captured at two sizes scale with area; with one size they are a flat per-item cost.
  let d = price.large
    ? byArea(
        [
          { a: price.small.a, v: price.small.d },
          { a: price.large.a, v: price.large.d },
        ],
        area
      ) ?? price.small.d
    : price.small.d;

  if (price.byOption) {
    const chosen = values[price.byOption.key];
    const optSmall = chosen != null ? price.byOption.values[String(chosen)] : undefined;
    if (optSmall != null) {
      d = price.small.d > 0 ? (d * optSmall) / price.small.d : optSmall + (d - price.small.d);
    }
  }
  if (price.numeric) {
    const count = Number(values[price.numeric.key] ?? price.numeric.default);
    if (Number.isFinite(count)) d += price.numeric.perUnit * (count - price.numeric.default);
  }
  return Math.max(0, d);
};

export const quotePrint = (cat: PrintCatalogue, product: PrintProduct, cfg: PrintConfig): PriceResult => {
  const fitted = fitSize(product, cfg.width, cfg.height);
  const qty = Math.max(1, Math.floor(cfg.quantity || 1));
  const unpricedExtras: string[] = [];
  const empty: PriceResult = { total: null, unit: null, exGst: null, unpricedExtras };
  if (!fitted || !product.sizes.length) return empty;

  const area = (fitted[0] * fitted[1]) / 1e6;
  const qtys = [...new Set(product.sizes.flatMap((s) => Object.keys(s.unit).map(Number)))];
  const basePoints = qtys
    .map((q) => ({
      q,
      v: byArea(
        product.sizes.filter((s) => s.unit[q] != null).map((s) => ({ a: (s.w * s.h) / 1e6, v: s.unit[q] * q })),
        area
      ),
    }))
    .filter((p): p is { q: number; v: number } => p.v != null);
  const base = byQty(basePoints, qty);
  if (base == null) return empty;

  let sum = base;
  for (const [id, values] of Object.entries(cfg.extras)) {
    const f = product.finishings.find((x) => x.id === id);
    if (!f) continue;
    const d = extraUnitPrice(f, values, area);
    if (d == null) {
      unpricedExtras.push(f.name);
      continue;
    }
    const qf = f.price?.qf;
    const factor = qf
      ? byQty(Object.entries(qf).map(([q, v]) => ({ q: Number(q), v })), qty) ?? qty
      : qty;
    sum += d * factor;
  }

  const total = roundUp(sum, cat.roundUpTo);
  return {
    total,
    unit: total / qty,
    exGst: total / (1 + cat.gstPercent / 100),
    unpricedExtras,
  };
};

export const quantityBreaks = (cat: PrintCatalogue, product: PrintProduct, cfg: PrintConfig) =>
  cat.quantities.map((q) => ({ quantity: q, ...quotePrint(cat, product, { ...cfg, quantity: q }) }));

/** Lowest qty-1 price in a group at a reference size (A3, or the smallest allowed size). */
export const groupFromPrice = (cat: PrintCatalogue, group: PrintGroup, ref: Size = [297, 420]): number | null => {
  let best: number | null = null;
  for (const id of group.products) {
    const p = cat.products.find((x) => x.id === id);
    if (!p) continue;
    const size = fitSize(p, ref[0], ref[1]) ?? sizeLimits(p).min;
    const { total } = quotePrint(cat, p, { width: size[0], height: size[1], quantity: 1, extras: {} });
    if (total != null && (best == null || total < best)) best = total;
  }
  return best;
};

export const defaultExtraValues = (f: PrintFinishing): Record<string, string | number> =>
  Object.fromEntries(f.fields.map((field) => [field.key, field.default]));

export const formatMoney = (n: number | null | undefined) =>
  n == null ? '' : n.toLocaleString('en-AU', { style: 'currency', currency: 'AUD' });

/** Lines staff copy into Hublink when placing the order. */
export const buildPrintSpec = (product: PrintProduct, cfg: PrintConfig): string[] => {
  const lines = [
    `Wide Format: ${product.hublinkPath}`,
    `Final trim size: ${cfg.width} x ${cfg.height} mm`,
    `Quantity: ${cfg.quantity}`,
  ];
  if (product.included.length) lines.push(`Included: ${product.included.join(', ')}`);
  for (const [id, values] of Object.entries(cfg.extras)) {
    const f = product.finishings.find((x) => x.id === id);
    if (!f) continue;
    const detail = Object.entries(values)
      .map(([k, v]) => `${k}: ${v}`)
      .join(', ');
    lines.push(`Extra: ${f.name}${detail ? ` (${detail})` : ''}`);
  }
  return lines;
};
