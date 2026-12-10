// Shared by the admin Print Shop page (browser) and scripts/build-print-shop.mjs (Node).
//
// buildCostModel: Hublink captures -> cost model (trade cost, ex GST). Private.
// applyPricing:   cost model + admin config -> public catalogue (retail, inc GST).

export const DEFAULT_CATEGORY_ORDER = ['outdoor-banner', 'rigid-media', 'large-adhesives', 'stickers', 'roll-media'];
export const DEFAULT_SKIP_FINISHING = '^(artFIX|Resize|Tiling|Deliver on a Pallet|Flute Direction|zzz)';

export const DEFAULT_PRINT_CONFIG = {
  gstPercent: 10,
  defaultMarkupPercent: 60,
  categoryMarkup: {},
  productMarkup: {},
  roundUpTo: 0.5,
  hidden: { categories: [], groups: [], products: [] },
  categoryOrder: [],
  groupOrder: {},
  categoryContent: {},
  groupContent: {},
};

export const slugify = (s) =>
  String(s).toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

const r4 = (n) => Math.round(n * 10000) / 10000;
const finite = (n) => typeof n === 'number' && Number.isFinite(n);

/**
 * @param {Record<string, any>} raw   `endpoints` object of hublink-catalogue-raw.json
 * @param {any} captured              hublink-wf-prices.json, or null
 * @param {string} [skipPattern]
 */
/**
 * Hublink sometimes refuses a size inside the limits it reports (e.g. magnets: max 1200x950,
 * but 1189x841 is rejected). When that happens, only offer up to the largest size it accepted.
 */
const safeMax = (cap) => {
  if (!cap.rejected?.length) return cap.max;
  const best = [...cap.sizes].sort((x, y) => y.w * y.h - x.w * x.h)[0];
  const [long, short] = [Math.max(best.w, best.h), Math.min(best.w, best.h)];
  return cap.max[0] >= cap.max[1] ? [long, short] : [short, long];
};

export function buildCostModel(raw, captured, skipPattern = DEFAULT_SKIP_FINISHING) {
  const wfProducts = raw?.['WideFormat/Products']?.body?.Items;
  const wfFinishings = raw?.['WideFormat/Finishings']?.body?.Items;
  if (!Array.isArray(wfProducts) || !Array.isArray(wfFinishings)) {
    throw new Error('This is not a Hublink catalogue file (WideFormat lists missing).');
  }
  const finName = Object.fromEntries(wfFinishings.map((f) => [f.Id, f.Name]));
  const skip = new RegExp(skipPattern || '^$', 'i');

  const categories = [];
  const groups = [];
  const products = [];
  const catIndex = new Map();
  const groupIndex = new Map();
  const usedSlugs = new Set();

  for (const p of wfProducts) {
    const catName = p.ProductCategory.Name;
    if (!catIndex.has(catName)) {
      const c = { slug: slugify(catName), name: catName, groups: [] };
      catIndex.set(catName, c);
      categories.push(c);
    }
    const cat = catIndex.get(catName);

    if (!groupIndex.has(p.ProductGroup.Id)) {
      let slug = slugify(p.ProductGroup.Name);
      if (usedSlugs.has(slug)) slug = `${slug}-${cat.slug}`;
      usedSlugs.add(slug);
      const g = { slug, name: p.ProductGroup.Name, category: cat.slug, products: [] };
      groupIndex.set(p.ProductGroup.Id, g);
      groups.push(g);
      cat.groups.push(slug);
    }
    const group = groupIndex.get(p.ProductGroup.Id);

    const cap = captured?.products?.[p.Id];
    const capOk = cap && !cap.error && Array.isArray(cap.sizes) && cap.sizes.length;
    const groupFin = captured?.finishings?.[p.ProductGroup.Id] || {};

    const sizes = capOk
      ? cap.sizes
          .map((s) => {
            const unit = {};
            for (const [q, total] of Object.entries(s.totals || {})) {
              if (finite(total) && Number(q) > 0) unit[q] = r4(total / Number(q));
            }
            return { w: s.w, h: s.h, a: r4((s.w * s.h) / 1e6), unit };
          })
          .filter((s) => Object.keys(s.unit).length)
          .sort((a, b) => a.a - b.a)
      : [];

    const finishings = [];
    for (const f of p.OptionalFinishing?.Items || []) {
      const name = finName[f.Id] || '';
      if (!name || skip.test(name)) continue;
      const opts = f.Options || {};
      const cfg = f.Config || {};
      const fields = [];
      let unsupported = false;
      for (const key of new Set([...Object.keys(cfg), ...Object.keys(opts)])) {
        if ((opts[key] || []).length > 1) fields.push({ key, type: 'select', options: opts[key], default: cfg[key] ?? opts[key][0] });
        else if (/^\d+$/.test(String(cfg[key] ?? ''))) fields.push({ key, type: 'number', default: Number(cfg[key]) });
        else unsupported = true;
      }
      if (unsupported) continue;

      const fc = groupFin[f.Id];
      let price = null;
      if (fc && !fc.error && finite(fc.small?.delta)) {
        price = { small: { a: r4((fc.small.w * fc.small.h) / 1e6), d: r4(fc.small.delta) } };
        // How the extra's total grows with quantity, relative to one item (unitless, so markup leaves it alone).
        // e.g. {1:1, 10:4.2} means ten items cost 4.2x the one-item extra (setup charged once).
        const d1 = fc.small.delta;
        if (d1 > 0.01 && fc.small.deltas) {
          const qf = {};
          for (const [q, d] of Object.entries(fc.small.deltas)) if (finite(d) && Number(q) > 0) qf[q] = r4(Math.max(0, d) / d1);
          if (Object.keys(qf).length > 1) price.qf = qf;
        }
        if (fc.large && finite(fc.large.delta)) price.large = { a: r4((fc.large.w * fc.large.h) / 1e6), d: r4(fc.large.delta) };
        if (fc.byOption) {
          const values = {};
          for (const [k, v] of Object.entries(fc.byOption.values || {})) if (finite(v)) values[k] = r4(v);
          price.byOption = { key: fc.byOption.key, values };
        }
        if (fc.numeric && finite(fc.numeric.perUnit)) {
          price.numeric = { key: fc.numeric.key, default: fc.numeric.default, perUnit: r4(fc.numeric.perUnit) };
        }
      }
      finishings.push({ id: f.Id, name, fields, price });
    }

    products.push({
      id: p.Id,
      name: p.Name,
      group: group.slug,
      category: cat.slug,
      hublinkPath: `${catName} > ${p.ProductGroup.Name} > ${p.Name}`,
      min: capOk && cap.min?.[0] ? cap.min : null,
      max: capOk && cap.max?.[0] ? safeMax(cap) : null,
      sizes,
      included: (p.IncludedFinishing?.Items || []).map((f) => finName[f.Id]).filter(Boolean),
      finishings,
    });
    group.products.push(p.Id);
  }

  return {
    builtAt: new Date().toISOString(),
    pricesCapturedAt: captured?.finishedAt || captured?.startedAt || null,
    testCapture: !!captured?.test,
    quantities: captured?.quantities || [1, 2, 5, 10, 25],
    categories,
    groups,
    products,
  };
}

export const markupFor = (config, product) =>
  config.productMarkup?.[product.id] ?? config.categoryMarkup?.[product.category] ?? config.defaultMarkupPercent ?? 60;

const scaleProduct = (p, mult) => ({
  ...p,
  sizes: p.sizes.map((s) => ({
    ...s,
    unit: Object.fromEntries(Object.entries(s.unit).map(([q, v]) => [q, r4(v * mult)])),
  })),
  finishings: p.finishings.map((f) => {
    if (!f.price) return f;
    const price = { small: { ...f.price.small, d: r4(f.price.small.d * mult) } };
    if (f.price.qf) price.qf = f.price.qf;
    if (f.price.large) price.large = { ...f.price.large, d: r4(f.price.large.d * mult) };
    if (f.price.byOption) {
      price.byOption = {
        key: f.price.byOption.key,
        values: Object.fromEntries(Object.entries(f.price.byOption.values).map(([k, v]) => [k, r4(v * mult)])),
      };
    }
    if (f.price.numeric) price.numeric = { ...f.price.numeric, perUnit: r4(f.price.numeric.perUnit * mult) };
    return { ...f, price };
  }),
});

const orderBy = (items, order, key) => {
  const rank = (x) => {
    const i = (order || []).indexOf(x[key]);
    return i === -1 ? Number.MAX_SAFE_INTEGER : i;
  };
  return items
    .map((x, i) => ({ x, i }))
    .sort((a, b) => rank(a.x) - rank(b.x) || a.i - b.i)
    .map(({ x }) => x);
};

/**
 * @param {any} costModel
 * @param {any} config      admin settings (see DEFAULT_PRINT_CONFIG)
 * @param {{categories?: Record<string, any>, groups?: Record<string, any>}} [content] resolved page content to attach
 */
export function applyPricing(costModel, config, content = {}) {
  const cfg = { ...DEFAULT_PRINT_CONFIG, ...config };
  const gst = 1 + (cfg.gstPercent ?? 10) / 100;
  const hidden = {
    categories: new Set(cfg.hidden?.categories || []),
    groups: new Set(cfg.hidden?.groups || []),
    products: new Set(cfg.hidden?.products || []),
  };

  const products = costModel.products
    .filter((p) => !hidden.products.has(p.id) && !hidden.groups.has(p.group) && !hidden.categories.has(p.category))
    .map((p) => scaleProduct(p, (1 + markupFor(cfg, p) / 100) * gst));
  const visibleIds = new Set(products.map((p) => p.id));

  const groups = costModel.groups
    .map((g) => ({ ...g, products: g.products.filter((id) => visibleIds.has(id)) }))
    .filter((g) => g.products.length);
  const groupSlugs = new Set(groups.map((g) => g.slug));

  const categoryOrder = cfg.categoryOrder?.length ? cfg.categoryOrder : DEFAULT_CATEGORY_ORDER;
  const categories = orderBy(
    costModel.categories
      .filter((c) => !hidden.categories.has(c.slug))
      .map((c) => ({
        ...c,
        groups: orderBy(
          c.groups.filter((s) => groupSlugs.has(s)).map((slug) => ({ slug })),
          cfg.groupOrder?.[c.slug],
          'slug'
        ).map((x) => x.slug),
        ...(content.categories?.[c.slug] ? { content: content.categories[c.slug] } : {}),
      }))
      .filter((c) => c.groups.length),
    categoryOrder,
    'slug'
  );

  return {
    generatedAt: new Date().toISOString(),
    pricesCapturedAt: costModel.pricesCapturedAt || null,
    currency: 'AUD',
    gstPercent: cfg.gstPercent ?? 10,
    roundUpTo: cfg.roundUpTo ?? 0.5,
    quantities: costModel.quantities,
    categories,
    groups: groups.map((g) => (content.groups?.[g.slug] ? { ...g, content: content.groups[g.slug] } : g)),
    products,
  };
}
