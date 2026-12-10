// The site's dark look (skyhook-fantasy-web globals.css, the .dark palette).
export const colors = {
  background: '#08080b',
  foreground: '#ffffff',
  muted: 'rgba(255, 255, 255, 0.6)',
  faint: 'rgba(255, 255, 255, 0.4)',
  border: 'rgba(255, 255, 255, 0.1)',
  surface: '#1b1b20',
  row: '#27272d',
  rowAlt: '#222227',
  field: '#121216',
  nav: '#0b1826',
  highlight: '#1e3a5f',
  destructive: '#ff6b5b',
  vip: '#f3d77a',
  swish: '#5b74e6',
  rings: '#b8891f',
  // A game's fantasy points (bad, average, good) and where a price is heading.
  scoreLow: '#f87171',
  scoreMid: '#fbbf24',
  scoreHigh: '#4ade80',
  trendUp: '#4ade80',
  trendMayUp: '#facc15',
  trendMayDown: '#fb923c',
  trendDown: '#f87171',
  google: '#ffffff',
  discord: '#5865f2',
} as const;

export const fonts = {
  regular: 'Geist_400Regular',
  medium: 'Geist_500Medium',
  semibold: 'Geist_600SemiBold',
  bold: 'Geist_700Bold',
} as const;

export const radius = { sm: 8, md: 12, lg: 20 } as const;
