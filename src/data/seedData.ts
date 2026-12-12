import type { Perfume } from '@/types';

// Luxury perfume photography (dark editorial style)
const IMG = (id: string) => `https://images.unsplash.com/${id}?q=80&w=900&auto=format&fit=crop`;

export const SEED_PERFUMES: Omit<Perfume, 'id'>[] = [
  {
    name: 'Noir Oud Royale',
    subtitle: 'Smoked oud wrapped in molten amber',
    family: 'Oud & Amber',
    concentration: 'Extrait de Parfum',
    description:
      'A commanding composition of Cambodian oud smoke and golden amber, opened with a whisper of Damascus rose. Matured for six months, it wears like a black velvet cloak — intimate, dark, unforgettable.',
    topNotes: ['Saffron', 'Damascus Rose', 'Bergamot'],
    heartNotes: ['Cambodian Oud', 'Amber', 'Papyrus'],
    baseNotes: ['Leather', 'Tonka Bean', 'Vanilla Absolute'],
    longevity: '12+ Hours',
    sillage: 5,
    image: IMG('photo-1541643600914-78b084683601'),
    inStock: true,
    prices: { '30ml': { AED: 189, LKR: 15500 }, '50ml': { AED: 269, LKR: 22500 }, '100ml': { AED: 419, LKR: 34500 }, discovery: undefined },
  },
  {
    name: 'Velvet Jasmin de Nuit',
    subtitle: 'Midnight jasmine over warm sandalwood',
    family: 'Floral Reserve',
    concentration: 'Eau de Parfum',
    description:
      'Grasse jasmine, hand-picked at dusk, falls into a bed of Mysore sandalwood and soft musk. A luminous white floral with an after-dark soul.',
    topNotes: ['Night-Blooming Jasmine', 'Pear Blossom', 'Pink Pepper'],
    heartNotes: ['Sambac Jasmine', 'Orange Flower', 'Ylang-Ylang'],
    baseNotes: ['Mysore Sandalwood', 'White Musk', 'Benzoin'],
    longevity: '10+ Hours',
    sillage: 4,
    image: IMG('photo-1592945403244-b3fbafd7f539'),
    inStock: true,
    prices: { '30ml': { AED: 149, LKR: 12500 }, '50ml': { AED: 219, LKR: 18500 }, '100ml': { AED: 339, LKR: 28500 }, discovery: undefined },
  },
  {
    name: 'Sole di Amalfi',
    subtitle: 'Sparkling citrus over driftwood',
    family: 'Fresh & Citrus',
    concentration: 'Eau de Parfum',
    description:
      'Sun-ripened Amalfi lemon and green mandarin splash over salty driftwood and vetiver. The Mediterranean at golden hour, bottled.',
    topNotes: ['Amalfi Lemon', 'Green Mandarin', 'Grapefruit'],
    heartNotes: ['Neroli', 'Rosemary', 'Sea Salt Accord'],
    baseNotes: ['Driftwood', 'Vetiver', 'Ambergris'],
    longevity: '8+ Hours',
    sillage: 3,
    image: IMG('photo-1587017539504-67cfbddac569'),
    inStock: true,
    prices: { '30ml': { AED: 129, LKR: 10500 }, '50ml': { AED: 189, LKR: 15900 }, '100ml': { AED: 289, LKR: 23900 }, discovery: undefined },
  },
  {
    name: 'Crème de Vanille Noire',
    subtitle: 'Bourbon vanilla, dark cocoa and rum',
    family: 'Velvet Gourmand',
    concentration: 'Extrait de Parfum',
    description:
      'A decadent gourmand of Madagascan vanilla pods, bitter cacao and aged rum, grounded in smoked tonka. Dessert, worn on skin.',
    topNotes: ['Rum Accord', 'Bitter Almond', 'Candied Orange'],
    heartNotes: ['Madagascan Vanilla', 'Dark Cocoa', 'Heliotrope'],
    baseNotes: ['Smoked Tonka', 'Praline', 'Suede'],
    longevity: '12+ Hours',
    sillage: 4,
    image: IMG('photo-1594035910387-fea47794261f'),
    inStock: true,
    prices: { '30ml': { AED: 159, LKR: 13500 }, '50ml': { AED: 239, LKR: 19900 }, '100ml': { AED: 369, LKR: 30900 }, discovery: undefined },
  },
  {
    name: 'Oud Blanc Immaculé',
    subtitle: 'White oud, cashmere woods, soft amber',
    family: 'Oud & Amber',
    concentration: 'Extrait de Parfum',
    description:
      'The gentle side of oud — creamy white oud swaddled in cashmere woods, ambrette and iris. Serene, radiant, quietly powerful.',
    topNotes: ['Ambrette Seed', 'Iris', 'Cardamom'],
    heartNotes: ['White Oud', 'Cashmere Wood', 'Mock Orange'],
    baseNotes: ['Soft Amber', 'Musk', 'Cedar'],
    longevity: '10+ Hours',
    sillage: 4,
    image: IMG('photo-1615634260167-c8cdede054de'),
    inStock: true,
    prices: { '30ml': { AED: 179, LKR: 14900 }, '50ml': { AED: 259, LKR: 21500 }, '100ml': { AED: 399, LKR: 32900 }, discovery: undefined },
  },
  {
    name: 'The RioX Discovery Set',
    subtitle: 'Five 2ml extraits in a lacquered coffret',
    family: 'Discovery Sets',
    concentration: 'Extrait de Parfum',
    description:
      'Five signature RioX extraits — Noir Oud Royale, Velvet Jasmin, Sole di Amalfi, Vanille Noire and Oud Blanc — presented in a hand-finished lacquered coffret with gold-foiled cards.',
    topNotes: ['Five Signature Openings'],
    heartNotes: ['Five Signature Hearts'],
    baseNotes: ['Five Signature Bases'],
    longevity: 'Sample Size',
    sillage: 3,
    image: IMG('photo-1596462502278-27bfdc403348'),
    inStock: true,
    prices: { '30ml': undefined, '50ml': undefined, '100ml': undefined, discovery: { AED: 95, LKR: 7900 } },
  },
];

export const HERO_IMAGE =
  'https://images.unsplash.com/photo-1523293182086-7651a899d37f?q=80&w=2000&auto=format&fit=crop';
