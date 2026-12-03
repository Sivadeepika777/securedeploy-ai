import type { AccentColor } from '../types';

export interface AccentThemeOption {
  id: AccentColor;
  label: string;
  shortLabel: string;
  swatch: string;
  lightText: string;
  darkText: string;
}

export const ACCENT_THEMES: AccentThemeOption[] = [
  {
    id: 'cyber-blue',
    label: 'Cyber Blue',
    shortLabel: 'Blue',
    swatch: '#0284c7',
    lightText: '#0369a1',
    darkText: '#38bdf8',
  },
  {
    id: 'neon-purple',
    label: 'Neon Purple',
    shortLabel: 'Purple',
    swatch: '#9333ea',
    lightText: '#7e22ce',
    darkText: '#c084fc',
  },
  {
    id: 'emerald-green',
    label: 'Emerald Green',
    shortLabel: 'Green',
    swatch: '#059669',
    lightText: '#047857',
    darkText: '#34d399',
  },
  {
    id: 'ocean-cyan',
    label: 'Ocean Cyan',
    shortLabel: 'Cyan',
    swatch: '#0891b2',
    lightText: '#0e7490',
    darkText: '#22d3ee',
  },
  {
    id: 'ruby-red',
    label: 'Ruby Red',
    shortLabel: 'Red',
    swatch: '#e11d48',
    lightText: '#be123c',
    darkText: '#fb7185',
  },
  {
    id: 'golden-amber',
    label: 'Golden Amber',
    shortLabel: 'Amber',
    swatch: '#b45309',
    lightText: '#92400e',
    darkText: '#fbbf24',
  },
  {
    id: 'electric-violet',
    label: 'Electric Violet',
    shortLabel: 'Violet',
    swatch: '#7c3aed',
    lightText: '#6d28d9',
    darkText: '#a78bfa',
  },
  {
    id: 'teal',
    label: 'Teal',
    shortLabel: 'Teal',
    swatch: '#0f766e',
    lightText: '#115e59',
    darkText: '#2dd4bf',
  },
  {
    id: 'rose-pink',
    label: 'Rose Pink',
    shortLabel: 'Pink',
    swatch: '#db2777',
    lightText: '#be185d',
    darkText: '#f472b6',
  },
  {
    id: 'arctic-blue',
    label: 'Arctic Blue',
    shortLabel: 'Arctic',
    swatch: '#2563eb',
    lightText: '#1d4ed8',
    darkText: '#60a5fa',
  },
];

export function isValidAccentColor(value: string | null | undefined): value is AccentColor {
  return ACCENT_THEMES.some((t) => t.id === value);
}
