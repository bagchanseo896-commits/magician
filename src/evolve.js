// PROTOTYPE - NOT FOR PRODUCTION
// MAGICIAN: the Cleave grows. It starts small (the owner: the full cut cost too many frames, so smaller is fine, and
// it should feel as if it grows later): a short reach and a little wind. Used, it grows: so many cuts, or nature found
// out (each realisation of a spell counts for a good many cuts), and it goes up a tier with a moment of light on the
// hand and a chime, and a mark in the corner. Kept between visits (localStorage). The tuning panel can force a tier.
// Pure but for that memory: tested (tests/unit/evolve.test.mjs).

/** What each tier is: reach (m), the wind's reach (m), how much of the leaves and dust it throws (1 the most), the
 *  furrow's sods (every so many samples), and how bright the stroke is. Tier 3 is about half the Cleave as it first was. */
export const TIERS = [
  null,
  { reach: 32, wind: 60, throw: 0.3, sods: 8, glow: 0.7 },
  { reach: 42, wind: 80, throw: 0.4, sods: 7, glow: 0.85 },
  { reach: 55, wind: 100, throw: 0.5, sods: 6, glow: 1 },   // (MAGICIAN: the owner: smaller, it cost frames: was 95 m, 190 m, all, every 4)
];
/** How it is earned: cuts made, or spells found (one found counts as FOUND cuts). */
export const GROW = { at: [0, 0, 12, 36], found: 10, force: 0, scale: 1 };

/** The tier for so many cuts and so many spells found. */
export function tierFor(cuts, found, G = GROW) {
  const score = cuts + found * G.found;
  let t = 1;
  for (let k = 2; k < G.at.length; k++) if (score >= G.at[k]) t = k;
  return t;
}

/** The Cleave's measures now: the tier's, times the tuning panel's scale. */
export function measures(tier, G = GROW) {
  const T = TIERS[Math.max(1, Math.min(3, tier))], s = G.scale;
  return { reach: T.reach * s, wind: T.wind * s, throw: T.throw * Math.min(1, s), sods: T.sods, glow: T.glow };
}

export function createEvolve({ store = globalThis.localStorage ?? null, onGrow = () => {} } = {}) {
  const KEY = 'magician.cleave';
  let saved = { cuts: 0, tier: 1 };
  try { const s = JSON.parse(store?.getItem(KEY) ?? 'null'); if (s && Number.isFinite(s.cuts)) saved = { cuts: s.cuts, tier: Math.max(1, Math.min(3, s.tier | 0)) }; } catch { /* (a bad record: start again) */ }
  let found = 0;
  const save = () => { try { store?.setItem(KEY, JSON.stringify(saved)); } catch { /* (no room: not kept) */ } };
  const api = {
    /** the tier in use (the tuning panel's forced one if set) */
    get tier() { return GROW.force >= 1 ? Math.min(3, GROW.force | 0) : saved.tier; },
    get cuts() { return saved.cuts; },
    get m() { return measures(api.tier); },
    /** spells found so far beyond the start (set each frame from the book) */
    found(n) { if (n !== found) { found = n; api.check(); } },
    /** one more cut made */
    cut() { saved.cuts++; api.check(); save(); },
    check() {
      const t = tierFor(saved.cuts, found);
      if (t > saved.tier) { saved.tier = t; save(); onGrow(t); }
    },
    reset() { saved = { cuts: 0, tier: 1 }; save(); },
  };
  return api;
}
