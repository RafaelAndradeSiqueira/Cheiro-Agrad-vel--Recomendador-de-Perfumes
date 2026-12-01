export const FAMILY_COLORS: Record<string, string> = {
  'Wood & Root': '#8a6a4b',
  'White Bloom': '#d4bd84',
  'Petal Garden': '#d27f95',
  'Green Leaf': '#6e9b5e',
  'Velvet Sweet': '#b5734f',
  'Sunlit Citrus': '#e3b23c',
  'Spice Route': '#b8532f',
  'Orchard Fruit': '#a8455e',
  'Amber & Resin': '#c7832a',
  'Powder Veil': '#a99bc4',
  'Skin Musk': '#c4a593',
  'Smoke & Leather': '#5a4a44',
  'Salt & Mineral': '#6f9aa8',
  'Oud Court': '#5b3444',
};

export const familyColor = (key: string | null | undefined): string =>
  (key && FAMILY_COLORS[key]) || '#9a95a3';

export const FAN_FAMILIES = [
  'Sunlit Citrus',
  'Green Leaf',
  'Petal Garden',
  'White Bloom',
  'Amber & Resin',
  'Wood & Root',
  'Oud Court',
];
