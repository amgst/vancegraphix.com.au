// Admin-side storage for the print shop.
//
//   print_costs/{meta, cat_<slug>}      PRIVATE  trade costs (ex GST) from Hublink imports
//   print_shop_config/main              PRIVATE  markup, rounding, visibility, order, content
//   print_catalogue/{meta, cat_<slug>}  PUBLIC   retail catalogue the website reads
//
// Private collections fall under the "signed-in only" Firestore rule; only
// print_catalogue is publicly readable.

import { collection, doc, getDoc, getDocs, setDoc, writeBatch } from 'firebase/firestore';
import { db } from './firebase';
import {
  applyPricing,
  buildCostModel,
  DEFAULT_PRINT_CONFIG,
  DEFAULT_SKIP_FINISHING,
} from './printShopTransform.js';
import { PRINT_CATALOGUE_COLLECTION, PrintCatalogue, PrintCategory, PrintGroup, PrintProduct } from './printShop';
import { CategoryContent, getCategoryContent, getGroupContent, GroupContent } from '../data/printShopContent';

const COSTS = 'print_costs';
const CONFIG_DOC = doc(db, 'print_shop_config', 'main');
const MAX_DOC_BYTES = 900 * 1024;

export interface CostModel {
  builtAt: string;
  importedAt?: string;
  pricesCapturedAt: string | null;
  testCapture: boolean;
  quantities: number[];
  categories: PrintCategory[];
  groups: PrintGroup[];
  products: PrintProduct[]; // prices here are trade cost ex GST
}

export interface PrintShopConfig {
  gstPercent: number;
  defaultMarkupPercent: number;
  categoryMarkup: Record<string, number>;
  productMarkup: Record<string, number>;
  roundUpTo: number;
  hidden: { categories: string[]; groups: string[]; products: string[] };
  categoryOrder: string[];
  groupOrder: Record<string, string[]>;
  categoryContent: Record<string, Partial<CategoryContent>>;
  groupContent: Record<string, Partial<GroupContent>>;
  updatedAt?: string;
  publishedAt?: string;
}

/** Firestore rejects `undefined`; JSON round-trip drops it. */
const clean = <T,>(value: T): T => JSON.parse(JSON.stringify(value));

const checkSize = (label: string, value: unknown) => {
  const bytes = new Blob([JSON.stringify(value)]).size;
  if (bytes > MAX_DOC_BYTES) throw new Error(`${label} is too large to save (${Math.round(bytes / 1024)} KB).`);
};

const writeSplit = async (
  collectionName: string,
  meta: Record<string, unknown>,
  productsByCategory: Record<string, PrintProduct[]>
) => {
  const existing = await getDocs(collection(db, collectionName));
  const batch = writeBatch(db);
  const keep = new Set(['meta']);
  checkSize('Catalogue summary', meta);
  batch.set(doc(db, collectionName, 'meta'), clean(meta));
  for (const [slug, products] of Object.entries(productsByCategory)) {
    const id = `cat_${slug}`;
    keep.add(id);
    const data = clean({ category: slug, products });
    checkSize(`Category ${slug}`, data);
    batch.set(doc(db, collectionName, id), data);
  }
  existing.docs.filter((d) => !keep.has(d.id)).forEach((d) => batch.delete(d.ref));
  await batch.commit();
};

const byCategory = (products: PrintProduct[]) =>
  products.reduce<Record<string, PrintProduct[]>>((acc, p) => {
    (acc[p.category] ||= []).push(p);
    return acc;
  }, {});

// ---------- Import ----------

export const parseHublinkFiles = async (catalogueFile: File, pricesFile?: File | null): Promise<CostModel> => {
  let raw: any;
  try {
    raw = JSON.parse(await catalogueFile.text());
  } catch {
    throw new Error(`${catalogueFile.name} is not valid JSON.`);
  }
  let prices: any = null;
  if (pricesFile) {
    try {
      prices = JSON.parse(await pricesFile.text());
    } catch {
      throw new Error(`${pricesFile.name} is not valid JSON.`);
    }
    if (!prices?.products || !prices?.finishings) throw new Error(`${pricesFile.name} is not a Hublink price capture.`);
  }
  return buildCostModel(raw?.endpoints ?? raw, prices, DEFAULT_SKIP_FINISHING) as CostModel;
};

export const loadCostModel = async (): Promise<CostModel | null> => {
  const snap = await getDocs(collection(db, COSTS));
  const meta = snap.docs.find((d) => d.id === 'meta')?.data();
  if (!meta) return null;
  const products = snap.docs.filter((d) => d.id.startsWith('cat_')).flatMap((d) => (d.data().products as PrintProduct[]) || []);
  return { ...(meta as Omit<CostModel, 'products'>), products };
};

export const saveCostModel = async (model: CostModel): Promise<CostModel> => {
  const importedAt = new Date().toISOString();
  const { products, ...meta } = model;
  await writeSplit(COSTS, { ...meta, importedAt }, byCategory(products));
  return { ...model, importedAt };
};

/** Compares the qty-1 cost at each product's smallest captured size. */
export const compareCostModels = (current: CostModel | null, next: CostModel) => {
  const before = new Map((current?.products || []).map((p) => [p.id, p] as const));
  const after = new Set(next.products.map((p) => p.id));
  const added = next.products.filter((p) => !before.has(p.id));
  const removed = (current?.products || []).filter((p) => !after.has(p.id));
  const changes: { product: PrintProduct; from: number; to: number; pct: number }[] = [];
  for (const p of next.products) {
    const old = before.get(p.id);
    const a = old?.sizes[0]?.unit['1'];
    const s = p.sizes.find((x) => x.w === old?.sizes[0]?.w && x.h === old?.sizes[0]?.h);
    const b = s?.unit['1'];
    if (a && b && Math.abs(b - a) > 0.005) changes.push({ product: p, from: a, to: b, pct: ((b - a) / a) * 100 });
  }
  changes.sort((x, y) => Math.abs(y.pct) - Math.abs(x.pct));
  return { added, removed, changes, priced: next.products.filter((p) => p.sizes.length).length };
};

// ---------- Settings ----------

export const loadPrintConfig = async (): Promise<PrintShopConfig> => {
  const snap = await getDoc(CONFIG_DOC);
  const data = (snap.exists() ? snap.data() : {}) as Partial<PrintShopConfig>;
  return {
    ...(DEFAULT_PRINT_CONFIG as PrintShopConfig),
    ...data,
    hidden: { categories: [], groups: [], products: [], ...(data.hidden || {}) },
  };
};

export const savePrintConfig = async (config: PrintShopConfig): Promise<PrintShopConfig> => {
  const next = { ...config, updatedAt: new Date().toISOString() };
  await setDoc(CONFIG_DOC, clean(next));
  return next;
};

// ---------- Publish ----------

export const buildPublicCatalogue = (model: CostModel, config: PrintShopConfig): PrintCatalogue => {
  const categories: Record<string, CategoryContent> = {};
  const groups: Record<string, GroupContent> = {};
  for (const c of model.categories) {
    categories[c.slug] = getCategoryContent(c.slug, c.name, config.categoryContent[c.slug]);
  }
  for (const g of model.groups) {
    groups[g.slug] = getGroupContent(g.slug, g.name, g.category, config.groupContent[g.slug], config.categoryContent[g.category]);
  }
  return applyPricing(model, config, { categories, groups }) as PrintCatalogue;
};

export const publishPrintCatalogue = async (model: CostModel, config: PrintShopConfig) => {
  const catalogue = buildPublicCatalogue(model, config);
  const publishedAt = new Date().toISOString();
  const { products, ...meta } = catalogue;
  await writeSplit(PRINT_CATALOGUE_COLLECTION, { ...meta, publishedAt }, byCategory(products));
  const saved: PrintShopConfig = { ...config, publishedAt, updatedAt: publishedAt };
  await setDoc(CONFIG_DOC, clean(saved));
  return { catalogue: { ...catalogue, publishedAt }, config: saved };
};

/** True when settings or costs changed after the last publish. */
export const hasUnpublishedChanges = (config: PrintShopConfig, model: CostModel | null) => {
  if (!config.publishedAt) return !!model;
  return (config.updatedAt ?? '') > config.publishedAt || (model?.importedAt ?? '') > config.publishedAt;
};
