import React, { useEffect, useMemo, useState } from 'react';
import { Link, Navigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft, Check, CheckCircle, ChevronDown, FileUp, Info, Loader, Ruler, ShieldCheck, Trash2, Truck, X,
} from 'lucide-react';
import SEO from '../components/SEO';
import {
  PrintCatalogue, PrintConfig, PrintFinishing, PrintProduct as PrintProductT, ExtraSelection,
  loadPrintCatalogue, quotePrint, quantityBreaks, fitSize, sizeError, sizeLimits, defaultExtraValues,
  formatMoney, buildPrintSpec,
} from '../lib/printShop';
import { getCategoryContent, getGroupContent, imageSrc } from '../data/printShopContent';
import { PrintShopSidebar, PrintShopDrawerButton, useShopIndex } from '../components/PrintShopNav';
import { submitOrder } from '../lib/ordersService';
import { uploadArtwork, UploadedArtwork, ARTWORK_ACCEPT, ARTWORK_MAX_MB } from '../lib/artworkUpload';

type Step = 'configure' | 'details' | 'done';

const FAQ = [
  {
    q: 'What file should I send?',
    a: 'A print-ready PDF at final size (or to scale for very large items) in CMYK, with fonts outlined or embedded and images at least 150 dpi at full size. JPG, PNG, AI and EPS files are fine too — we check every file before printing.',
  },
  {
    q: 'Do I need to add bleed?',
    a: 'Yes — please extend background colours and images past the trim edge, and keep important text at least 20 mm inside the edge. If you’re not sure, send what you have and we’ll fix it up.',
  },
  {
    q: 'I don’t have artwork. Can you design it?',
    a: 'Absolutely. Tick “I need design help” when ordering and our design team will contact you with options and a quote.',
  },
  {
    q: 'When do I pay?',
    a: 'Once we’ve checked your artwork we confirm the final price, delivery and turnaround with you, then send an invoice. Nothing is printed until you approve it.',
  },
  {
    q: 'How long does it take?',
    a: 'Most wide-format jobs are printed within a few business days of artwork approval, plus delivery time. We’ll confirm the exact date with your order.',
  },
];

const inputCls =
  'w-full px-3 py-2.5 rounded-lg border border-gray-300 focus:border-blue-600 focus:ring-2 focus:ring-blue-100 outline-none text-sm';

const PrintProduct: React.FC = () => {
  const { groupSlug } = useParams<{ groupSlug: string }>();
  const [searchParams, setSearchParams] = useSearchParams();

  const [catalogue, setCatalogue] = useState<PrintCatalogue | null>(null);
  const [loadError, setLoadError] = useState(false);

  const [productId, setProductId] = useState<string>('');
  const [width, setWidth] = useState<number>(0);
  const [height, setHeight] = useState<number>(0);
  const [quantity, setQuantity] = useState<number>(1);
  const [extras, setExtras] = useState<ExtraSelection>({});
  const [activeImage, setActiveImage] = useState(0);
  const [openFaq, setOpenFaq] = useState<number | null>(0);

  const [step, setStep] = useState<Step>('configure');
  const [artwork, setArtwork] = useState<UploadedArtwork[]>([]);
  const [uploading, setUploading] = useState<{ name: string; pct: number } | null>(null);
  const [needDesign, setNeedDesign] = useState(false);
  const [form, setForm] = useState({ name: '', email: '', phone: '', company: '', delivery: 'delivery', address: '', notes: '' });
  const [formError, setFormError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    window.scrollTo(0, 0);
    loadPrintCatalogue().then(setCatalogue).catch(() => setLoadError(true));
  }, [groupSlug]);

  const group = catalogue?.groups.find((g) => g.slug === groupSlug);
  const products = useMemo(
    () => (group && catalogue ? (group.products.map((id) => catalogue.products.find((p) => p.id === id)).filter(Boolean) as PrintProductT[]) : []),
    [group, catalogue]
  );
  const product = products.find((p) => p.id === productId) || products[0];
  const category = catalogue?.categories.find((c) => c.slug === group?.category);
  const catContent = group ? getCategoryContent(group.category, category?.name ?? group.category, category?.content) : null;
  const content = group ? getGroupContent(group.slug, group.name, group.category, group.content, category?.content) : null;

  // Initialise / reset when the product changes
  useEffect(() => {
    if (!products.length) return;
    const fromUrl = searchParams.get('option');
    const initial = products.find((p) => p.id === fromUrl) || products[0];
    setProductId(initial.id);
  }, [products]); // eslint-disable-line react-hooks/exhaustive-deps

  const presets = useMemo(() => {
    if (!product || !catContent) return [];
    return catContent.presets.filter((s) => fitSize(product, s.w, s.h));
  }, [product, catContent]);

  useEffect(() => {
    if (!product) return;
    if (!width || !height || !fitSize(product, width, height)) {
      const first = presets[0] ?? { w: sizeLimits(product).min[0], h: sizeLimits(product).min[1] };
      setWidth(first.w);
      setHeight(first.h);
    }
    // drop extras this product doesn't offer
    setExtras((prev) => Object.fromEntries(Object.entries(prev).filter(([id]) => product.finishings.some((f) => f.id === id))));
  }, [product?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const shopIndex = useShopIndex(catalogue);
  const cfg: PrintConfig = { width, height, quantity, extras };
  const sizeErr = product ? sizeError(product, width, height) : null;
  const price = catalogue && product && !sizeErr ? quotePrint(catalogue, product, cfg) : null;
  const breaks = catalogue && product && !sizeErr ? quantityBreaks(catalogue, product, cfg) : [];
  const priced = !!product?.sizes.length;

  if (loadError) {
    return <div className="min-h-[60vh] flex items-center justify-center text-red-600 px-4 text-center">The catalogue could not be loaded. Please refresh the page.</div>;
  }
  if (!catalogue) {
    return (
      <div className="min-h-[60vh] flex justify-center items-center">
        <Loader className="animate-spin text-blue-600" size={40} />
      </div>
    );
  }
  if (!group || !product || !content || !catContent) return <Navigate to="/print-shop" replace />;

  const images = content.images!.map(imageSrc);
  const absolute = (src: string) => (/^https?:/i.test(src) ? src : `https://vancegraphix.com.au${src}`);
  const limits = sizeLimits(product);

  const chooseProduct = (id: string) => {
    setProductId(id);
    setSearchParams({ option: id }, { replace: true });
  };

  const rules = product.requires || [];
  /** Field values fixed by another ticked extra (e.g. eyelets → hemmed all edges). */
  const lockedValue = (id: string, key: string) => {
    const r = rules.find((x) => x.add === id && extras[x.when] && key in x.values);
    return r ? r.values[key] : undefined;
  };

  const toggleExtra = (f: PrintFinishing) => {
    setExtras((prev) => {
      const next = { ...prev };
      if (next[f.id]) {
        delete next[f.id];
        // removing a required extra also removes what needs it
        for (const r of rules) if (r.add === f.id) delete next[r.when];
      } else {
        next[f.id] = defaultExtraValues(f);
        for (const r of rules) {
          if (r.when !== f.id) continue;
          const add = product.finishings.find((x) => x.id === r.add);
          if (add) next[r.add] = { ...defaultExtraValues(add), ...next[r.add], ...r.values };
        }
      }
      return next;
    });
  };

  const setExtraValue = (id: string, key: string, value: string | number) =>
    setExtras((prev) => ({ ...prev, [id]: { ...prev[id], [key]: value } }));

  const handleFiles = async (files: FileList | null) => {
    if (!files) return;
    setFormError(null);
    for (const file of Array.from(files)) {
      try {
        setUploading({ name: file.name, pct: 0 });
        const up = await uploadArtwork(file, (pct) => setUploading({ name: file.name, pct }));
        setArtwork((prev) => [...prev, up]);
      } catch (e: any) {
        setFormError(e?.message || `Could not upload ${file.name}.`);
      } finally {
        setUploading(null);
      }
    }
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.email.trim()) return setFormError('Please enter your name and email.');
    if (form.delivery === 'delivery' && !form.address.trim()) return setFormError('Please enter a delivery address.');
    if (!artwork.length && !needDesign) return setFormError('Please upload your artwork, or tick “I need design help”.');
    if (sizeErr) return setFormError(sizeErr);
    setFormError(null);
    setSubmitting(true);
    try {
      const spec = buildPrintSpec(product, cfg);
      if (needDesign) spec.push('Customer needs design help');
      const notes = [form.notes.trim(), needDesign ? 'DESIGN HELP REQUESTED' : ''].filter(Boolean).join('\n\n');
      await submitOrder({
        customerName: form.name.trim(),
        email: form.email.trim(),
        phone: form.phone.trim(),
        company: form.company.trim(),
        source: 'print-shop',
        delivery: form.delivery === 'delivery' ? { method: 'delivery', address: form.address.trim() } : { method: 'pickup' },
        notes,
        items: [
          {
            productId: product.id,
            name: `${content.title} — ${product.name}`,
            sku: group.slug,
            price: price?.unit ?? 0,
            quantity,
            lineTotal: price?.total ?? 0,
            printSpec: spec,
            artwork,
          },
        ],
      });
      setStep('done');
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      console.error(err);
      setFormError('Sorry, your order could not be sent. Please try again or contact us.');
    } finally {
      setSubmitting(false);
    }
  };

  const structuredData = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: content.title,
    description: content.description,
    image: images.map(absolute),
    brand: { '@type': 'Brand', name: 'Vance Graphix & Print' },
    ...(breaks[0]?.total != null
      ? { offers: { '@type': 'Offer', priceCurrency: 'AUD', price: breaks[0].total.toFixed(2), availability: 'https://schema.org/InStock' } }
      : {}),
  };

  if (step === 'done') {
    return (
      <div className="min-h-[70vh] max-w-2xl mx-auto px-4 py-20 text-center">
        <CheckCircle className="mx-auto text-green-600 mb-6" size={56} />
        <h1 className="text-3xl font-extrabold text-slate-900 mb-4">Thanks — your order request is in!</h1>
        <p className="text-gray-600 mb-8">
          We’ll check your artwork and email <strong>{form.email}</strong> to confirm the final price, delivery and
          turnaround. Nothing is printed until you approve it.
        </p>
        <div className="text-left bg-slate-50 border border-gray-100 rounded-2xl p-6 mb-8 text-sm">
          <p className="font-bold text-slate-900 mb-2">{content.title} — {product.name}</p>
          <p className="text-gray-600">{width} x {height} mm · Qty {quantity}</p>
          {price?.total != null && <p className="text-gray-600">Estimated total {formatMoney(price.total)} inc GST</p>}
        </div>
        <div className="flex justify-center gap-3">
          <Link to="/print-shop" className="px-6 py-3 rounded-xl bg-slate-900 text-white font-semibold">Continue shopping</Link>
          <button onClick={() => { setStep('configure'); setArtwork([]); }} className="px-6 py-3 rounded-xl border border-gray-300 font-semibold">
            Order another
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-white pb-20">
      <SEO
        title={`${content.title} | Custom Printing | Vance Graphix & Print`}
        description={`${content.description} Instant prices inc GST, artwork checked on every order.`}
        canonical={`/print-shop/${group.slug}`}
        image={absolute(images[0])}
        structuredData={structuredData}
      />

      {/* Breadcrumb */}
      <div className="bg-slate-50 border-b border-gray-100">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-3 flex items-center gap-3">
          <PrintShopDrawerButton catalogue={catalogue} index={shopIndex} activeGroup={group.slug} />
          <div className="flex items-center gap-2 text-sm text-slate-600 overflow-x-auto whitespace-nowrap min-w-0">
            <Link to="/print-shop" className="inline-flex items-center hover:text-slate-900">
              <ArrowLeft size={16} className="mr-1" /> Print Shop
            </Link>
            <span>/</span>
            <Link to={`/print-shop?category=${group.category}`} className="hover:text-slate-900">
              {catContent.title}
            </Link>
            <span>/</span>
            <span className="text-slate-900 font-medium">{content.title}</span>
          </div>
        </div>
      </div>

      <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-8 lg:flex lg:gap-8">
        <PrintShopSidebar catalogue={catalogue} index={shopIndex} activeGroup={group.slug} />
      <div className="flex-1 min-w-0 grid grid-cols-1 lg:grid-cols-12 gap-8 xl:gap-10">
        {/* Left: gallery + info */}
        <div className="lg:col-span-7 space-y-10 min-w-0">
          <div>
            <div className="aspect-[4/3] bg-slate-100 rounded-2xl overflow-hidden border border-gray-100">
              <img src={images[activeImage] ?? images[0]} alt={content.title} className="w-full h-full object-cover" />
            </div>
            {images.length > 1 && (
              <div className="flex gap-3 mt-3">
                {images.map((src, i) => (
                  <button
                    key={src}
                    onClick={() => setActiveImage(i)}
                    className={`w-20 h-16 rounded-lg overflow-hidden border-2 ${i === activeImage ? 'border-blue-600' : 'border-transparent'}`}
                    aria-label={`Show image ${i + 1}`}
                  >
                    <img src={src} alt="" className="w-full h-full object-cover" loading="lazy" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <p className="text-sm font-semibold text-blue-600 mb-1">{content.tagline}</p>
            <h1 className="text-3xl md:text-4xl font-extrabold text-slate-900 mb-4">{content.title}</h1>
            <p className="text-gray-600 text-lg leading-relaxed">{content.description}</p>
            {content.bestFor.length > 0 && (
              <div className="mt-6">
                <h2 className="font-bold text-slate-900 mb-3">Great for</h2>
                <ul className="grid sm:grid-cols-3 gap-2">
                  {content.bestFor.map((b) => (
                    <li key={b} className="flex items-center gap-2 text-sm text-slate-700 bg-slate-50 rounded-lg px-3 py-2">
                      <Check size={16} className="text-green-600 shrink-0" /> {b}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div>
            <h2 className="text-xl font-bold text-slate-900 mb-4">Specifications</h2>
            <dl className="divide-y divide-gray-100 border border-gray-100 rounded-2xl text-sm">
              {[
                ['Material', product.name],
                ['Printing', 'Full colour (CMYK)'],
                ['Sizes', `Any size from ${limits.min[0]} x ${limits.min[1]} mm up to ${limits.max[0]} x ${limits.max[1]} mm`],
                ...(product.included.length ? [['Included', product.included.join(', ')]] : []),
                ['Finishing options', product.finishings.map((f) => f.name).join(', ') || 'Trimmed to size'],
              ].map(([k, v]) => (
                <div key={k} className="grid grid-cols-3 gap-4 px-4 py-3">
                  <dt className="text-gray-500">{k}</dt>
                  <dd className="col-span-2 text-slate-900">{v}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div>
            <h2 className="text-xl font-bold text-slate-900 mb-4">Questions</h2>
            <div className="space-y-2">
              {FAQ.map((f, i) => (
                <div key={f.q} className="border border-gray-100 rounded-xl">
                  <button
                    onClick={() => setOpenFaq(openFaq === i ? null : i)}
                    className="w-full flex items-center justify-between px-4 py-3 text-left font-semibold text-slate-900"
                  >
                    {f.q}
                    <ChevronDown size={18} className={`transition-transform ${openFaq === i ? 'rotate-180' : ''}`} />
                  </button>
                  {openFaq === i && <p className="px-4 pb-4 text-sm text-gray-600">{f.a}</p>}
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right: configurator */}
        <aside className="lg:col-span-5">
          <div className="lg:sticky lg:top-24 border border-gray-200 rounded-2xl shadow-sm bg-white">
            {step === 'configure' && (
              <div className="p-6 space-y-6">
                {/* Material */}
                {products.length > 1 && (
                  <div>
                    <p className="font-bold text-slate-900 mb-2">1. Material</p>
                    <div className="space-y-2">
                      {products.map((p) => (
                        <label
                          key={p.id}
                          className={`flex items-center gap-3 px-3 py-2.5 rounded-lg border cursor-pointer text-sm ${
                            p.id === product.id ? 'border-blue-600 bg-blue-50' : 'border-gray-200 hover:border-gray-400'
                          }`}
                        >
                          <input type="radio" name="material" checked={p.id === product.id} onChange={() => chooseProduct(p.id)} className="accent-blue-600" />
                          {p.name}
                        </label>
                      ))}
                    </div>
                  </div>
                )}

                {/* Size */}
                <div>
                  <p className="font-bold text-slate-900 mb-2 flex items-center gap-2">
                    {products.length > 1 ? '2.' : '1.'} Size <Ruler size={16} className="text-gray-400" />
                  </p>
                  {presets.length > 0 && (
                    <div className="flex flex-wrap gap-2 mb-3">
                      {presets.map((s) => {
                        const on = s.w === width && s.h === height;
                        return (
                          <button
                            key={s.label}
                            onClick={() => { setWidth(s.w); setHeight(s.h); }}
                            className={`px-3 py-1.5 rounded-lg text-sm border ${on ? 'bg-slate-900 text-white border-slate-900' : 'border-gray-200 hover:border-gray-400'}`}
                          >
                            {s.label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-3">
                    <label className="text-xs text-gray-500">
                      Width (mm)
                      <input type="number" min={1} value={width || ''} onChange={(e) => setWidth(Number(e.target.value))} className={inputCls} />
                    </label>
                    <label className="text-xs text-gray-500">
                      Height (mm)
                      <input type="number" min={1} value={height || ''} onChange={(e) => setHeight(Number(e.target.value))} className={inputCls} />
                    </label>
                  </div>
                  {sizeErr && <p className="text-xs text-red-600 mt-2">{sizeErr}</p>}
                </div>

                {/* Quantity */}
                <div>
                  <p className="font-bold text-slate-900 mb-2">{products.length > 1 ? '3.' : '2.'} Quantity</p>
                  <input
                    type="number"
                    min={1}
                    value={quantity}
                    onChange={(e) => setQuantity(Math.max(1, Math.floor(Number(e.target.value) || 1)))}
                    className={`${inputCls} max-w-[140px]`}
                  />
                  {priced && breaks.some((b) => b.total != null) && (
                    <div className="mt-3 grid grid-cols-3 gap-px bg-gray-100 rounded-lg overflow-hidden text-xs">
                      <div className="bg-slate-50 px-2 py-1.5 font-semibold text-gray-500">Qty</div>
                      <div className="bg-slate-50 px-2 py-1.5 font-semibold text-gray-500">Each</div>
                      <div className="bg-slate-50 px-2 py-1.5 font-semibold text-gray-500">Total</div>
                      {breaks.map((b) => (
                        <React.Fragment key={b.quantity}>
                          <button onClick={() => setQuantity(b.quantity)} className={`text-left px-2 py-1.5 ${b.quantity === quantity ? 'bg-blue-50 font-bold' : 'bg-white'}`}>{b.quantity}</button>
                          <div className={`px-2 py-1.5 ${b.quantity === quantity ? 'bg-blue-50' : 'bg-white'}`}>{formatMoney(b.unit)}</div>
                          <div className={`px-2 py-1.5 ${b.quantity === quantity ? 'bg-blue-50' : 'bg-white'}`}>{formatMoney(b.total)}</div>
                        </React.Fragment>
                      ))}
                    </div>
                  )}
                </div>

                {/* Extras */}
                {product.finishings.length > 0 && (
                  <div>
                    <p className="font-bold text-slate-900 mb-2">{products.length > 1 ? '4.' : '3.'} Finishing (optional)</p>
                    <div className="space-y-2">
                      {product.finishings.map((f) => {
                        const on = !!extras[f.id];
                        return (
                          <div key={f.id} className={`rounded-lg border ${on ? 'border-blue-600 bg-blue-50/50' : 'border-gray-200'}`}>
                            <label className="flex items-center gap-3 px-3 py-2.5 cursor-pointer text-sm">
                              <input type="checkbox" checked={on} onChange={() => toggleExtra(f)} className="accent-blue-600" />
                              <span className="flex-1">{f.name}</span>
                              {!f.price && priced && <span className="text-xs text-gray-400">priced on confirmation</span>}
                            </label>
                            {rules.some((r) => r.when === f.id) && (
                              <p className="px-3 -mt-1.5 pb-2 text-xs text-gray-500">
                                {(() => {
                                  const r = rules.find((x) => x.when === f.id)!;
                                  const add = product.finishings.find((x) => x.id === r.add);
                                  return `Needs ${add?.name || 'another option'} (${Object.values(r.values).join(', ')}), added automatically.`;
                                })()}
                              </p>
                            )}
                            {on && f.fields.length > 0 && (
                              <div className="px-3 pb-3 grid grid-cols-2 gap-2">
                                {f.fields.map((field) => (
                                  <label key={field.key} className="text-xs text-gray-500">
                                    {field.key}
                                    {field.type === 'select' ? (
                                      <select
                                        value={String(lockedValue(f.id, field.key) ?? extras[f.id]?.[field.key] ?? field.default)}
                                        onChange={(e) => setExtraValue(f.id, field.key, e.target.value)}
                                        disabled={lockedValue(f.id, field.key) !== undefined}
                                        title={lockedValue(f.id, field.key) !== undefined ? 'Required for the extra you chose' : undefined}
                                        className={`${inputCls} disabled:bg-gray-50 disabled:text-gray-500`}
                                      >
                                        {field.options!.map((o) => <option key={o}>{o}</option>)}
                                      </select>
                                    ) : (
                                      <input
                                        type="number"
                                        min={1}
                                        value={Number(extras[f.id]?.[field.key] ?? field.default)}
                                        onChange={(e) => setExtraValue(f.id, field.key, Math.max(1, Number(e.target.value) || 1))}
                                        className={inputCls}
                                      />
                                    )}
                                  </label>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Price */}
                <div className="rounded-xl bg-slate-900 text-white p-5">
                  {price?.total != null ? (
                    <>
                      <p className="text-sm text-slate-300">Your price</p>
                      <p className="text-4xl font-extrabold">{formatMoney(price.total)}</p>
                      <p className="text-sm text-slate-300 mt-1">
                        {formatMoney(price.unit)} each · {formatMoney(price.exGst)} ex GST
                      </p>
                      {price.unpricedExtras.length > 0 && (
                        <p className="text-xs text-yellow-300 mt-2">+ {price.unpricedExtras.join(', ')} confirmed with your order</p>
                      )}
                    </>
                  ) : (
                    <>
                      <p className="text-lg font-bold">Price on request</p>
                      <p className="text-sm text-slate-300 mt-1">
                        {sizeErr ? 'Choose a valid size to continue.' : 'Send your request and we’ll confirm the price within one business day.'}
                      </p>
                    </>
                  )}
                  <button
                    disabled={!!sizeErr}
                    onClick={() => setStep('details')}
                    className="mt-4 w-full bg-yellow-400 text-slate-900 font-bold py-3 rounded-xl hover:bg-yellow-300 disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    Continue to order
                  </button>
                  <p className="text-xs text-slate-400 mt-3 flex items-start gap-1.5">
                    <Info size={14} className="shrink-0 mt-0.5" /> Prices include GST. Delivery is confirmed with your order. No payment is taken now.
                  </p>
                </div>
              </div>
            )}

            {step === 'details' && (
              <form onSubmit={submit} className="p-6 space-y-5">
                <button type="button" onClick={() => setStep('configure')} className="text-sm text-slate-600 hover:text-slate-900 inline-flex items-center">
                  <ArrowLeft size={16} className="mr-1" /> Edit options
                </button>

                <div className="rounded-xl bg-slate-50 p-4 text-sm">
                  <p className="font-bold text-slate-900">{content.title} — {product.name}</p>
                  <p className="text-gray-600">{width} x {height} mm · Qty {quantity}</p>
                  {Object.keys(extras).length > 0 && (
                    <p className="text-gray-600">+ {product.finishings.filter((f) => extras[f.id]).map((f) => f.name).join(', ')}</p>
                  )}
                  <p className="mt-2 font-bold text-slate-900">{price?.total != null ? `${formatMoney(price.total)} inc GST` : 'Price on request'}</p>
                </div>

                {/* Artwork */}
                <div>
                  <p className="font-bold text-slate-900 mb-2">Artwork</p>
                  <label className="flex flex-col items-center justify-center gap-2 border-2 border-dashed border-gray-300 rounded-xl p-5 text-sm text-gray-500 cursor-pointer hover:border-blue-600">
                    <FileUp size={24} />
                    <span>Upload PDF, AI, EPS, JPG, PNG or TIFF (max {ARTWORK_MAX_MB} MB each)</span>
                    <input type="file" multiple accept={ARTWORK_ACCEPT} className="hidden" onChange={(e) => { handleFiles(e.target.files); e.target.value = ''; }} />
                  </label>
                  {uploading && (
                    <div className="mt-2 text-xs text-gray-600">
                      Uploading {uploading.name}… {Math.round(uploading.pct)}%
                      <div className="h-1.5 bg-gray-100 rounded mt-1"><div className="h-1.5 bg-blue-600 rounded" style={{ width: `${uploading.pct}%` }} /></div>
                    </div>
                  )}
                  {artwork.length > 0 && (
                    <ul className="mt-2 space-y-1 text-sm">
                      {artwork.map((a) => (
                        <li key={a.url} className="flex items-center justify-between bg-slate-50 rounded-lg px-3 py-2">
                          <span className="truncate">{a.name}</span>
                          <button type="button" onClick={() => setArtwork((prev) => prev.filter((x) => x.url !== a.url))} aria-label={`Remove ${a.name}`}>
                            <Trash2 size={16} className="text-gray-400 hover:text-red-600" />
                          </button>
                        </li>
                      ))}
                    </ul>
                  )}
                  <label className="flex items-center gap-2 mt-3 text-sm text-slate-700">
                    <input type="checkbox" checked={needDesign} onChange={(e) => setNeedDesign(e.target.checked)} className="accent-blue-600" />
                    I need design help (we’ll contact you with a quote)
                  </label>
                </div>

                {/* Contact */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input className={inputCls} placeholder="Full name *" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
                  <input className={inputCls} placeholder="Email *" type="email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
                  <input className={inputCls} placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
                  <input className={inputCls} placeholder="Business name" value={form.company} onChange={(e) => setForm({ ...form, company: e.target.value })} />
                </div>

                <div>
                  <p className="font-bold text-slate-900 mb-2 flex items-center gap-2"><Truck size={16} /> Delivery</p>
                  <div className="flex gap-2 mb-2">
                    {[['delivery', 'Deliver to me'], ['pickup', 'Pick up']].map(([v, l]) => (
                      <button
                        type="button"
                        key={v}
                        onClick={() => setForm({ ...form, delivery: v })}
                        className={`flex-1 py-2 rounded-lg border text-sm ${form.delivery === v ? 'border-blue-600 bg-blue-50 font-semibold' : 'border-gray-200'}`}
                      >
                        {l}
                      </button>
                    ))}
                  </div>
                  {form.delivery === 'delivery' && (
                    <textarea className={inputCls} rows={2} placeholder="Delivery address *" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
                  )}
                </div>

                <textarea className={inputCls} rows={3} placeholder="Notes (deadline, installation, anything else)" value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} />

                {formError && (
                  <p className="text-sm text-red-600 flex items-start gap-2"><X size={16} className="shrink-0 mt-0.5" /> {formError}</p>
                )}

                <button
                  type="submit"
                  disabled={submitting || !!uploading}
                  className="w-full bg-slate-900 text-white font-bold py-3 rounded-xl hover:bg-slate-800 disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {submitting && <Loader size={18} className="animate-spin" />} Send order request
                </button>
                <p className="text-xs text-gray-500 flex items-start gap-1.5">
                  <ShieldCheck size={14} className="shrink-0 mt-0.5" /> No payment now. We’ll check your artwork and confirm the final price before printing.
                </p>
              </form>
            )}
          </div>
        </aside>
      </div>
      </div>
    </div>
  );
};

export default PrintProduct;
