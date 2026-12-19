// Automated players for balance testing. Each scores options from the qualitative
// shape of their effects (the same data the player sees as hints), not from hidden
// outcomes, so they play roughly like people with different priorities.
import { hintsFor } from '../js/engine/events.js';
import { LIB, budgetReview, projectBudget, minister, winChance, canCallEarly } from '../js/engine/game.js';
import { LIMITS } from '../js/engine/economy.js';

const SVC = ['health', 'education', 'transport', 'housing', 'safety', 'environment'];
const fxOf = o => (typeof o.fx === 'function' ? {} : o.fx || {});
const sumG = g => Object.values(g || {}).reduce((a, b) => a + b, 0);
const svcSum = fx => SVC.reduce((a, k) => a + (fx[k] || 0), 0) + (fx.services || 0) * 3;
const money = fx => (fx.cost || 0) + (fx.annual ? fx.annual[0] * fx.annual[1] / 12 : 0);

const MANI = { health: ['health'], education: ['education'], housing: ['housing', 'homes'], crime: ['safety'], transport: ['transport'], carbon: ['green', 'environment'], standing: ['influence'], growth: ['growth', 'economy'], jobs: ['unemployment'], debt: ['cost'], balance: ['cost'], tax: [] };

// Survival levers: capital, backbench unrest, fatigue, plots, crisis relief and U-turns.
const sv = (fx, w) => (fx.pc || 0) * w.pc - (fx.bb || 0) * w.bb - (fx.fatigue || 0) * w.fat - (fx.plot || 0) * w.plot + ((fx.relief || 0) * 2 + (fx.hold || 0) * 0.5) * w.cr - (fx.reversal || 0) * w.rev;
const cmV = o => (typeof o.cm === 'number' ? o.cm : 0);

export const STRATEGIES = {
  popularity: { label: 'Popularity-first', score: (s, o, fx) => (fx.approval || 0) * 2 + sumG(fx.groups) * 0.3 + (fx.campaign || 0) * 60 - (o.vote ? 0.5 : 0) },
  fiscal: { label: 'Economy-first', score: (s, o, fx) => -money(fx) * 0.6 + (fx.credibility || 0) * 1.2 + (fx.economy || 0) * 1.5 + (fx.growth || 0) * 5 - (fx.inflation || 0) * 2 - (fx.unemployment || 0) * 4 + (fx.approval || 0) * 0.3 + sv(fx, { pc: 0.03, bb: 0.05, fat: 0.1, plot: 1, cr: 0.5, rev: 1 }) },
  services: { label: 'Public service investment', score: (s, o, fx) => svcSum(fx) * 1.2 + (fx.homes || 0) * 3 + (fx.approval || 0) * 0.4 - money(fx) * 0.08 },
  survival: { label: 'Political survival', score: (s, o, fx) => (fx.loyalty || 0) * 2 + (fx.approval || 0) * 1.2 + (fx.credibility || 0) * 0.5 - (o.vote ? o.vote * 4 : 0) + (fx.campaign || 0) * 50 + sv(fx, { pc: 0.08, bb: 0.35, fat: 0.3, plot: 6, cr: 1, rev: 1 }) + cmV(o) * 5 - (o.act === 'lameduck' ? 20 : 0) },
  manifesto: { label: 'Manifesto-focused', score: (s, o, fx) => s.manifesto.reduce((a, m) => a + (MANI[m] || []).reduce((b, k) => b + (k === 'cost' ? -money(fx) * 0.4 : k === 'unemployment' ? -(fx[k] || 0) * 8 : (fx[k] || 0)), 0), 0) * 1.5 + (fx.approval || 0) * 0.5 + (o.tags?.includes('taxdown') && s.manifesto.includes('tax') ? 3 : 0) },
  random: { label: 'Random', score: () => 0, random: true },
  hints: { label: 'Balanced (visible hints only)', hintsOnly: true },
  balanced: { label: 'Balanced', score: (s, o, fx) => base(fx, o) + sv(fx, { pc: 0.08, bb: 0.15, fat: 0.2, plot: 3, cr: 1.5, rev: 2 }) + cmV(o) * 4 - (o.act === 'lameduck' ? 10 : 0) },
  // A skilled player who reads the situation: what matters most depends on where the danger is.
  adaptive: { label: 'Skilled adaptive', score: (s, o, fx) => {
    const V = s.surv || {}, w = { pc: V.pc < 20 ? 0.3 : V.pc > 70 ? 0.03 : 0.1, bb: V.bbStage >= 2 ? 0.45 : 0.15, fat: 0.3, plot: V.plot ? 5 + V.plot.stage * 2 : 1, cr: 1 + (V.crises || []).reduce((a, c) => Math.max(a, c.stage), 0), rev: s.cred < 45 ? 4 : 1.5 };
    const danger = (V.score || 35) > 55;
    let v = base(fx, o) + sv(fx, w) + (fx.loyalty || 0) * (danger ? 0.8 : 0) + (fx.credibility || 0) * (s.cred < 45 ? 0.6 : 0) - (o.vote && danger ? 1 : 0);
    if (o.act === 'contest') v += (typeof o.cm === 'number' ? o.cm * Math.min(1, (V.pc || 0) / Math.max(1, -(fx.pc || 0) || 1)) : o.cm === 'speech' ? (s.ind.approval - 45) / 18 : 0.15) * 8;
    if (o.act === 'confidence') v += (o.cm?.oth ? (s.flags.minority ? 3 : 1) : 0) + (o.cm?.reb ? (V.bb > 50 ? 2.5 : 1) : 0) + ((V.pc || 0) < -(fx.pc || 0) ? -3 : 0);
    if (o.act === 'lameduck') v -= 20;
    return v;
  } },
};

export function pickOption(s, r, strat, item) {
  const ev = LIB[item.id];
  const S = STRATEGIES[strat];
  if (S.random) return r.int(0, ev.opts.length - 1);
  if (S.hintsOnly) { // what a sensible player can infer from the briefing card alone
    const W = { good: 1, bad: -1.1, warn: -0.35, info: 0 };
    let best = 0, bv = -1e9;
    ev.opts.forEach((o, i) => { if (o.act === 'resign' || o.act === 'election') return; const v = hintsFor(s, o).reduce((a, h) => a + W[h.c], 0) + r.normal() * 0.5; if (v > bv) { bv = v; best = i; } });
    return best;
  }
  let best = 0, bv = -1e9;
  ev.opts.forEach((o, i) => {
    if (o.act === 'resign' || o.act === 'election') return;
    const v = S.score(s, o, fxOf(o)) + r.normal() * 0.6; // people are not perfectly consistent
    if (v > bv) { bv = v; best = i; }
  });
  return best;
}

function base(fx, o) { return (fx.approval || 0) + (fx.loyalty || 0) * 0.7 + svcSum(fx) * 0.5 + (fx.economy || 0) + (fx.stability || 0) + (fx.influence || 0) * 0.6 + (fx.credibility || 0) * 0.6 + (fx.growth || 0) * 3 - money(fx) * 0.25 + (fx.campaign || 0) * 40 - (o.vote ? 0.6 : 0); }

// Between months: the survival-minded players call an election when the polls are kind.
export function beforeMonth(s, r, strat, G) {
  if (!['survival', 'adaptive'].includes(strat) || !G.canCallEarly(s) || s.surv?.lameDuck) return;
  const lead = s.vi.gov - s.vi.opp;
  if ((strat === 'survival' && s.termTurn >= 40 && s.turn % 3 === 0 && lead > 6) || (strat === 'adaptive' && s.termTurn >= 30 && lead > 4 && (s.surv?.score || 0) > 45)) G.callEarly(s);
}

const step = k => LIMITS[k][2];
export function budgetFor(s, r, strat) {
  const b = { ...s.budget };
  const P = () => projectBudget(s, b);
  const adj = (k, d) => { b[k] = Math.max(LIMITS[k][0], Math.min(LIMITS[k][1], b[k] + d)); };
  switch (strat) {
    case 'popularity': if (P().deficitPct < 5.5) adj('incomeTax', -1); adj('health', 0.2); break;
    case 'fiscal': { let n = 0; while (P().deficitPct > 1 && n++ < 12) { adj('welfare', -0.1); adj('incomeTax', 0.5); adj('defence', -0.05); } break; }
    case 'services': adj('health', 0.4); adj('education', 0.3); adj('infrastructure', 0.2); if (P().deficitPct > 5) adj('incomeTax', 1); break;
    case 'survival': break;
    case 'manifesto': {
      const m = s.manifesto;
      if (m.includes('health')) adj('health', 0.4); if (m.includes('education')) adj('education', 0.35);
      if (m.includes('housing') || m.includes('transport') || m.includes('growth')) adj('infrastructure', 0.35);
      if (m.includes('carbon')) adj('environment', 0.4); if (m.includes('standing')) adj('defence', 0.3);
      if (m.includes('crime')) adj('welfare', 0.2);
      if (m.includes('tax')) adj('incomeTax', -1);
      if (m.includes('debt') || m.includes('balance')) { let n = 0; while (P().deficitPct > 1.5 && n++ < 10) { adj('welfare', -0.1); adj('defence', -0.05); adj('corpTax', 0.5); } }
      break;
    }
    case 'random': for (const k in LIMITS) if (r.chance(0.3)) adj(k, (r.next() - 0.5) * 6 * step(k) * 2); break;
    case 'hints': case 'balanced': case 'adaptive': {
      const d = P().deficitPct;
      if (d > 3.5) { adj('incomeTax', 0.5); adj('welfare', -0.2); }
      else if (d < 1.5) { adj('health', 0.3); adj('education', 0.2); adj('infrastructure', 0.2); }
      else { adj('health', 0.1); adj('infrastructure', 0.1); }
      break;
    }
  }
  return b;
}

export const MANIFESTO_PREF = {
  popularity: ['health', 'tax', 'housing', 'jobs', 'crime'],
  fiscal: ['debt', 'balance', 'growth', 'jobs', 'standing'],
  services: ['health', 'education', 'transport', 'housing', 'crime'],
  survival: ['jobs', 'growth', 'crime', 'health', 'standing'],
  balanced: ['health', 'growth', 'education', 'jobs', 'carbon'],
  hints: ['health', 'growth', 'education', 'jobs', 'carbon'],
  adaptive: ['health', 'growth', 'jobs', 'crime', 'education'],
};
