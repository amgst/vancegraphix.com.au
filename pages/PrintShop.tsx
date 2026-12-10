import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { Loader, Printer, Truck, ShieldCheck, BadgeDollarSign, ArrowRight, Upload, ClipboardCheck, PackageCheck } from 'lucide-react';
import SEO from '../components/SEO';
import { loadPrintCatalogue, groupFromPrice, formatMoney, PrintCatalogue } from '../lib/printShop';
import { getCategoryContent, getGroupContent, publicImage, imageSrc } from '../data/printShopContent';

const PrintShop: React.FC = () => {
  const [catalogue, setCatalogue] = useState<PrintCatalogue | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState<string>('all');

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

  const visible = active === 'all' ? categories : categories.filter((c) => c.slug === active);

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

      {/* Hero */}
      <section className="bg-slate-900 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-16 md:py-20 grid md:grid-cols-2 gap-10 items-center">
          <div>
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 text-xs font-semibold mb-5">
              <Printer size={14} /> VGP Print Shop
            </span>
            <h1 className="text-3xl md:text-5xl font-extrabold leading-tight mb-5">
              Banners, signs &amp; stickers — priced instantly, printed fast.
            </h1>
            <p className="text-lg text-slate-300 mb-8 max-w-xl">
              Choose your material, size and finishing, see your price straight away, upload your artwork and
              we’ll take care of the rest. Every file is checked by our designers before it goes to print.
            </p>
            <div className="flex flex-wrap gap-3">
              <a
                href="#catalogue"
                className="inline-flex items-center gap-2 bg-yellow-400 text-slate-900 font-bold px-6 py-3 rounded-xl hover:bg-yellow-300 transition-colors"
              >
                Browse products <ArrowRight size={18} />
              </a>
              <Link
                to="/graphics"
                className="inline-flex items-center gap-2 border border-white/30 px-6 py-3 rounded-xl hover:bg-white/10 transition-colors"
              >
                Need a design?
              </Link>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            {[
              publicImage('/Portfolio/Signage/Road-Streamer-Banner.jpg'),
              publicImage('/Portfolio/Signage/Corflute Signs.jpg'),
              publicImage('/Portfolio/Signage/Kushy Mart_Windows Vinyl Stickers.jpg'),
              publicImage('/Portfolio/Label Design/Paradise Round Sticker.jpg'),
            ].map((src, i) => (
              <div key={src} className={`rounded-2xl overflow-hidden bg-slate-800 aspect-square ${i % 2 ? 'mt-6' : ''}`}>
                <img src={src} alt="" className="w-full h-full object-cover" loading={i > 1 ? 'lazy' : 'eager'} />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Trust bar */}
      <section className="border-b border-gray-100 bg-slate-50">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 grid grid-cols-2 md:grid-cols-4 gap-4 text-sm">
          {[
            { icon: BadgeDollarSign, title: 'Instant pricing', text: 'All prices include GST' },
            { icon: ShieldCheck, title: 'Free file check', text: 'A designer reviews every order' },
            { icon: Truck, title: 'Australia-wide', text: 'Delivery or studio pickup' },
            { icon: Printer, title: 'Trade-quality print', text: 'Commercial wide-format presses' },
          ].map(({ icon: Icon, title, text }) => (
            <div key={title} className="flex items-start gap-3">
              <Icon className="text-blue-600 shrink-0" size={22} />
              <div>
                <p className="font-semibold text-slate-900">{title}</p>
                <p className="text-slate-500">{text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Catalogue */}
      <section id="catalogue" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-12 scroll-mt-24">
        {error && <div className="text-center py-20 text-red-600">{error}</div>}
        {!catalogue && !error && (
          <div className="flex justify-center py-20">
            <Loader className="animate-spin text-blue-600" size={40} />
          </div>
        )}

        {catalogue && (
          <>
            <div className="flex gap-2 overflow-x-auto pb-2 mb-10 -mx-4 px-4 sm:mx-0 sm:px-0">
              {[{ slug: 'all', name: 'All products' }, ...categories].map((c) => {
                const label = c.slug === 'all' ? c.name : getCategoryContent(c.slug, c.name, (c as PrintCatalogue['categories'][number]).content).title;
                return (
                  <button
                    key={c.slug}
                    onClick={() => setActive(c.slug)}
                    className={`whitespace-nowrap px-4 py-2 rounded-full text-sm font-semibold border transition-colors ${
                      active === c.slug
                        ? 'bg-slate-900 text-white border-slate-900'
                        : 'bg-white text-slate-700 border-gray-200 hover:border-slate-400'
                    }`}
                  >
                    {label}
                  </button>
                );
              })}
            </div>

            <div className="space-y-16">
              {visible.map((cat) => {
                const content = getCategoryContent(cat.slug, cat.name, cat.content);
                const groups = cat.groups
                  .map((slug) => catalogue.groups.find((g) => g.slug === slug))
                  .filter(Boolean) as PrintCatalogue['groups'];
                return (
                  <div key={cat.slug}>
                    <div className="mb-6">
                      <h2 className="text-2xl md:text-3xl font-extrabold text-slate-900">{content.title}</h2>
                      <p className="text-gray-600 mt-2 max-w-3xl">{content.intro}</p>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
                      {groups.map((g) => {
                        const gc = getGroupContent(g.slug, g.name, cat.slug, g.content, cat.content);
                        const from = fromPrices[g.slug];
                        return (
                          <Link
                            key={g.slug}
                            to={`/print-shop/${g.slug}`}
                            className="group border border-gray-100 rounded-2xl overflow-hidden bg-white shadow-sm hover:shadow-lg transition-all flex flex-col"
                          >
                            <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                              <img
                                src={imageSrc(gc.images![0])}
                                alt={gc.title}
                                loading="lazy"
                                className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                              />
                            </div>
                            <div className="p-5 flex flex-col flex-1">
                              <h3 className="font-bold text-slate-900 group-hover:text-blue-600">{gc.title}</h3>
                              <p className="text-sm text-gray-500 mt-1 flex-1">{gc.tagline}</p>
                              <div className="mt-4 flex items-center justify-between text-sm">
                                {from != null ? (
                                  <span className="text-slate-900">
                                    <span className="text-gray-500">A3 from </span>
                                    <span className="font-bold">{formatMoney(from)}</span>
                                  </span>
                                ) : (
                                  <span className="text-gray-500">Get a price</span>
                                )}
                                {g.products.length > 1 && (
                                  <span className="text-xs text-gray-400">{g.products.length} options</span>
                                )}
                              </div>
                            </div>
                          </Link>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </section>

      {/* How it works */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 mt-20">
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
