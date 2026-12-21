export const TYPOGRAPHY = {
  fontDisplay: 'Plus Jakarta Sans, sans-serif',
  fontBody: 'DM Sans, sans-serif',
  fontMono: 'JetBrains Mono, monospace',
  scale: {
    hero: '1.5rem',
    section: '1.125rem',
    cardTitle: '0.9375rem',
    body: '0.875rem',
    meta: '0.75rem',
    metricValue: '1.125rem',
  },
  lineHeight: {
    tight: 1.25,
    normal: 1.5,
  },
} as const;

export const SPACING = {
  headerHeightPx: 56,
  sidebarWidthPx: 348,
  containerMaxWidthPx: 1400,
  panelPaddingPx: 20,
  innerGapPx: 12,
  touchTargetMinPx: 40,
} as const;

export const RADII = {
  outerPanelPx: 16,
  innerCardPx: 10,
  buttonPx: 8,
  oscilloscopePx: 12,
} as const;

export const MOTION = {
  fastResponseMs: 160,
  springStiffness: 380,
  springDamping: 30,
  springMass: 1,
} as const;
