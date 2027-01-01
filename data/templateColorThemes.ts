export type ColorThemeVibe = 'all' | 'editorial' | 'luxury' | 'vibrant' | 'earthy' | 'minimal' | 'pastel';

export interface TemplateColorTheme {
  id: string;
  name: string;
  vibe: Exclude<ColorThemeVibe, 'all'>;
  colors: [string, string, string, string];
}

export const COLOR_THEME_VIBES: Array<{ id: ColorThemeVibe; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'editorial', label: 'Editorial' },
  { id: 'luxury', label: 'Luxury' },
  { id: 'vibrant', label: 'Vibrant' },
  { id: 'earthy', label: 'Earthy' },
  { id: 'minimal', label: 'Minimal' },
  { id: 'pastel', label: 'Pastel' },
];

export const TEMPLATE_COLOR_THEMES: TemplateColorTheme[] = [
  // Editorial
  { id: 'obsidian-chalk', name: 'Obsidian', vibe: 'editorial', colors: ['#0a0a0c', '#18181b', '#e4e4e7', '#fafafa'] },
  { id: 'midnight', name: 'Midnight', vibe: 'editorial', colors: ['#0f172a', '#1e293b', '#38bdf8', '#f8fafc'] },
  { id: 'nordic', name: 'Nordic', vibe: 'editorial', colors: ['#2e3440', '#3b4252', '#88c0d0', '#eceff4'] },
  { id: 'vogue-noir', name: 'Vogue Noir', vibe: 'editorial', colors: ['#111111', '#262626', '#dc2626', '#f5f5f4'] },
  { id: 'ink-paper', name: 'Newsprint', vibe: 'editorial', colors: ['#f5f2eb', '#e5dec9', '#b91c1c', '#18181b'] },
  { id: 'cobalt-press', name: 'Cobalt Press', vibe: 'editorial', colors: ['#f8fafc', '#e2e8f0', '#1d4ed8', '#0f172a'] },

  // Luxury
  {
    id: 'ny27-artdeco-obsidian-gold',
    name: '2027 Art Deco',
    vibe: 'luxury',
    colors: ['#08080A', '#181512', '#D4AF37', '#FEF08A'],
  },
  {
    id: 'ny27-crossover-royal',
    name: '2027 Crossover',
    vibe: 'luxury',
    colors: ['#0B1124', '#172554', '#F59E0B', '#FFFBEB'],
  },
  { id: 'luxury-gold', name: 'Luxury', vibe: 'luxury', colors: ['#0c0a09', '#1c1917', '#d4af37', '#fafaf9'] },
  { id: 'espresso-silk', name: 'Espresso', vibe: 'luxury', colors: ['#1a120b', '#3c2a21', '#d5cea3', '#faf6f0'] },
  { id: 'emerald-velvet', name: 'Emerald', vibe: 'luxury', colors: ['#042f2e', '#115e59', '#fbbf24', '#f0fdfa'] },
  { id: 'champagne', name: 'Champagne', vibe: 'luxury', colors: ['#fbf8f3', '#efe6d5', '#a16207', '#1c1917'] },
  { id: 'bordeaux', name: 'Bordeaux', vibe: 'luxury', colors: ['#2b0912', '#521122', '#f3d2c1', '#fff5f7'] },
  { id: 'amethyst', name: 'Amethyst', vibe: 'luxury', colors: ['#1a1a2e', '#2e1065', '#7c3aed', '#f5f3ff'] },

  // Vibrant & Kinetic
  {
    id: 'ny27-pop-yellow-cobalt',
    name: '2027 Pop Lab',
    vibe: 'vibrant',
    colors: ['#1D4ED8', '#09090B', '#FACC15', '#FFFFFF'],
  },
  { id: 'neon-cyber', name: 'Neon', vibe: 'vibrant', colors: ['#09090b', '#27272a', '#d946ef', '#22d3ee'] },
  { id: 'acid-lime', name: 'Acid Lime', vibe: 'vibrant', colors: ['#09090b', '#1f2937', '#bef264', '#f9fafb'] },
  { id: 'lagos-night', name: 'Detty Gold', vibe: 'vibrant', colors: ['#0f0720', '#2e1065', '#f59e0b', '#fef3c7'] },
  { id: 'hyper-coral', name: 'Hyper Coral', vibe: 'vibrant', colors: ['#18181b', '#27272a', '#ff5a36', '#fff1f2'] },
  { id: 'electric-indigo', name: 'Volt Blue', vibe: 'vibrant', colors: ['#030712', '#1e1b4b', '#6366f1', '#e0e7ff'] },
  { id: 'solar-flare', name: 'Solar Flare', vibe: 'vibrant', colors: ['#fff7ed', '#fed7aa', '#ea580c', '#431407'] },

  // Earthy & Organic
  { id: 'terracotta', name: 'Terracotta', vibe: 'earthy', colors: ['#fbf5ef', '#ead7c5', '#c2410c', '#292524'] },
  { id: 'matcha-moss', name: 'Matcha', vibe: 'earthy', colors: ['#f3f7f0', '#dbe7d3', '#3f6212', '#1a2e05'] },
  { id: 'sahara-dune', name: 'Sahara', vibe: 'earthy', colors: ['#fdf6ec', '#e9d5b5', '#b45309', '#291d12'] },
  { id: 'solarized', name: 'Solarized', vibe: 'earthy', colors: ['#002b36', '#073642', '#268bd2', '#fdf6e3'] },
  { id: 'forest-pine', name: 'Pine', vibe: 'earthy', colors: ['#0f2419', '#1b3b2b', '#84cc16', '#ecfdf5'] },

  // Minimal & Swiss
  { id: 'corporate', name: 'Corporate', vibe: 'minimal', colors: ['#ffffff', '#f1f5f9', '#2563eb', '#0f172a'] },
  { id: 'swiss-red', name: 'Swiss Red', vibe: 'minimal', colors: ['#fafafa', '#e4e4e7', '#ef4444', '#09090b'] },
  { id: 'monochrome', name: 'Mono Slate', vibe: 'minimal', colors: ['#f4f4f5', '#d4d4d8', '#52525b', '#09090b'] },
  { id: 'architect', name: 'Architect', vibe: 'minimal', colors: ['#e7e5e4', '#d6d3d1', '#0f766e', '#1c1917'] },

  // Pastel & Playful
  { id: 'coquette-rose', name: 'Coquette', vibe: 'pastel', colors: ['#fff1f2', '#ffe4e6', '#e11d48', '#4c0519'] },
  { id: 'lavender-cloud', name: 'Lavender', vibe: 'pastel', colors: ['#f5f3ff', '#ede9fe', '#7c3aed', '#2e1065'] },
  { id: 'mint-sorbet', name: 'Mint Sorbet', vibe: 'pastel', colors: ['#ecfdf5', '#d1fae5', '#059669', '#064e3b'] },
  { id: 'butter-sky', name: 'Butter Sky', vibe: 'pastel', colors: ['#fefce8', '#fef08a', '#0284c7', '#0c4a6e'] },
  { id: 'peach-fuzz', name: 'Peach Cream', vibe: 'pastel', colors: ['#fff7ed', '#ffedd5', '#ea580c', '#431407'] },
];
