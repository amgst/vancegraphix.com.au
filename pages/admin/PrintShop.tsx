import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  AlertTriangle, ArrowDown, ArrowUp, CheckCircle2, ExternalLink, Eye, EyeOff, FileJson, ImagePlus, Loader2,
  Percent, Rocket, RotateCcw, Save, Search, Trash2, Upload,
} from 'lucide-react';
import AdminLayout from '../../components/admin/AdminLayout';
import {
  CostModel, PrintShopConfig, compareCostModels, hasUnpublishedChanges, loadCostModel, loadPrintConfig,
  parseHublinkFiles, publishPrintCatalogue, saveCostModel, savePrintConfig,
} from '../../lib/printShopAdmin';
import { DEFAULT_CATEGORY_ORDER, markupFor } from '../../lib/printShopTransform.js';
import { PrintCatalogue, PrintGroup, PrintProduct, fitSize, formatMoney, quotePrint, sizeLimits } from '../../lib/printShop';
import { SizePreset, getCategoryContent, getGroupContent, imageSrc } from '../../data/printShopContent';
import { uploadImage } from '../../lib/imageUploadService';

type Tab = 'overview' | 'import' | 'pricing' | 'products';
type Update = (fn: (c: PrintShopConfig) => PrintShopConfig) => void;

const card = 'bg-white rounded-xl border border-gray-200 shadow-sm';
const input = 'w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 outline-none text-sm';
const label = 'block text-sm font-medium text-gray-700 mb-1';
const fmtDate = (iso?: string | null) => (iso ? new Date(iso).toLocaleString('en-AU', { dateStyle: 'medium', timeStyle: 'short' }) : 'Never');

const orderSlugs = (slugs: string[], order?: string[]) => {
  const rank = (s: string) => {
    const i = (order || []).indexOf(s);
    return i === -1 ? Number.MAX_SAFE_INTEGER : i;
  };
  return slugs.map((s, i) => ({ s, i })).sort((a, b) => rank(a.s) - rank(b.s) || a.i - b.i).map((x) => x.s);
};
const move = (list: string[], index: number, dir: -1 | 1) => {
  const next = [...list];
  const j = index + dir;
  if (j < 0 || j >= next.length) return next;
  [next[index], next[j]] = [next[j], next[index]];
  return next;
};
const toggleIn = (list: string[], value: string) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);

/** Reference price (A3 or the smallest allowed size, qty 1) for cost/retail previews. */
const referencePrice = (model: CostModel, config: PrintShopConfig, product: PrintProduct) => {
  const size = fitSize(product, 297, 420) ?? sizeLimits(product).min;
  const costCat = { roundUpTo: 0, gstPercent: config.gstPercent, quantities: model.quantities } as PrintCatalogue;
  const cost = quotePrint(costCat, product, { width: size[0], height: size[1], quantity: 1, extras: {} }).total;
  if (cost == null) return null;
  const markup = markupFor(config, product);
  const raw = cost * (1 + markup / 100) * (1 + config.gstPercent / 100);
  const step = config.roundUpTo;
  const retail = step > 0 ? Math.ceil(raw / step - 1e-9) * step : raw;
  const exGst = retail / (1 + config.gstPercent / 100);
  return { size, cost, retail, markup, margin: exGst > 0 ? ((exGst - cost) / exGst) * 100 : 0 };
};

// ---------------------------------------------------------------------------

const AdminPrintShop: React.FC = () => {
  const [model, setModel] = useState<CostModel | null>(null);
  const [config, setConfig] = useState<PrintShopConfig | null>(null);
  const [savedJson, setSavedJson] = useState('');
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('overview');
  const [busy, setBusy] = useState<'save' | 'publish' | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    Promise.all([loadCostModel(), loadPrintConfig()])
      .then(([m, c]) => {
        setModel(m);
        setConfig(c);
        setSavedJson(JSON.stringify(c));
        if (!m) setTab('import');
      })
      .catch((e) => {
        console.error(e);
        setLoadError('Could not load print shop data. Check your connection and that you are signed in.');
      })
      .finally(() => setLoading(false));
  }, []);

  const dirty = !!config && JSON.stringify(config) !== savedJson;
  const update: Update = (fn) => setConfig((c) => (c ? fn(c) : c));

  const flash = (ok: boolean, text: string) => {
    setMessage({ ok, text });
    window.setTimeout(() => setMessage(null), 6000);
  };

  const save = async () => {
    if (!config) return;
    setBusy('save');
    try {
      const saved = await savePrintConfig(config);
      setConfig(saved);
      setSavedJson(JSON.stringify(saved));
      flash(true, 'Settings saved. Publish to update the website.');
    } catch (e: any) {
      flash(false, e?.message || 'Could not save settings.');
    } finally {
      setBusy(null);
    }
  };

  const publish = async () => {
    if (!config || !model) return;
    if (model.testCapture && !window.confirm('The imported prices are from a TEST capture (only a few products). Publish anyway?')) return;
    setBusy('publish');
    try {
      const { catalogue, config: saved } = await publishPrintCatalogue(model, config);
      setConfig(saved);
      setSavedJson(JSON.stringify(saved));
      flash(true, `Published ${catalogue.products.length} products in ${catalogue.groups.length} product pages.`);
    } catch (e: any) {
      console.error(e);
      flash(false, e?.message || 'Publishing failed.');
    } finally {
      setBusy(null);
    }
  };

  if (loading) {
    return (
      <AdminLayout>
        <div className="flex justify-center items-center h-64"><Loader2 className="animate-spin text-slate-900" size={32} /></div>
      </AdminLayout>
    );
  }
  if (loadError || !config) {
    return <AdminLayout><p className="text-red-600">{loadError}</p></AdminLayout>;
  }

  const unpublished = hasUnpublishedChanges(config, model) || dirty;

  return (
    <AdminLayout>
      <div className="flex flex-col md:flex-row md:items-end md:justify-between gap-4 mb-6">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Print Shop</h1>
          <p className="text-gray-500">Products, prices and content for the online print shop.</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {unpublished && model && (
            <span className="text-xs font-medium px-2.5 py-1 rounded-full bg-amber-100 text-amber-800">Unpublished changes</span>
          )}
          <Link to="/print-shop" target="_blank" className="inline-flex items-center gap-1.5 px-3 py-2 text-sm rounded-lg border border-gray-300 hover:bg-gray-50">
            View shop <ExternalLink size={14} />
          </Link>
          <button onClick={save} disabled={!dirty || !!busy} className="inline-flex items-center gap-1.5 px-3 py-2 text-sm rounded-lg border border-gray-300 hover:bg-gray-50 disabled:opacity-40">
            {busy === 'save' ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Save
          </button>
          <button onClick={publish} disabled={!model || !!busy} className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-40">
            {busy === 'publish' ? <Loader2 size={14} className="animate-spin" /> : <Rocket size={14} />} Publish to website
          </button>
        </div>
      </div>

      {message && (
        <div className={`mb-6 px-4 py-3 rounded-lg text-sm flex items-center gap-2 ${message.ok ? 'bg-green-50 text-green-800' : 'bg-red-50 text-red-700'}`}>
          {message.ok ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />} {message.text}
        </div>
      )}

      <div className="flex gap-1 border-b border-gray-200 mb-6 overflow-x-auto">
        {([
          ['overview', 'Overview'],
          ['import', 'Import prices'],
          ['pricing', 'Pricing'],
          ['products', 'Products & content'],
        ] as [Tab, string][]).map(([id, text]) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            disabled={!model && id !== 'import' && id !== 'overview'}
            className={`px-4 py-2.5 text-sm font-medium whitespace-nowrap border-b-2 -mb-px disabled:opacity-40 ${
              tab === id ? 'border-slate-900 text-slate-900' : 'border-transparent text-gray-500 hover:text-slate-900'
            }`}
          >
            {text}
          </button>
        ))}
      </div>

      {tab === 'overview' && <OverviewTab model={model} config={config} unpublished={unpublished} goImport={() => setTab('import')} />}
      {tab === 'import' && (
        <ImportTab
          current={model}
          onSaved={(m) => {
            setModel(m);
            flash(true, 'Prices imported. Review Pricing, then Publish to update the website.');
            setTab('overview');
          }}
        />
      )}
      {tab === 'pricing' && model && <PricingTab model={model} config={config} update={update} />}
      {tab === 'products' && model && <ProductsTab model={model} config={config} update={update} />}
    </AdminLayout>
  );
};

// ---------------------------------------------------------------------------

const OverviewTab: React.FC<{ model: CostModel | null; config: PrintShopConfig; unpublished: boolean; goImport: () => void }> = ({
  model, config, unpublished, goImport,
}) => {
  const priced = model?.products.filter((p) => p.sizes.length).length ?? 0;
  const hiddenCount = config.hidden.categories.length + config.hidden.groups.length + config.hidden.products.length;
  const stats = [
    { title: 'Products', value: model ? String(model.products.length) : '—', note: model ? `${model.groups.length} product pages` : 'Import to start' },
    { title: 'With prices', value: model ? String(priced) : '—', note: model && priced < model.products.length ? `${model.products.length - priced} show “price on request”` : 'All priced' },
    { title: 'Prices captured', value: model?.pricesCapturedAt ? new Date(model.pricesCapturedAt).toLocaleDateString('en-AU') : 'Not yet', note: model?.testCapture ? 'TEST capture only' : `Imported ${fmtDate(model?.importedAt)}` },
    { title: 'Last published', value: config.publishedAt ? new Date(config.publishedAt).toLocaleDateString('en-AU') : 'Never', note: unpublished ? 'Changes waiting to publish' : 'Website is up to date' },
  ];
  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {stats.map((s) => (
          <div key={s.title} className={`${card} p-5`}>
            <p className="text-sm text-gray-500">{s.title}</p>
            <p className="text-2xl font-bold text-slate-900 mt-1">{s.value}</p>
            <p className="text-xs text-gray-500 mt-1">{s.note}</p>
          </div>
        ))}
      </div>

      {model?.testCapture && (
        <div className="px-4 py-3 rounded-lg bg-amber-50 text-amber-800 text-sm flex gap-2">
          <AlertTriangle size={16} className="shrink-0 mt-0.5" /> The imported prices are from a test capture. Run the full capture and import it before going live.
        </div>
      )}

      <div className={`${card} p-6`}>
        <h3 className="font-bold text-slate-900 mb-3">Monthly price refresh</h3>
        <ol className="list-decimal pl-5 space-y-2 text-sm text-gray-700">
          <li>In Hublink, run the two capture scripts from the <code className="bg-gray-100 px-1 rounded">cmykhub</code> folder (catalogue, then wide-format prices).</li>
          <li>
            Open <button onClick={goImport} className="text-blue-600 underline">Import prices</button>, choose both downloaded files and review the price changes.
          </li>
          <li>Check markups on the Pricing tab, then click <strong>Publish to website</strong>.</li>
        </ol>
        <p className="text-sm text-gray-500 mt-4">
          Default markup {config.defaultMarkupPercent}% · rounding up to {config.roundUpTo ? formatMoney(config.roundUpTo) : 'the cent'} · {hiddenCount} hidden item{hiddenCount === 1 ? '' : 's'}
        </p>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------

const ImportTab: React.FC<{ current: CostModel | null; onSaved: (m: CostModel) => void }> = ({ current, onSaved }) => {
  const [catFile, setCatFile] = useState<File | null>(null);
  const [priceFile, setPriceFile] = useState<File | null>(null);
  const [preview, setPreview] = useState<CostModel | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [working, setWorking] = useState(false);

  const diff = useMemo(() => (preview ? compareCostModels(current, preview) : null), [preview, current]);

  const process = async () => {
    if (!catFile) return;
    setError(null);
    setWorking(true);
    try {
      setPreview(await parseHublinkFiles(catFile, priceFile));
    } catch (e: any) {
      setPreview(null);
      setError(e?.message || 'Could not read the files.');
    } finally {
      setWorking(false);
    }
  };

  const save = async () => {
    if (!preview) return;
    setWorking(true);
    try {
      onSaved(await saveCostModel(preview));
    } catch (e: any) {
      setError(e?.message || 'Could not save the import.');
    } finally {
      setWorking(false);
    }
  };

  const fileBox = (title: string, hint: string, file: File | null, set: (f: File | null) => void, required: boolean) => (
    <label className="flex-1 flex flex-col gap-2 border-2 border-dashed border-gray-300 rounded-xl p-5 cursor-pointer hover:border-blue-500">
      <span className="flex items-center gap-2 font-semibold text-slate-900"><FileJson size={18} /> {title} {required ? <span className="text-red-500">*</span> : <span className="text-xs text-gray-400 font-normal">optional</span>}</span>
      <span className="text-xs text-gray-500">{hint}</span>
      <span className="text-sm text-blue-600 truncate">{file ? file.name : 'Choose file…'}</span>
      <input type="file" accept=".json,application/json" className="hidden" onChange={(e) => { set(e.target.files?.[0] || null); setPreview(null); }} />
    </label>
  );

  return (
    <div className="space-y-6">
      <div className={`${card} p-6 space-y-5`}>
        <p className="text-sm text-gray-600">
          Files are read in this browser. Trade costs are saved to a private, admin-only store — the website only ever receives your retail prices.
        </p>
        <div className="flex flex-col md:flex-row gap-4">
          {fileBox('Catalogue', 'hublink-catalogue-raw.json (step 1)', catFile, setCatFile, true)}
          {fileBox('Prices', 'hublink-wf-prices.json (step 2). Without it, products show “price on request”.', priceFile, setPriceFile, false)}
        </div>
        <button onClick={process} disabled={!catFile || working} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-semibold disabled:opacity-40">
          {working && !preview ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />} Read files
        </button>
        {error && <p className="text-sm text-red-600">{error}</p>}
      </div>

      {preview && diff && (
        <div className={`${card} p-6 space-y-4`}>
          <h3 className="font-bold text-slate-900">Review import</h3>
          {preview.testCapture && (
            <p className="text-sm text-amber-700 bg-amber-50 rounded-lg px-3 py-2">This is a TEST price capture — only a sample of products will have prices.</p>
          )}
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3 text-sm">
            {[
              ['Categories', preview.categories.length],
              ['Product pages', preview.groups.length],
              ['Products', preview.products.length],
              ['With prices', diff.priced],
              ['Price changes', diff.changes.length],
            ].map(([k, v]) => (
              <div key={k as string} className="bg-gray-50 rounded-lg p-3"><p className="text-gray-500">{k}</p><p className="text-lg font-bold">{v}</p></div>
            ))}
          </div>
          {(diff.added.length > 0 || diff.removed.length > 0) && current && (
            <p className="text-sm text-gray-700">
              {diff.added.length} new product{diff.added.length === 1 ? '' : 's'}{diff.added.length ? `: ${diff.added.slice(0, 5).map((p) => p.name).join(', ')}${diff.added.length > 5 ? '…' : ''}` : ''}.{' '}
              {diff.removed.length} removed{diff.removed.length ? `: ${diff.removed.slice(0, 5).map((p) => p.name).join(', ')}${diff.removed.length > 5 ? '…' : ''}` : ''}.
            </p>
          )}
          {diff.changes.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="text-left text-gray-500 border-b"><th className="py-2 pr-4">Product</th><th className="pr-4">Cost before</th><th className="pr-4">Cost now</th><th>Change</th></tr></thead>
                <tbody>
                  {diff.changes.slice(0, 15).map((c) => (
                    <tr key={c.product.id} className="border-b border-gray-100">
                      <td className="py-2 pr-4">{c.product.hublinkPath}</td>
                      <td className="pr-4">{formatMoney(c.from)}</td>
                      <td className="pr-4">{formatMoney(c.to)}</td>
                      <td className={c.pct > 0 ? 'text-red-600' : 'text-green-700'}>{c.pct > 0 ? '+' : ''}{c.pct.toFixed(1)}%</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="text-xs text-gray-500 mt-2">Trade cost ex GST, quantity 1, smallest captured size. Showing the largest {Math.min(15, diff.changes.length)} changes.</p>
            </div>
          )}
          <button onClick={save} disabled={working} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-semibold disabled:opacity-40">
            {working ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />} Save import
          </button>
          <p className="text-xs text-gray-500">Saving replaces the stored costs. The website changes only when you publish.</p>
        </div>
      )}
    </div>
  );
};

// ---------------------------------------------------------------------------

const PricingTab: React.FC<{ model: CostModel; config: PrintShopConfig; update: Update }> = ({ model, config, update }) => {
  const [query, setQuery] = useState('');
  const numberOrUndefined = (v: string) => (v.trim() === '' || !Number.isFinite(Number(v)) ? undefined : Number(v));
  const setMap = (key: 'categoryMarkup' | 'productMarkup', id: string, v: string) =>
    update((c) => {
      const next = { ...c[key] };
      const n = numberOrUndefined(v);
      if (n == null) delete next[id];
      else next[id] = n;
      return { ...c, [key]: next };
    });

  const groupsBySlug = new Map<string, PrintGroup>(model.groups.map((g) => [g.slug, g]));
  const rows = model.products.filter((p) =>
    `${p.hublinkPath}`.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div className="space-y-6">
      <div className={`${card} p-6 grid grid-cols-1 md:grid-cols-3 gap-5`}>
        <div>
          <label className={label}>Default markup %</label>
          <input type="number" className={input} value={config.defaultMarkupPercent} onChange={(e) => update((c) => ({ ...c, defaultMarkupPercent: Number(e.target.value) || 0 }))} />
          <p className="text-xs text-gray-500 mt-1">Added to your trade cost before GST.</p>
        </div>
        <div>
          <label className={label}>Round prices up to</label>
          <select className={input} value={config.roundUpTo} onChange={(e) => update((c) => ({ ...c, roundUpTo: Number(e.target.value) }))}>
            <option value={0}>Nearest cent</option>
            <option value={0.05}>$0.05</option>
            <option value={0.1}>$0.10</option>
            <option value={0.5}>$0.50</option>
            <option value={1}>$1.00</option>
            <option value={5}>$5.00</option>
          </select>
        </div>
        <div>
          <label className={label}>GST %</label>
          <input type="number" className={input} value={config.gstPercent} onChange={(e) => update((c) => ({ ...c, gstPercent: Number(e.target.value) || 0 }))} />
        </div>
      </div>

      <div className={`${card} p-6`}>
        <h3 className="font-bold text-slate-900 mb-1">Category markup</h3>
        <p className="text-sm text-gray-500 mb-4">Leave blank to use the default ({config.defaultMarkupPercent}%).</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          {model.categories.map((cat) => (
            <div key={cat.slug}>
              <label className={label}>{getCategoryContent(cat.slug, cat.name, config.categoryContent[cat.slug]).title}</label>
              <div className="relative">
                <input type="number" className={`${input} pr-8`} placeholder={String(config.defaultMarkupPercent)} value={config.categoryMarkup[cat.slug] ?? ''} onChange={(e) => setMap('categoryMarkup', cat.slug, e.target.value)} />
                <Percent size={14} className="absolute right-3 top-3 text-gray-400" />
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className={`${card} overflow-hidden`}>
        <div className="p-6 pb-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <h3 className="font-bold text-slate-900">Product prices</h3>
            <p className="text-sm text-gray-500">Example at A3 (or the smallest allowed size), quantity 1. Set a product markup to override its category.</p>
          </div>
          <div className="relative md:w-72">
            <Search size={16} className="absolute left-3 top-2.5 text-gray-400" />
            <input className={`${input} pl-9`} placeholder="Search products" value={query} onChange={(e) => setQuery(e.target.value)} />
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-50 text-gray-500 text-left">
              <tr>
                <th className="px-6 py-2">Product</th>
                <th className="px-3 py-2">Size</th>
                <th className="px-3 py-2">Your cost</th>
                <th className="px-3 py-2 w-28">Markup %</th>
                <th className="px-3 py-2">Customer price</th>
                <th className="px-3 py-2">Margin</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((p) => {
                const ref = referencePrice(model, config, p);
                const g = groupsBySlug.get(p.group);
                const inherited = config.categoryMarkup[p.category] ?? config.defaultMarkupPercent;
                return (
                  <tr key={p.id} className="border-t border-gray-100">
                    <td className="px-6 py-2">
                      <span className="text-gray-500">{g ? getGroupContent(g.slug, g.name, g.category, config.groupContent[g.slug]).title : p.group} · </span>
                      {p.name}
                    </td>
                    <td className="px-3 py-2 text-gray-500 whitespace-nowrap">{ref ? `${ref.size[0]}×${ref.size[1]}` : '—'}</td>
                    <td className="px-3 py-2">{ref ? formatMoney(ref.cost) : <span className="text-gray-400">No price</span>}</td>
                    <td className="px-3 py-2">
                      <input type="number" className="w-24 px-2 py-1 border border-gray-300 rounded" placeholder={String(inherited)} value={config.productMarkup[p.id] ?? ''} onChange={(e) => setMap('productMarkup', p.id, e.target.value)} />
                    </td>
                    <td className="px-3 py-2 font-semibold">{ref ? formatMoney(ref.retail) : '—'}</td>
                    <td className="px-3 py-2 text-gray-600">{ref ? `${ref.margin.toFixed(0)}%` : '—'}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

// ---------------------------------------------------------------------------

type Selection = { type: 'category' | 'group'; slug: string };

const ProductsTab: React.FC<{ model: CostModel; config: PrintShopConfig; update: Update }> = ({ model, config, update }) => {
  const catOrder = orderSlugs(model.categories.map((c) => c.slug), config.categoryOrder.length ? config.categoryOrder : DEFAULT_CATEGORY_ORDER);
  const [selected, setSelected] = useState<Selection>({ type: 'group', slug: model.categories.find((c) => c.slug === catOrder[0])?.groups[0] ?? '' });
  const hidden = config.hidden;

  const toggleHidden = (key: 'categories' | 'groups' | 'products', value: string) =>
    update((c) => ({ ...c, hidden: { ...c.hidden, [key]: toggleIn(c.hidden[key], value) } }));

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      <div className={`${card} lg:col-span-4 p-3 max-h-[75vh] overflow-y-auto`}>
        {catOrder.map((slug, ci) => {
          const cat = model.categories.find((c) => c.slug === slug)!;
          const catHidden = hidden.categories.includes(slug);
          const groups = orderSlugs(cat.groups, config.groupOrder[slug]);
          return (
            <div key={slug} className="mb-3">
              <div className={`flex items-center gap-1 px-2 py-2 rounded-lg ${selected.type === 'category' && selected.slug === slug ? 'bg-slate-100' : ''}`}>
                <button onClick={() => setSelected({ type: 'category', slug })} className={`flex-1 text-left font-bold text-sm ${catHidden ? 'text-gray-400 line-through' : 'text-slate-900'}`}>
                  {getCategoryContent(slug, cat.name, config.categoryContent[slug]).title}
                </button>
                <IconBtn title="Move up" onClick={() => update((c) => ({ ...c, categoryOrder: move(catOrder, ci, -1) }))}><ArrowUp size={14} /></IconBtn>
                <IconBtn title="Move down" onClick={() => update((c) => ({ ...c, categoryOrder: move(catOrder, ci, 1) }))}><ArrowDown size={14} /></IconBtn>
                <IconBtn title={catHidden ? 'Show category' : 'Hide category'} onClick={() => toggleHidden('categories', slug)}>{catHidden ? <EyeOff size={14} /> : <Eye size={14} />}</IconBtn>
              </div>
              <ul className="ml-2 border-l border-gray-100">
                {groups.map((gs, gi) => {
                  const g = model.groups.find((x) => x.slug === gs)!;
                  const gHidden = hidden.groups.includes(gs);
                  const active = selected.type === 'group' && selected.slug === gs;
                  return (
                    <li key={gs} className={`flex items-center gap-1 pl-3 pr-2 py-1.5 rounded-r-lg ${active ? 'bg-blue-50' : 'hover:bg-gray-50'}`}>
                      <button onClick={() => setSelected({ type: 'group', slug: gs })} className={`flex-1 text-left text-sm truncate ${gHidden || catHidden ? 'text-gray-400 line-through' : 'text-slate-700'}`}>
                        {getGroupContent(gs, g.name, g.category, config.groupContent[gs]).title}
                      </button>
                      <IconBtn title="Move up" onClick={() => update((c) => ({ ...c, groupOrder: { ...c.groupOrder, [slug]: move(groups, gi, -1) } }))}><ArrowUp size={13} /></IconBtn>
                      <IconBtn title="Move down" onClick={() => update((c) => ({ ...c, groupOrder: { ...c.groupOrder, [slug]: move(groups, gi, 1) } }))}><ArrowDown size={13} /></IconBtn>
                      <IconBtn title={gHidden ? 'Show product' : 'Hide product'} onClick={() => toggleHidden('groups', gs)}>{gHidden ? <EyeOff size={13} /> : <Eye size={13} />}</IconBtn>
                    </li>
                  );
                })}
              </ul>
            </div>
          );
        })}
      </div>

      <div className="lg:col-span-8">
        {selected.type === 'category' ? (
          <CategoryEditor key={selected.slug} model={model} config={config} update={update} slug={selected.slug} />
        ) : selected.slug ? (
          <GroupEditor key={selected.slug} model={model} config={config} update={update} slug={selected.slug} toggleHidden={toggleHidden} />
        ) : null}
      </div>
    </div>
  );
};

const IconBtn: React.FC<{ title: string; onClick: () => void; children: React.ReactNode }> = ({ title, onClick, children }) => (
  <button type="button" title={title} aria-label={title} onClick={onClick} className="p-1 rounded text-gray-400 hover:text-slate-900 hover:bg-white">
    {children}
  </button>
);

const ImageUploadButton: React.FC<{ onUploaded: (url: string) => void }> = ({ onUploaded }) => {
  const [uploading, setUploading] = useState(false);
  return (
    <label className="inline-flex items-center gap-1.5 px-3 py-2 text-sm rounded-lg border border-gray-300 hover:bg-gray-50 cursor-pointer">
      {uploading ? <Loader2 size={14} className="animate-spin" /> : <ImagePlus size={14} />} Upload image
      <input
        type="file"
        accept="image/*"
        className="hidden"
        disabled={uploading}
        onChange={async (e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          setUploading(true);
          try {
            onUploaded(await uploadImage(file, 'print-shop'));
          } catch (err: any) {
            alert(err?.message || 'Upload failed.');
          } finally {
            setUploading(false);
          }
        }}
      />
    </label>
  );
};

const parsePresets = (text: string): SizePreset[] =>
  text
    .split('\n')
    .map((line) => line.match(/^\s*(.+?)\s*\|\s*(\d+)\s*[x×]\s*(\d+)\s*$/i))
    .filter(Boolean)
    .map((m) => ({ label: m![1], w: Number(m![2]), h: Number(m![3]) }));

const CategoryEditor: React.FC<{ model: CostModel; config: PrintShopConfig; update: Update; slug: string }> = ({ model, config, update, slug }) => {
  const cat = model.categories.find((c) => c.slug === slug)!;
  const content = getCategoryContent(slug, cat.name, config.categoryContent[slug]);
  const [presetText, setPresetText] = useState(content.presets.map((p) => `${p.label} | ${p.w} x ${p.h}`).join('\n'));
  const set = (patch: Record<string, unknown>) =>
    update((c) => ({ ...c, categoryContent: { ...c.categoryContent, [slug]: { ...c.categoryContent[slug], ...patch } } }));
  const hidden = config.hidden.categories.includes(slug);

  return (
    <div className={`${card} p-6 space-y-5`}>
      <EditorHeading
        title={content.title}
        subtitle={`Category · ${cat.groups.length} product pages`}
        hidden={hidden}
        onReset={() => update((c) => { const next = { ...c.categoryContent }; delete next[slug]; return { ...c, categoryContent: next }; })}
      />
      <Field label="Title"><input className={input} value={content.title} onChange={(e) => set({ title: e.target.value })} /></Field>
      <Field label="Tagline"><input className={input} value={content.tagline} onChange={(e) => set({ tagline: e.target.value })} /></Field>
      <Field label="Introduction"><textarea rows={3} className={input} value={content.intro} onChange={(e) => set({ intro: e.target.value })} /></Field>
      <Field label="Category image" hint="Used on product pages that have no images of their own.">
        <div className="flex items-center gap-3">
          <img src={imageSrc(content.image)} alt="" className="w-20 h-16 object-cover rounded-lg border" />
          <input className={input} value={content.image} onChange={(e) => set({ image: e.target.value })} />
          <ImageUploadButton onUploaded={(url) => set({ image: url })} />
        </div>
      </Field>
      <Field label="Size buttons" hint="One per line: Label | width x height (mm). Only sizes a material supports are shown.">
        <textarea
          rows={6}
          className={`${input} font-mono`}
          value={presetText}
          onChange={(e) => {
            setPresetText(e.target.value);
            set({ presets: parsePresets(e.target.value) });
          }}
        />
      </Field>
    </div>
  );
};

const GroupEditor: React.FC<{
  model: CostModel; config: PrintShopConfig; update: Update; slug: string;
  toggleHidden: (key: 'categories' | 'groups' | 'products', value: string) => void;
}> = ({ model, config, update, slug, toggleHidden }) => {
  const group = model.groups.find((g) => g.slug === slug)!;
  const content = getGroupContent(slug, group.name, group.category, config.groupContent[slug], config.categoryContent[group.category]);
  const [bestForText, setBestForText] = useState(content.bestFor.join('\n'));
  const [newImage, setNewImage] = useState('');
  const set = (patch: Record<string, unknown>) =>
    update((c) => ({ ...c, groupContent: { ...c.groupContent, [slug]: { ...c.groupContent[slug], ...patch } } }));
  const images = content.images || [];
  const setImages = (list: string[]) => set({ images: list });
  const hidden = config.hidden.groups.includes(slug);
  const products = group.products.map((id) => model.products.find((p) => p.id === id)!).filter(Boolean);

  return (
    <div className={`${card} p-6 space-y-5`}>
      <EditorHeading
        title={content.title}
        subtitle={`Product page · /print-shop/${slug}`}
        hidden={hidden}
        onToggle={() => toggleHidden('groups', slug)}
        link={`/print-shop/${slug}`}
        onReset={() => {
          update((c) => { const next = { ...c.groupContent }; delete next[slug]; return { ...c, groupContent: next }; });
          setBestForText(getGroupContent(slug, group.name, group.category, undefined, config.categoryContent[group.category]).bestFor.join('\n'));
        }}
      />
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        <Field label="Title"><input className={input} value={content.title} onChange={(e) => set({ title: e.target.value })} /></Field>
        <Field label="Tagline"><input className={input} value={content.tagline} onChange={(e) => set({ tagline: e.target.value })} /></Field>
      </div>
      <Field label="Description"><textarea rows={4} className={input} value={content.description} onChange={(e) => set({ description: e.target.value })} /></Field>
      <Field label="Great for" hint="One per line (3 works best).">
        <textarea
          rows={3}
          className={input}
          value={bestForText}
          onChange={(e) => {
            setBestForText(e.target.value);
            set({ bestFor: e.target.value.split('\n').map((s) => s.trim()).filter(Boolean) });
          }}
        />
      </Field>

      <Field label="Images" hint="The first image is the main photo and the shop thumbnail.">
        <div className="space-y-2">
          {images.map((src, i) => (
            <div key={`${src}-${i}`} className="flex items-center gap-3 bg-gray-50 rounded-lg p-2">
              <img src={imageSrc(src)} alt="" className="w-16 h-12 object-cover rounded" />
              <span className="flex-1 text-xs text-gray-600 truncate">{src}</span>
              <IconBtn title="Move up" onClick={() => setImages(move(images, i, -1))}><ArrowUp size={14} /></IconBtn>
              <IconBtn title="Remove" onClick={() => setImages(images.filter((_, j) => j !== i))}><Trash2 size={14} /></IconBtn>
            </div>
          ))}
          <div className="flex flex-col sm:flex-row gap-2">
            <input className={input} placeholder="Paste an image URL or /Portfolio/… path" value={newImage} onChange={(e) => setNewImage(e.target.value)} />
            <button type="button" disabled={!newImage.trim()} onClick={() => { setImages([...images, newImage.trim()]); setNewImage(''); }} className="px-3 py-2 text-sm rounded-lg border border-gray-300 hover:bg-gray-50 disabled:opacity-40">
              Add
            </button>
            <ImageUploadButton onUploaded={(url) => setImages([...images, url])} />
          </div>
        </div>
      </Field>

      <Field label="Materials" hint="Hide materials you don't want to sell. Prices are set on the Pricing tab.">
        <ul className="divide-y divide-gray-100 border border-gray-100 rounded-lg">
          {products.map((p) => {
            const off = config.hidden.products.includes(p.id);
            return (
              <li key={p.id} className="flex items-center gap-3 px-3 py-2 text-sm">
                <span className={`flex-1 ${off ? 'text-gray-400 line-through' : ''}`}>{p.name}</span>
                {!p.sizes.length && <span className="text-xs text-amber-700 bg-amber-50 px-2 py-0.5 rounded">no price</span>}
                <IconBtn title={off ? 'Show material' : 'Hide material'} onClick={() => toggleHidden('products', p.id)}>{off ? <EyeOff size={14} /> : <Eye size={14} />}</IconBtn>
              </li>
            );
          })}
        </ul>
      </Field>
    </div>
  );
};

const EditorHeading: React.FC<{ title: string; subtitle: string; hidden: boolean; onToggle?: () => void; onReset: () => void; link?: string }> = ({
  title, subtitle, hidden, onToggle, onReset, link,
}) => (
  <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-3 pb-4 border-b border-gray-100">
    <div>
      <h3 className="text-lg font-bold text-slate-900 flex items-center gap-2">
        {title} {hidden && <span className="text-xs font-medium px-2 py-0.5 rounded-full bg-gray-100 text-gray-600">Hidden</span>}
      </h3>
      <p className="text-sm text-gray-500">{subtitle}</p>
    </div>
    <div className="flex flex-wrap gap-2">
      {link && (
        <Link to={link} target="_blank" className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-lg border border-gray-300 hover:bg-gray-50">
          <ExternalLink size={14} /> View
        </Link>
      )}
      {onToggle && (
        <button onClick={onToggle} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-lg border border-gray-300 hover:bg-gray-50">
          {hidden ? <Eye size={14} /> : <EyeOff size={14} />} {hidden ? 'Show' : 'Hide'}
        </button>
      )}
      <button onClick={onReset} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-sm rounded-lg border border-gray-300 hover:bg-gray-50" title="Restore the built-in text and images">
        <RotateCcw size={14} /> Reset text
      </button>
    </div>
  </div>
);

const Field: React.FC<{ label: string; hint?: string; children: React.ReactNode }> = ({ label: text, hint, children }) => (
  <div>
    <label className={label}>{text}</label>
    {children}
    {hint && <p className="text-xs text-gray-500 mt-1">{hint}</p>}
  </div>
);

export default AdminPrintShop;
