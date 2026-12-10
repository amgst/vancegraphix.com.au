import React, { useEffect, useMemo, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Loader, Printer, Truck, ShieldCheck, BadgeDollarSign, ArrowRight, Upload, ClipboardCheck, PackageCheck, Search, X, ChevronDown } from 'lucide-react';
import SEO from '../components/SEO';
import { loadPrintCatalogue, groupFromPrice, formatMoney, PrintCatalogue } from '../lib/printShop';
import { getCategoryContent, getGroupContent, publicImage, imageSrc } from '../data/printShopContent';

type Group = PrintCatalogue['groups'][number];
type Category = PrintCatalogue['categories'][number];

/** How many products each category shows on the overview before "View all". */
const PREVIEW_COUNT = 4;

const SearchBox: React.FC<{ value: string; onChange: (v: string) => void }> = ({ value, onChange }) => (
  <div className="relative">
    <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
    <input
      type="search"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder="Search products…"
      aria-label="Search products"
      className="w-full pl-9 pr-9 py-2.5 rounded-lg border border-gray-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400"
    />
    {value && (
      <button
        onClick={() => onChange('')}
        className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-slate-700"
        aria-label="Clear search"
      >
        <X size={14} />
      </button>
    )}
  </div>
);

const PrintShop: React.FC = () => {
  const [catalogue, setCatalogue] = useState<PrintCatalogue | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [params, setParams] = useSearchParams();
  const active = params.get('category') || 'all';
  const query = params.get('q') || '';
  const [open, setOpen] = useState<Record<string, boolean>>({});

  useEffect(() => {
    loadPrintCatalogue()
      .then(setCatalogue)
      .catch((e) => {
        console.error(e);
        setError('The print catalogue could not be loaded. Please refresh or contact us for a quote.');
      });
  }, []);

  const categories = catalogue?.categories ?? [];

  const fromPrices = useMemo(() => {
    const map: Record<string, number | null> = {};
    if (!catalogue) return map;
    for (const g of catalogue.groups) map[g.slug] = groupFromPrice(catalogue, g);
    return map;
  }, [catalogue]);

  /** Display text per category / group, and a search index of titles + material names. */
  const view = useMemo(() => {
    const cats = new Map<string, { cat: Category; title: string; intro: string; groups: Group[] }>();
    const groups = new Map<string, { group: Group; title: string; tagline: string; image?: string; search: string }>();
    if (!catalogue) return { cats, groups };
    const groupBySlug = new Map<string, Group>(catalogue.groups.map((g) => [g.slug, g]));
    const productName = new Map<string, string>(catalogue.products.map((p) => [p.id, p.name]));
    for (const cat of catalogue.categories) {
      const cc = getCategoryContent(cat.slug, cat.name, cat.content);
      const list = cat.groups.map((slug) => groupBySlug.get(slug)).filter(Boolean) as Group[];
      cats.set(cat.slug, { cat, title: cc.title, intro: cc.intro, groups: list });
      for (const g of list) {
        const gc = getGroupContent(g.slug, g.name, cat.slug, g.content, cat.content);
        const materials = g.products.map((id) => productName.get(id) || '').join(' ');
        groups.set(g.slug, {
          group: g,
          title: gc.title,
          tagline: gc.tagline,
          image: gc.images?.[0],
          search: `${gc.title} ${g.name} ${gc.tagline} ${cc.title} ${materials}`.toLowerCase(),
        });
      }
    }
    return { cats, groups };
  }, [catalogue]);

  const setFilter = (next: { category?: string; q?: string }) => {
    const p = new URLSearchParams(params);
    if (next.category !== undefined) {
      if (next.category === 'all') p.delete('category');
      else p.set('category', next.category);
    }
    if (next.q !== undefined) {
      if (next.q) p.set('q', next.q);
      else p.delete('q');
    }
    setParams(p, { replace: next.category === undefined }); // typing doesn't fill the back-button history
  };

  const chooseCategory = (slug: string) => {
    setFilter({ category: slug, q: '' });
    if (slug !== 'all') setOpen((o) => ({ ...o, [slug]: true }));
    document.getElementById('catalogue')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  const results = words.length
    ? [...view.groups.values()].filter((g) => words.every((w) => g.search.includes(w))).map((g) => g.group)
    : [];

  const card = (g: Group) => {
    const info = view.groups.get(g.slug);
    if (!info) return null;
    const from = fromPrices[g.slug];
    return (
      <Link
        key={g.slug}
        to={`/print-shop/${g.slug}`}
        className="group border border-gray-100 rounded-xl overflow-hidden bg-white shadow-sm hover:shadow-md hover:border-gray-200 transition-all flex flex-col"
      >
        <div className="aspect-[3/2] bg-slate-100 overflow-hidden">
          {info.image && (
            <img
              src={imageSrc(info.image)}
              alt={info.title}
              loading="lazy"
              className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
            />
          )}
        </div>
        <div className="p-3 sm:p-4 flex flex-col flex-1">
          <h3 className="font-bold text-sm sm:text-base text-slate-900 group-hover:text-blue-600 leading-snug">{info.title}</h3>
          <p className="hidden sm:block text-xs text-gray-500 mt-1 flex-1 line-clamp-2">{info.tagline}</p>
          <div className="mt-2 flex items-center justify-between gap-2 text-xs sm:text-sm">
            {from != null ? (
              <span className="text-slate-900">
                <span className="text-gray-500">A3 from </span>
                <span className="font-bold">{formatMoney(from)}</span>
              </span>
            ) : (
              <span className="text-gray-500">Get a price</span>
            )}
            {g.products.length > 1 && <span className="text-gray-400 whitespace-nowrap">{g.products.length} options</span>}
          </div>
        </div>
      </Link>
    );
  };

  const grid = (list: Group[]) => (
    <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-3 sm:gap-5">{list.map(card)}</div>
  );

  const activeCat = active !== 'all' ? view.cats.get(active) : undefined;

  return (
    <div className="min-h-screen bg-white pb-20">
      <SEO
        title="Print Shop | Banners, Signs, Vinyl & Stickers | Vance Graphix & Print"
        description="Order custom banners, corflute and ACM signs, window vinyl, floor graphics, posters and stickers online. Instant prices including GST, artwork checked on every order, delivered Australia-wide."
        canonical="/print-shop"
        structuredData={{
          '@context': 'https://schema.org',
          '@type': 'OfferCatalog',
          name: 'VGP Print Shop',
          description: 'Large format printing: banners, signs, vinyl graphics, posters and stickers.',
        }}
      />

      {/* Hero (compact) */}
      <section className="bg-slate-900 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 md:py-12 flex flex-col md:flex-row md:items-center gap-8">
          <div className="flex-1">
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-xs font-semibold mb-4">
              <Printer size={14} /> VGP Print Shop
            </span>
            <h1 className="text-3xl md:text-4xl font-extrabold leading-tight mb-3">
              Banners, signs &amp; stickers, priced instantly.
            </h1>
            <p className="text-slate-300 max-w-xl">
              Choose material, size and finishing, see your price straight away and upload your artwork. Every file is
              checked by our designers before it goes to print.
            </p>
          </div>
          <div className="hidden md:flex gap-3 shrink-0">
            {[
              publicImage('/Portfolio/Signage/Road-Streamer-Banner.jpg'),
              publicImage('/Portfolio/Signage/Corflute Signs.jpg'),
              publicImage('/Portfolio/Label Design/Paradise Round Sticker.jpg'),
            ].map((src) => (
              <div key={src} className="w-28 lg:w-36 aspect-[3/4] rounded-xl overflow-hidden bg-slate-800">
                <img src={src} alt="" className="w-full h-full object-cover" />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Trust bar */}
      <section className="border-b border-gray-100 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4 grid grid-cols-2 md:grid-cols-4 gap-3 text-sm">
          {[
            { icon: BadgeDollarSign, title: 'Instant pricing', text: 'All prices include GST' },
            { icon: ShieldCheck, title: 'Free file check', text: 'A designer reviews every order' },
            { icon: Truck, title: 'Australia-wide', text: 'Delivery or studio pickup' },
            { icon: Printer, title: 'Trade-quality print', text: 'Commercial wide-format presses' },
          ].map(({ icon: Icon, title, text }) => (
            <div key={title} className="flex items-start gap-3">
              <Icon className="text-blue-600 shrink-0" size={20} />
              <div>
                <p className="font-semibold text-slate-900 leading-tight">{title}</p>
                <p className="text-slate-500 text-xs">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Catalogue */}
      <section id="catalogue" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-8 scroll-mt-24">
        {error && <div className="text-center py-20 text-red-600">{error}</div>}
        {!catalogue && !error && (
          <div className="flex justify-center py-20">
            <Loader className="animate-spin text-blue-600" size={40} />
          </div>
        )}

        {catalogue && (
          <div className="lg:grid lg:grid-cols-[250px_1fr] lg:gap-8">
            {/* Sidebar (desktop) */}
            <aside className="hidden lg:block">
              <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pr-1 pb-6">
                <SearchBox value={query} onChange={(q) => setFilter({ q })} />
                <nav className="mt-5 text-sm">
                  <button
                    onClick={() => chooseCategory('all')}
                    className={`w-full text-left px-3 py-2 rounded-lg font-semibold ${
                      active === 'all' && !query ? 'bg-slate-900 text-white' : 'text-slate-800 hover:bg-slate-100'
                    }`}
                  >
                    All products
                  </button>
                  {categories.map((c) => {
                    const info = view.cats.get(c.slug);
                    if (!info) return null;
                    const isActive = active === c.slug && !query;
                    const expanded = open[c.slug] ?? active === c.slug;
                    return (
                      <div key={c.slug} className="mt-1">
                        <div className="flex items-center">
                          <button
                            onClick={() => chooseCategory(c.slug)}
                            className={`flex-1 text-left px-3 py-2 rounded-lg font-semibold flex justify-between gap-2 ${
                              isActive ? 'bg-slate-900 text-white' : 'text-slate-800 hover:bg-slate-100'
                            }`}
                          >
                            <span>{info.title}</span>
                            <span className={`text-xs font-normal ${isActive ? 'text-slate-300' : 'text-gray-400'}`}>
                              {info.groups.length}
                            </span>
                          </button>
                          <button
                            onClick={() => setOpen((o) => ({ ...o, [c.slug]: !expanded }))}
                            className="p-2 text-gray-400 hover:text-slate-700"
                            aria-label={expanded ? `Collapse ${info.title}` : `Expand ${info.title}`}
                            aria-expanded={expanded}
                          >
                            <ChevronDown size={16} className={`transition-transform ${expanded ? 'rotate-180' : ''}`} />
                          </button>
                        </div>
                        {expanded && (
                          <ul className="ml-3 mt-1 mb-2 border-l border-gray-200">
                            {info.groups.map((g) => (
                              <li key={g.slug}>
                                <Link
                                  to={`/print-shop/${g.slug}`}
                                  className="block pl-3 pr-2 py-1.5 text-gray-600 hover:text-blue-600 hover:bg-slate-50 rounded-r"
                                >
                                  {view.groups.get(g.slug)?.title || g.name}
                                </Link>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    );
                  })}
                </nav>
              </div>
            </aside>

            {/* Main */}
            <div className="min-w-0">
              {/* Mobile / tablet: search + chips */}
              <div className="lg:hidden mb-6">
                <SearchBox value={query} onChange={(q) => setFilter({ q })} />
                <div className="flex gap-2 overflow-x-auto pt-3 pb-1 -mx-4 px-4 sm:mx-0 sm:px-0">
                  {[{ slug: 'all', title: 'All products' }, ...categories.map((c) => ({ slug: c.slug, title: view.cats.get(c.slug)?.title || c.name }))].map(
                    (c) => (
                      <button
                        key={c.slug}
                        onClick={() => chooseCategory(c.slug)}
                        className={`whitespace-nowrap px-4 py-1.5 rounded-full text-sm font-semibold border transition-colors ${
                          active === c.slug && !query
                            ? 'bg-slate-900 text-white border-slate-900'
                            : 'bg-white text-slate-700 border-gray-200 hover:border-slate-400'
                        }`}
                      >
                        {c.title}
                      </button>
                    )
                  )}
                </div>
              </div>

              {query ? (
                <div>
                  <div className="flex items-baseline justify-between gap-4 mb-5">
                    <h2 className="text-xl font-extrabold text-slate-900">
                      {results.length} result{results.length === 1 ? '' : 's'} for “{query}”
                    </h2>
                    <button onClick={() => setFilter({ q: '' })} className="text-sm text-blue-600 hover:underline">
                      Clear search
                    </button>
                  </div>
                  {results.length ? (
                    grid(results)
                  ) : (
                    <div className="rounded-xl bg-slate-50 border border-gray-100 p-8 text-center text-gray-600">
                      Nothing matched. Try another word, or{' '}
                      <Link to="/contact" className="text-blue-600 underline">
                        ask us for a quote
                      </Link>
                      .
                    </div>
                  )}
                </div>
              ) : activeCat ? (
                <div>
                  <button onClick={() => chooseCategory('all')} className="text-sm text-gray-500 hover:text-blue-600 mb-2">
                    ← All products
                  </button>
                  <h2 className="text-2xl md:text-3xl font-extrabold text-slate-900">{activeCat.title}</h2>
                  <p className="text-gray-600 mt-2 mb-6 max-w-3xl">{activeCat.intro}</p>
                  {grid(activeCat.groups)}
                </div>
              ) : (
                <div className="space-y-10">
                  {categories.map((c) => {
                    const info = view.cats.get(c.slug);
                    if (!info || !info.groups.length) return null;
                    const more = info.groups.length - PREVIEW_COUNT;
                    return (
                      <div key={c.slug}>
                        <div className="flex items-baseline justify-between gap-4 mb-4">
                          <h2 className="text-xl md:text-2xl font-extrabold text-slate-900">{info.title}</h2>
                          {more > 0 && (
                            <button
                              onClick={() => chooseCategory(c.slug)}
                              className="shrink-0 inline-flex items-center gap-1 text-sm font-semibold text-blue-600 hover:underline"
                            >
                              View all {info.groups.length} <ArrowRight size={14} />
                            </button>
                          )}
                        </div>
                        {grid(info.groups.slice(0, PREVIEW_COUNT))}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </section>

      {/* How it works */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-16">
        <div className="rounded-3xl bg-slate-50 border border-gray-100 p-8 md:p-12">
          <h2 className="text-2xl font-extrabold text-slate-900 mb-8 text-center">How ordering works</h2>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            {[
              { icon: BadgeDollarSign, title: 'Configure', text: 'Pick material, size, quantity and finishing — the price updates instantly.' },
              { icon: Upload, title: 'Upload artwork', text: 'Send print-ready PDF or image files, or ask us to design it for you.' },
              { icon: ClipboardCheck, title: 'We check & confirm', text: 'A designer checks your file and confirms your order, delivery and payment.' },
              { icon: PackageCheck, title: 'Print & deliver', text: 'Printed on commercial presses and sent to your door or ready for pickup.' },
            ].map(({ icon: Icon, title, text }, i) => (
              <div key={title} className="text-center">
                <div className="w-12 h-12 mx-auto rounded-full bg-slate-900 text-white flex items-center justify-center mb-4">
                  <Icon size={22} />
                </div>
                <p className="text-xs font-bold text-blue-600 mb-1">STEP {i + 1}</p>
                <h3 className="font-bold text-slate-900 mb-2">{title}</h3>
                <p className="text-sm text-gray-600">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};

export default PrintShop;
