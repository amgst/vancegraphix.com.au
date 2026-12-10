// Customer-facing copy and imagery for the print shop.
// Written for VGP — not copied from the supplier. Images are VGP portfolio work.

export interface SizePreset {
  label: string;
  w: number;
  h: number;
}

export interface CategoryContent {
  title: string;
  tagline: string;
  intro: string;
  image: string;
  presets: SizePreset[];
}

export interface GroupContent {
  title: string;
  tagline: string;
  description: string;
  bestFor: string[];
  images?: string[];
}

const P = (path: string) => `/Portfolio/${path}`;

const PAPER_PRESETS: SizePreset[] = [
  { label: 'A4', w: 210, h: 297 },
  { label: 'A3', w: 297, h: 420 },
  { label: 'A2', w: 420, h: 594 },
  { label: 'A1', w: 594, h: 841 },
  { label: 'A0', w: 841, h: 1189 },
];

export const CATEGORY_CONTENT: Record<string, CategoryContent> = {
  'outdoor-banner': {
    title: 'Banners',
    tagline: 'Big, bold and built for the outdoors',
    intro:
      'PVC and fabric banners for fences, shopfronts, events and sports grounds. Finished with hems, eyelets or pole pockets so they are ready to hang.',
    image: P('Signage/Road-Streamer-Banner.jpg'),
    presets: [
      { label: '1000 x 600', w: 1000, h: 600 },
      { label: '2000 x 1000', w: 2000, h: 1000 },
      { label: '3000 x 1000', w: 3000, h: 1000 },
      { label: '3000 x 1500', w: 3000, h: 1500 },
      { label: '5000 x 1000', w: 5000, h: 1000 },
    ],
  },
  'rigid-media': {
    title: 'Rigid Signs',
    tagline: 'Corflute, foamboard, ACM and more',
    intro:
      'Durable printed boards for real estate, building sites, shop interiors and point of sale. Cut to any size and shape, with holes, stand-offs or struts if you need them.',
    image: P('Signage/Corflute Signs.jpg'),
    presets: [
      { label: 'A3', w: 297, h: 420 },
      { label: 'A2', w: 420, h: 594 },
      { label: '600 x 900', w: 600, h: 900 },
      { label: 'A1', w: 594, h: 841 },
      { label: 'A0', w: 841, h: 1189 },
      { label: '1200 x 2400', w: 1200, h: 2400 },
    ],
  },
  'roll-media': {
    title: 'Posters & Display Prints',
    tagline: 'Vibrant large-format prints',
    intro:
      'Posters, canvas, backlit film and vehicle magnets printed in rich full colour. Ideal for promotions, menus, lightboxes and décor.',
    image: P('Posters/Events_posters_3sets.jpg'),
    presets: PAPER_PRESETS,
  },
  'large-adhesives': {
    title: 'Vinyl & Window Graphics',
    tagline: 'Walls, windows, floors and vehicles',
    intro:
      'Self-adhesive vinyls for shopfront windows, feature walls, floor graphics and vehicle signage — permanent, removable, clear, metallic or one-way vision.',
    image: P('Signage/Kushy Mart_Windows Vinyl Stickers.jpg'),
    presets: [
      { label: 'A2', w: 420, h: 594 },
      { label: 'A1', w: 594, h: 841 },
      { label: 'A0', w: 841, h: 1189 },
      { label: '1000 x 1000', w: 1000, h: 1000 },
      { label: '1200 x 2400', w: 1200, h: 2400 },
    ],
  },
  stickers: {
    title: 'Stickers & Decals',
    tagline: 'Custom shapes, any size',
    intro:
      'Large-format stickers kiss-cut or contour-cut to your shape — for branding, packaging, windows, equipment and giveaways.',
    image: P('Label Design/Paradise Round Sticker.jpg'),
    presets: [
      { label: '100 x 100', w: 100, h: 100 },
      { label: '200 x 200', w: 200, h: 200 },
      { label: 'A4', w: 210, h: 297 },
      { label: 'A3', w: 297, h: 420 },
      { label: 'A2', w: 420, h: 594 },
    ],
  },
};

const clearVinyl = (kind: string): GroupContent => ({
  title: `${kind} Clear`,
  tagline: 'See-through vinyl for glass',
  description: `${kind} clear vinyl lets the glass show through around your design. Choose standard CMYK, a white ink layer for extra pop, or two-sided prints that read from inside and out.`,
  bestFor: ['Shopfront windows', 'Glass doors and partitions', 'Opening hours and promos'],
  images: [P('Signage/Cloud Corner_WindowsFront-Signage.jpg'), P('Signage/Kushy Mart_Windows Vinyl Stickers.jpg')],
});

const clearSticker = (kind: string): GroupContent => ({
  title: `${kind} Clear Stickers`,
  tagline: 'Clear stickers with a no-label look',
  description: `${kind} clear stickers, cut to shape. Add white ink behind the colours for vibrancy on glass or dark surfaces, or go two-sided for window displays.`,
  bestFor: ['Window decals', 'Product labels', 'Glass and acrylic'],
  images: [P('Label Design/Paradise Round Sticker.jpg'), P('Signage/Vinyl Sticker.jpg')],
});

export const GROUP_CONTENT: Record<string, GroupContent> = {
  // Banners
  'pvc-banner': {
    title: 'PVC Banners',
    tagline: 'The tough, all-weather classic',
    description:
      'Heavy-duty PVC banners printed in full colour, available as solid blockout or wind-friendly mesh. Add hems and eyelets and they are ready to tie onto fences, scaffolds and building fronts.',
    bestFor: ['Fences and scaffolding', 'Grand openings and sales', 'Sporting clubs and events'],
    images: [P('Signage/Road-Streamer-Banner.jpg'), P('Pullup Banners/ASRS Road Streamer Banner.jpg')],
  },
  'fabric-banner': {
    title: 'Fabric Banners',
    tagline: 'Premium dye-sublimated fabric',
    description:
      'Soft, lightweight fabric banners with rich, long-lasting colour. Choose mesh for windy fences, flag fabric for movement, or blockout and stretch fabrics for premium indoor displays.',
    bestFor: ['Feature walls and backdrops', 'Flags and fence wraps', 'Trade shows'],
    images: [P('Signage/Outdoor_poster_Advertise-2022.jpg'), P('Pullup Banners/Pull-up Banner.jpg')],
  },

  // Rigid
  'tekflute-fluted-plastic': {
    title: 'Corflute Signs',
    tagline: 'Lightweight, weatherproof and affordable',
    description:
      'Fluted plastic signs that shrug off rain and sun. The go-to for real estate, election and building-site signage — add holes, eyelets or grass spikes for quick installation.',
    bestFor: ['Real estate and for-sale signs', 'Site and safety signs', 'Events and directions'],
    images: [P('Signage/Corflute Signs.jpg'), P('Signage/Ozkorp_corflute_signs.jpg'), P('Signage/Sydney Gates_Courflute_Signage.jpg')],
  },
  'tekbond-acm': {
    title: 'ACM Aluminium Signs',
    tagline: 'Rigid, flat and built to last',
    description:
      'Aluminium composite panels with a gloss, matt or whiteboard laminate. A professional, long-life finish for shopfronts, building signage and permanent installations.',
    bestFor: ['Shopfront and fascia signs', 'Permanent outdoor signage', 'Whiteboards and noticeboards'],
    images: [P('Signage/ZamZam Pizza_ACM signs.jpeg'), P('Signage/Shop Sign_1.jpg')],
  },
  'tekpvc-foamboard': {
    title: 'PVC Foamboard Signs',
    tagline: 'Smooth, rigid and versatile',
    description:
      'Expanded PVC board with a smooth print surface. Strong enough for indoor wall signs and displays, light enough for easy mounting with stand-offs or tape.',
    bestFor: ['Reception and office signs', 'Retail displays', 'Wayfinding'],
    images: [P('Signage/Reception Signage.jpg'), P('Signage/Signage_indoor_AP.jpg')],
  },
  'tekfoam-foamboard': {
    title: 'Foamboard Displays',
    tagline: 'Featherweight indoor boards',
    description:
      'Foam-core boards in 5 mm and 10 mm for short-term indoor use. Perfect for presentations, easel displays and pop-up promotions.',
    bestFor: ['Presentations and easels', 'Exhibitions', 'In-store promotions'],
    images: [P('Signage/Tripod Easel.jpg'), P('Signage/Indoor_A.jpg')],
  },
  polypropylene: {
    title: 'Polypropylene Signs',
    tagline: 'Flexible, tear-proof and wipeable',
    description:
      'Thin polypropylene sheets that bend without breaking. Great for A-frame inserts, menus, hanging signs and anything that gets handled a lot.',
    bestFor: ['A-frame inserts', 'Menus and price boards', 'Hanging signs'],
    images: [P('Signage/A-Frame-Vibes2.jpg'), P('Signage/Advertising_stand_AFrame.jpg')],
  },
  'screen-board': {
    title: 'Screen Board Signs',
    tagline: 'Economical rigid board',
    description:
      'Budget-friendly rigid board that prints beautifully. Ideal for short-term indoor signage, point-of-sale and display stands.',
    bestFor: ['Point-of-sale', 'Short-term promotions', 'Counter displays'],
    images: [P('Signage/InsideSignage.jpeg')],
  },
  artboard: {
    title: 'Artboard Displays',
    tagline: 'Premium printed card board',
    description:
      '400 gsm artboard printed one or two sides. A crisp, cost-effective option for counter cards, shelf talkers and tent displays.',
    bestFor: ['Counter cards', 'Shelf talkers', 'Event displays'],
    images: [P('Posters/Events_A3.jpg')],
  },
  'corrugated-board': {
    title: 'Corrugated Board',
    tagline: 'Recyclable cardboard displays',
    description:
      'Printed corrugated cardboard in B-flute or E-flute. Ideal for recyclable point-of-sale stands, dump bins and display headers.',
    bestFor: ['Point-of-sale stands', 'Product displays', 'Eco-friendly signage'],
    images: [P('Packaging/Cardboard Box Packaging.jpg')],
  },
  'beer-matt-board': {
    title: 'Beer Mat Board',
    tagline: 'Absorbent board for coasters',
    description: 'Thick absorbent board printed in full colour — cut into coasters or bar mats to put your brand on every table.',
    bestFor: ['Bars and venues', 'Brand promotions', 'Event giveaways'],
  },

  // Roll media
  poster: {
    title: 'Large Posters',
    tagline: 'Satin or tear-proof synthetic',
    description:
      'Full-colour posters up to and beyond A0, printed on satin paper for vivid indoor display or synthetic film when you need water and tear resistance.',
    bestFor: ['Events and promotions', 'Menus and price lists', 'Snap frames and noticeboards'],
    images: [P('Posters/Poster_A1_2022_Full Col.jpg'), P('Posters/Events_posters_3sets.jpg'), P('Signage/SnapPoster_B.jpg')],
  },
  magnet: {
    title: 'Vehicle Magnets',
    tagline: 'Removable signage for cars and vans',
    description:
      'Thick printed magnets with a gloss or matt laminate. Pop them on your vehicle for work and take them off on the weekend.',
    bestFor: ['Cars, utes and vans', 'Tradies and mobile services', 'Fridge and whiteboard magnets'],
    images: [P('Signage/Magnetic_Car_Signs_A.jpg'), P('Signage/MagnetBlack&White_600x400.jpg'), P('Signage/Magnet_MT DriveB_600x400.jpg')],
  },
  blockout: {
    title: 'Blockout Prints',
    tagline: 'Opaque display banner material',
    description: 'Smooth, light-blocking material printed in vibrant colour. A popular choice for pull-up banner graphics and indoor displays.',
    bestFor: ['Pull-up banner graphics', 'Indoor displays', 'Backdrops'],
    images: [P('Pullup Banners/Premium Pull Up Banners_800mm wide x 2,000mm high.jpg'), P('Pullup Banners/Pullup_banner_mock_up_1.jpg')],
  },
  'backlit-film': {
    title: 'Backlit Film',
    tagline: 'Glows in a lightbox',
    description: 'Translucent film designed to be lit from behind, with colours that stay rich and even when the light is on.',
    bestFor: ['Lightboxes', 'Menu boards', 'Illuminated signs'],
    images: [P('Signage/Lightbox Mockup.jpg')],
  },
  canvas: {
    title: 'Canvas Prints',
    tagline: 'Gallery-style printed canvas',
    description: 'Your artwork or photos printed on textured canvas for a premium, painterly look.',
    bestFor: ['Wall art and décor', 'Office and reception walls', 'Gifts'],
    images: [P('Photography/Pho 10.jpg')],
  },

  // Large adhesives
  'one-way-window': {
    title: 'One-Way Vision',
    tagline: 'Graphics outside, clear view inside',
    description:
      'Perforated window film that shows your full-colour graphic from outside while people inside can still see out. Popular on shopfronts and vehicle rear windows.',
    bestFor: ['Shopfront windows', 'Vehicle rear windows', 'Office privacy'],
    images: [P('Signage/One Way Vision Sticker (For Car & Windows).jpg'), P('Signage/Commander Sydney_One way vision sticker.jpg'), P('Signage/Vance Graphix_Car_oneway_vision.jpg')],
  },
  'indoor-floor-display': {
    title: 'Floor Graphics',
    tagline: 'Anti-slip laminated floor stickers',
    description:
      'Printed floor vinyl with an anti-slip laminate, made to be walked on. Guide customers, promote products or mark spacing.',
    bestFor: ['Wayfinding and queues', 'In-store promotions', 'Events and exhibitions'],
    images: [P('Signage/Ad Display_Floor_Avoca Restaurant.jpg'), P('Signage/Boots & Bars Restaurant_Ad Display_Floor.jpg')],
  },
  'monomeric-vinyl-white': {
    title: 'Standard White Vinyl',
    tagline: 'Everyday self-adhesive vinyl',
    description: 'Cost-effective white vinyl for flat surfaces and short-to-medium-term signage indoors or out.',
    bestFor: ['Flat walls and boards', 'Short-term promotions', 'Signs and panels'],
    images: [P('Signage/Outdoor_signage_vinyl_stickers.jpg')],
  },
  'polymeric-air-release-vinyl-white': {
    title: 'Air-Release Vinyl',
    tagline: 'Bubble-free application',
    description: 'Durable polymeric vinyl with air-release channels so it goes on smooth and bubble-free — ideal for larger graphics.',
    bestFor: ['Large wall graphics', 'Vehicle panels', 'Long-term outdoor signs'],
    images: [P('Signage/Van_Wrapping.jpg')],
  },
  'long-term-polymeric-vinyl': {
    title: 'Long-Term Vinyl',
    tagline: 'Built for years outdoors',
    description: 'Premium polymeric vinyl for graphics that need to last in the Australian sun.',
    bestFor: ['Permanent outdoor signage', 'Fleet graphics', 'Building signage'],
    images: [P('Signage/Total Sydney Constructions_Van Wrap.jpg')],
  },
  'cast-wrap-vinyl': {
    title: 'Vehicle Wrap Vinyl',
    tagline: 'Conformable cast vinyl',
    description: 'Cast vinyl that stretches around curves, rivets and recesses — the professional choice for vehicle wraps.',
    bestFor: ['Full and part vehicle wraps', 'Curved surfaces', 'Fleet branding'],
    images: [P('Signage/Total Sydney Constructions_Van Wraps.jpg'), P('Signage/Vehicle Wrapping_Back.jpg')],
  },
  'removable-vinyl-white': {
    title: 'Removable White Vinyl',
    tagline: 'Comes off clean',
    description: 'White vinyl with a removable adhesive, so seasonal or temporary graphics come off without residue.',
    bestFor: ['Seasonal promotions', 'Rental properties', 'Temporary signage'],
    images: [P('Signage/Kushy Mart_Windows Vinyl Stickers.jpg')],
  },
  'repositional-wall-vinyl-white': {
    title: 'Repositionable Wall Vinyl',
    tagline: 'Easy to place, easy to move',
    description: 'Wall vinyl you can lift and reposition while installing — great for DIY feature walls and murals.',
    bestFor: ['Feature walls and murals', 'Offices and classrooms', 'DIY installs'],
    images: [P('Signage/Commander Sydney_Feature wall designs_A.jpg'), P('Signage/WallPaper.jpeg')],
  },
  'repositional-canvas': {
    title: 'Repositionable Canvas',
    tagline: 'Fabric-look wall decals',
    description: 'A canvas-textured self-adhesive that sticks to walls and can be moved without damage.',
    bestFor: ['Wall art', 'Kids rooms and cafés', 'Temporary décor'],
    images: [P('Signage/Commander Sydney_Feature wall designs_B.jpg')],
  },
  'window-display-white': {
    title: 'White Window Display',
    tagline: 'Opaque window graphics',
    description: 'White window vinyl that blocks the view and makes colours pop on glass.',
    bestFor: ['Window advertising', 'Privacy panels', 'Promotions'],
    images: [P('Signage/Cloud Corner_Windows&Street-Signage.jpg')],
  },
  'hi-tack-vinyl-white': {
    title: 'High-Tack Vinyl',
    tagline: 'Sticks to tricky surfaces',
    description: 'Aggressive adhesive vinyl for textured walls, rough surfaces and anywhere standard vinyl won’t hold.',
    bestFor: ['Textured walls', 'Brick and concrete', 'Outdoor equipment'],
  },
  'real-estate-vinyl-white': {
    title: 'Real Estate Vinyl',
    tagline: 'Made for sign boards',
    description: 'Vinyl suited to overlaying real estate and property signboards — quick to apply for “sold” and “auction” updates.',
    bestFor: ['Real estate boards', 'Sold and auction overlays', 'Property signage'],
  },
  'low-surface-energy-vinyl': {
    title: 'Low-Surface-Energy Vinyl',
    tagline: 'For plastics and powder coat',
    description: 'Specialty vinyl that bonds to low-energy surfaces like polypropylene, powder-coated metal and some plastics.',
    bestFor: ['Bins and plastic containers', 'Powder-coated surfaces', 'Equipment labelling'],
  },
  'metallic-silver-vinyl': {
    title: 'Metallic Silver Vinyl',
    tagline: 'Brushed-metal shine',
    description: 'Printed metallic vinyl with an eye-catching silver finish — add white ink to control where the metal shows through.',
    bestFor: ['Premium branding', 'Feature signage', 'Awards and displays'],
  },
  'metallic-holographic-vinyl': {
    title: 'Holographic Vinyl',
    tagline: 'Rainbow holographic effect',
    description: 'Holographic vinyl that shifts colour as the light moves. Add white ink to choose which areas shimmer.',
    bestFor: ['Retail promotions', 'Events', 'Packaging highlights'],
  },
  tekdot: {
    title: 'Dot-Adhesive Vinyl',
    tagline: 'Removable, residue-free wall graphics',
    description: 'Vinyl with a dot-pattern adhesive that is easy to install and removes cleanly from painted walls.',
    bestFor: ['Painted walls', 'Rental spaces', 'Temporary campaigns'],
  },
  tekwalk: {
    title: 'Walk-On Vinyl',
    tagline: 'Floor graphics for footpaths',
    description: 'Textured walk-on vinyl for floors and some outdoor pavements.',
    bestFor: ['Floor promotions', 'Footpaths and entrances', 'Event wayfinding'],
  },
  'window-display-clear': clearVinyl('Window Display'),
  'polymeric-vinyl-clear': clearVinyl('Polymeric Vinyl'),
  'removable-vinyl-clear': clearVinyl('Removable Vinyl'),

  // Stickers
  'monomeric-sticker': {
    title: 'Standard Stickers',
    tagline: 'Everyday custom stickers',
    description: 'Full-colour white vinyl stickers cut to your shape — great value for branding and promotions.',
    bestFor: ['Logo stickers', 'Packaging', 'Giveaways'],
    images: [P('Label Design/Paradise Round Sticker.jpg'), P('Signage/Vinyl Sticker.jpg')],
  },
  'polymeric-air-release-sticker': {
    title: 'Premium Stickers',
    tagline: 'Durable, bubble-free',
    description: 'Polymeric vinyl stickers with air-release adhesive for long life and easy application.',
    bestFor: ['Outdoor stickers', 'Vehicles and equipment', 'Long-term labels'],
  },
  'long-term-polymeric-sticker': {
    title: 'Long-Life Stickers',
    tagline: 'Rated for years outdoors',
    description: 'Premium long-term vinyl stickers made to handle sun and weather.',
    bestFor: ['Outdoor equipment', 'Fleet decals', 'Safety labels'],
  },
  'removable-sticker': {
    title: 'Removable Stickers',
    tagline: 'Peel off without residue',
    description: 'Stickers with removable adhesive for temporary promotions and surfaces you want to keep clean.',
    bestFor: ['Seasonal promos', 'Laptops and devices', 'Temporary labels'],
  },
  'hi-tack-sticker': {
    title: 'High-Tack Stickers',
    tagline: 'Extra-strong adhesive',
    description: 'Stickers with aggressive adhesive for rough, textured or curved surfaces.',
    bestFor: ['Textured surfaces', 'Tools and equipment', 'Outdoor use'],
  },
  'real-estate-sticker': {
    title: 'Real Estate Stickers',
    tagline: 'Sold, leased and auction overlays',
    description: 'Overlay stickers for property signboards.',
    bestFor: ['Sold and leased overlays', 'Auction dates', 'Agent details'],
  },
  'repositional-sticker': {
    title: 'Repositionable Stickers',
    tagline: 'Stick, lift, re-stick',
    description: 'Stickers you can reposition while applying — forgiving and easy for DIY.',
    bestFor: ['Wall decals', 'Classrooms', 'Events'],
  },
  'electrostatic-sticker': {
    title: 'Static Cling Decals',
    tagline: 'No glue — clings to glass',
    description: 'Static cling film that sticks to glass without adhesive and can be reused.',
    bestFor: ['Windows and glass doors', 'Short-term promotions', 'Rego and parking decals'],
  },
  'electrostatic-clear-sticker': {
    title: 'Clear Static Cling',
    tagline: 'Adhesive-free clear decals',
    description: 'Clear static cling film for glass, with options for white ink and two-sided printing.',
    bestFor: ['Window promotions', 'Car windows', 'Reusable displays'],
  },
  'polymeric-clear-sticker': clearSticker('Polymeric'),
  'removable-clear-sticker': clearSticker('Removable'),
  'tekdot-sticker': {
    title: 'Dot-Adhesive Stickers',
    tagline: 'Clean-removing stickers',
    description: 'Stickers with a dot-pattern adhesive that removes cleanly from walls.',
    bestFor: ['Painted walls', 'Rentals', 'Events'],
  },
  'low-surface-energy-sticker': {
    title: 'Stickers for Plastics',
    tagline: 'Bonds to low-energy surfaces',
    description: 'Stickers for polypropylene, powder coat and other hard-to-stick plastics.',
    bestFor: ['Bins and crates', 'Plastic products', 'Equipment'],
  },
  'cast-stretch-sticker': {
    title: 'Conformable Stickers',
    tagline: 'Wraps around curves',
    description: 'Cast vinyl stickers that conform to curves and uneven surfaces.',
    bestFor: ['Helmets and bottles', 'Curved surfaces', 'Vehicles'],
  },
  'metallic-silver-sticker': {
    title: 'Metallic Silver Stickers',
    tagline: 'Silver foil-look stickers',
    description: 'Printed metallic silver stickers with optional white ink for a premium finish.',
    bestFor: ['Premium labels', 'Packaging', 'Awards'],
  },
  'metallic-holographic-sticker': {
    title: 'Holographic Stickers',
    tagline: 'Rainbow shimmer',
    description: 'Holographic stickers that change colour in the light, with optional white ink.',
    bestFor: ['Merch and giveaways', 'Packaging', 'Events'],
  },
};

const pick = <T,>(override: T | undefined | null, fallback: T): T =>
  override == null || (typeof override === 'string' && !override.trim()) || (Array.isArray(override) && !override.length)
    ? fallback
    : override;

/** Built-in copy merged with any admin override (override wins where filled in). */
export const getCategoryContent = (
  slug: string,
  fallbackName: string,
  override?: Partial<CategoryContent>
): CategoryContent => {
  const base = CATEGORY_CONTENT[slug] ?? {
    title: fallbackName,
    tagline: '',
    intro: '',
    image: P('Signage/Shop Sign_1.jpg'),
    presets: PAPER_PRESETS,
  };
  return {
    title: pick(override?.title, base.title),
    tagline: pick(override?.tagline, base.tagline),
    intro: pick(override?.intro, base.intro),
    image: pick(override?.image, base.image),
    presets: pick(override?.presets, base.presets),
  };
};

export const getGroupContent = (
  slug: string,
  fallbackName: string,
  categorySlug: string,
  override?: Partial<GroupContent>,
  categoryOverride?: Partial<CategoryContent>
): GroupContent => {
  const found = GROUP_CONTENT[slug];
  const cat = getCategoryContent(categorySlug, '', categoryOverride);
  const images = pick(override?.images, found?.images?.length ? found.images : [cat.image]);
  return {
    title: pick(override?.title, found?.title ?? fallbackName),
    tagline: pick(override?.tagline, found?.tagline ?? cat.tagline),
    description: pick(override?.description, found?.description ?? cat.intro),
    bestFor: pick(override?.bestFor, found?.bestFor ?? []),
    images,
  };
};

/** Absolute URLs (uploads) pass through; site paths get URL-encoded. */
export const imageSrc = (path: string) => (/^https?:\/\//i.test(path) ? path : publicImage(path));

/** URL-encode a public path that may contain spaces or special characters. */
export const publicImage = (path: string) => path.split('/').map(encodeURIComponent).join('/');
