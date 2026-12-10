import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Search, X, ChevronDown, Flag, Signpost, AppWindow, Sticker, Image as ImageIcon, Layers,
  PanelLeftClose, PanelLeftOpen, LayoutGrid, Menu,
} from 'lucide-react';
import type { PrintCatalogue } from '../lib/printShop';
import { getCategoryContent, getGroupContent } from '../data/printShopContent';

type Group = PrintCatalogue['groups'][number];
type Category = PrintCatalogue['categories'][number];

export interface ShopIndex {
  cats: Map<string, { cat: Category; title: string; intro: string; groups: Group[] }>;
  groups: Map<string, { group: Group; category: string; title: string; tagline: string; image?: string; search: string }>;
}

/** Display titles for categories/groups plus a search string per group (titles + material names). */
export const useShopIndex = (catalogue: PrintCatalogue | null): ShopIndex =>
  useMemo(() => {
    const cats: ShopIndex['cats'] = new Map();
    const groups: ShopIndex['groups'] = new Map();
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
          category: cat.slug,
          title: gc.title,
          tagline: gc.tagline,
          image: gc.images?.[0],
          search: `${gc.title} ${g.name} ${gc.tagline} ${cc.title} ${materials}`.toLowerCase(),
        });
      }
    }
    return { cats, groups };
  }, [catalogue]);

export const matchGroups = (index: ShopIndex, query: string): Group[] => {
  const words = query.toLowerCase().split(/\s+/).filter(Boolean);
  if (!words.length) return [];
  return [...index.groups.values()].filter((g) => words.every((w) => g.search.includes(w))).map((g) => g.group);
};

const CATEGORY_ICONS: Record<string, React.ElementType> = {
  'outdoor-banner': Flag,
  'rigid-media': Signpost,
  'large-adhesives': AppWindow,
  stickers: Sticker,
  'roll-media': ImageIcon,
};
export const categoryIcon = (slug: string) => CATEGORY_ICONS[slug] || Layers;

export const SearchBox: React.FC<{ value: string; onChange: (v: string) => void; autoFocus?: boolean }> = ({ value, onChange, autoFocus }) => (
  <div className="relative">
    <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 pointer-events-none" />
    <input
      type="search"
      value={value}
      autoFocus={autoFocus}
      onChange={(e) => onChange(e.target.value)}
      placeholder="Search products…"
      aria-label="Search products"
      className="w-full pl-9 pr-9 py-2.5 rounded-lg border border-gray-200 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/30 focus:border-blue-400"
    />
    {value && (
      <button
        type="button"
        onClick={() => onChange('')}
        className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-slate-700"
        aria-label="Clear search"
      >
        <X size={14} />
      </button>
    )}
  </div>
);

interface NavProps {
  catalogue: PrintCatalogue;
  index: ShopIndex;
  /** Highlighted category ('all' or a slug). */
  activeCategory?: string;
  /** Highlighted product page (group slug). */
  activeGroup?: string;
  /**
   * Shop page: search and category clicks are handled by the page (results grid).
   * Product page: leave these out — search filters this list and categories link to the shop.
   */
  query?: string;
  onSearch?: (q: string) => void;
  onChooseCategory?: (slug: string) => void;
  onNavigate?: () => void;
  autoFocusSearch?: boolean;
}

/** Search box + All products + collapsible category tree. */
export const PrintShopNav: React.FC<NavProps> = ({
  catalogue, index, activeCategory, activeGroup, query, onSearch, onChooseCategory, onNavigate, autoFocusSearch,
}) => {
  const [localQuery, setLocalQuery] = useState('');
  const q = onSearch ? query || '' : localQuery;
  const filtering = !onSearch && !!localQuery.trim();
  const matches = useMemo(() => new Set(filtering ? matchGroups(index, localQuery).map((g) => g.slug) : []), [filtering, index, localQuery]);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const currentCat = activeGroup ? index.groups.get(activeGroup)?.category : activeCategory;

  const catButtonCls = (active: boolean) =>
    `flex-1 min-w-0 text-left px-3 py-2 rounded-lg font-semibold flex justify-between gap-2 ${
      active ? 'bg-slate-900 text-white' : 'text-slate-800 hover:bg-slate-100'
    }`;

  const categoryLabel = (slug: string, title: string, count: number, active: boolean) => (
    <>
      <span className="truncate">{title}</span>
      <span className={`text-xs font-normal ${active ? 'text-slate-300' : 'text-gray-400'}`}>{count}</span>
    </>
  );

  return (
    <div>
      <SearchBox value={q} onChange={onSearch || setLocalQuery} autoFocus={autoFocusSearch} />
      <nav className="mt-4 text-sm" aria-label="Print shop categories">
        {onChooseCategory ? (
          <button onClick={() => onChooseCategory('all')} className={`w-full ${catButtonCls(activeCategory === 'all' && !q)}`}>
            All products
          </button>
        ) : (
          <Link to="/print-shop" onClick={onNavigate} className={`w-full block ${catButtonCls(false)}`}>
            All products
          </Link>
        )}
        {catalogue.categories.map((c) => {
          const info = index.cats.get(c.slug);
          if (!info) return null;
          const groups = filtering ? info.groups.filter((g) => matches.has(g.slug)) : info.groups;
          if (filtering && !groups.length) return null;
          const isActive = !activeGroup && activeCategory === c.slug && !q;
          const expanded = filtering || (open[c.slug] ?? currentCat === c.slug);
          return (
            <div key={c.slug} className="mt-1">
              <div className="flex items-center">
                {onChooseCategory ? (
                  <button onClick={() => { onChooseCategory(c.slug); setOpen((o) => ({ ...o, [c.slug]: true })); }} className={catButtonCls(isActive)}>
                    {categoryLabel(c.slug, info.title, info.groups.length, isActive)}
                  </button>
                ) : (
                  <Link to={`/print-shop?category=${c.slug}`} onClick={onNavigate} className={catButtonCls(isActive)}>
                    {categoryLabel(c.slug, info.title, info.groups.length, isActive)}
                  </Link>
                )}
                <button
                  type="button"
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
                  {groups.map((g) => {
                    const current = g.slug === activeGroup;
                    return (
                      <li key={g.slug}>
                        <Link
                          to={`/print-shop/${g.slug}`}
                          onClick={onNavigate}
                          aria-current={current ? 'page' : undefined}
                          className={`block pl-3 pr-2 py-1.5 -ml-px border-l-2 ${
                            current
                              ? 'border-blue-600 text-blue-700 font-semibold bg-blue-50/60'
                              : 'border-transparent text-gray-600 hover:text-blue-600 hover:bg-slate-50'
                          }`}
                        >
                          {index.groups.get(g.slug)?.title || g.name}
                        </Link>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          );
        })}
        {filtering && !matches.size && <p className="px-3 py-4 text-gray-500">No products match “{localQuery}”.</p>}
      </nav>
    </div>
  );
};

const PREF_KEY = 'vgp-shop-sidebar';

/**
 * Product-page sidebar (desktop): full list, or a slim icon rail.
 * The choice is remembered; the default is full on wide screens and slim on smaller laptops.
 */
export const PrintShopSidebar: React.FC<{ catalogue: PrintCatalogue; index: ShopIndex; activeGroup: string }> = ({
  catalogue, index, activeGroup,
}) => {
  const [expanded, setExpanded] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(PREF_KEY);
      if (saved) return saved === 'open';
    } catch { /* storage blocked */ }
    return typeof window === 'undefined' || window.innerWidth >= 1280;
  });
  useEffect(() => {
    try { localStorage.setItem(PREF_KEY, expanded ? 'open' : 'compact'); } catch { /* storage blocked */ }
  }, [expanded]);
  const currentCat = index.groups.get(activeGroup)?.category;

  if (!expanded) {
    return (
      <aside className="hidden lg:block w-14 shrink-0">
        <div className="sticky top-24 flex flex-col items-center gap-1 py-2 rounded-xl border border-gray-100 bg-slate-50">
          <button
            onClick={() => setExpanded(true)}
            className="p-2.5 rounded-lg text-slate-600 hover:bg-white hover:text-slate-900"
            title="Show all products"
            aria-label="Show product list"
          >
            <PanelLeftOpen size={20} />
          </button>
          <Link to="/print-shop" className="p-2.5 rounded-lg text-slate-600 hover:bg-white hover:text-slate-900" title="All products" aria-label="All products">
            <LayoutGrid size={20} />
          </Link>
          <div className="w-8 border-t border-gray-200 my-1" />
          {catalogue.categories.map((c) => {
            const info = index.cats.get(c.slug);
            if (!info) return null;
            const Icon = categoryIcon(c.slug);
            const current = c.slug === currentCat;
            return (
              <Link
                key={c.slug}
                to={`/print-shop?category=${c.slug}`}
                className={`p-2.5 rounded-lg ${current ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-white hover:text-slate-900'}`}
                title={info.title}
                aria-label={info.title}
              >
                <Icon size={20} />
              </Link>
            );
          })}
        </div>
      </aside>
    );
  }

  return (
    <aside className="hidden lg:block w-64 shrink-0">
      <div className="sticky top-24 max-h-[calc(100vh-7rem)] overflow-y-auto pr-1 pb-6">
        <div className="flex items-center justify-between mb-3">
          <p className="text-xs font-bold uppercase tracking-wider text-gray-400">Products</p>
          <button
            onClick={() => setExpanded(false)}
            className="p-1.5 rounded-lg text-gray-400 hover:text-slate-900 hover:bg-slate-100"
            title="Make sidebar compact"
            aria-label="Make sidebar compact"
          >
            <PanelLeftClose size={18} />
          </button>
        </div>
        <PrintShopNav catalogue={catalogue} index={index} activeGroup={activeGroup} />
      </div>
    </aside>
  );
};

/** Phones/tablets: a "Browse products" button that opens the same list in a drawer. */
export const PrintShopDrawerButton: React.FC<{ catalogue: PrintCatalogue; index: ShopIndex; activeGroup?: string }> = ({
  catalogue, index, activeGroup,
}) => {
  const [open, setOpen] = useState(false);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('keydown', onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        className="lg:hidden inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-gray-200 bg-white text-sm font-semibold text-slate-700"
      >
        <Menu size={16} /> Browse
      </button>
      {open && (
        <div className="lg:hidden fixed inset-0 z-[60]" role="dialog" aria-modal="true" aria-label="Browse products">
          <div className="absolute inset-0 bg-slate-900/50" onClick={() => setOpen(false)} />
          <div className="absolute left-0 top-0 bottom-0 w-[85%] max-w-sm bg-white shadow-xl overflow-y-auto p-4">
            <div className="flex items-center justify-between mb-4">
              <p className="font-extrabold text-slate-900">Print Shop</p>
              <button onClick={() => setOpen(false)} className="p-2 text-gray-500 hover:text-slate-900" aria-label="Close">
                <X size={20} />
              </button>
            </div>
            <PrintShopNav catalogue={catalogue} index={index} activeGroup={activeGroup} onNavigate={() => setOpen(false)} />
          </div>
        </div>
      )}
    </>
  );
};
