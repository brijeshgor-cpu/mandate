// Content health over many careers: how often each card fires, cards that never appear, how many storylines a
// career sees, "boring" months, and how the 3.12 memory systems behave. Usage:
//   node test/content.mjs [careers] [--months 60] [--json out.json]
import * as G from '../js/engine/game.js';
import { Rng } from '../js/engine/rng.js';
import { meters } from '../js/engine/confidence.js';
import { STRATEGIES, pickOption } from './strategies.js';
import { writeFileSync } from 'node:fs';

const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const N = +(process.argv[2] > 0 ? process.argv[2] : 400), MAXM = +arg('--months', 60);
const strategies = Object.keys(STRATEGIES);
const fires = {}, careersWith = {}, stories = [], boring = [], months = [], out = { kept: 0, missed: 0, neglect: 0, grudge: 0, defend: 0, repFirm: 0, repFlip: 0, memo: 0, cards: 0, phase: {} };
const playable = G.LIBRARY.filter(e => !e.chain && !e.dyn && !e.campaign);

for (let i = 0; i < N; i++) {
  const r = new Rng(77_000 + i), strat = strategies[i % strategies.length];
  const s = G.newCareer({ name: 'T', party: 'T', ideology: ['progressive', 'centreleft', 'centrist', 'centreright', 'conservative'][i % 5], difficulty: 'normal', seed: 31_000 + i * 104729 });
  G.startTerm(s, []);
  const seen = new Set(), st = new Set(); let bor = 0, mth = 0, last = meters(s), guard = 0;
  while (s.phase !== 'ended' && guard++ < 4000) {
    if (s.phase === 'brief') {
      const e = G.currentEvent(s); out.cards++; if (e.memo) out.memo++;
      const id = s.queue[s.qi].id; fires[id] = (fires[id] || 0) + 1; seen.add(id);
      const L = G.LIB[id]; if (L.story) st.add(L.story);
      if (id === 'dyn-pledge-kept') out.kept++; if (id === 'dyn-pledge-missed') out.missed++; if (id === 'dyn-neglect') out.neglect++; if (id === 'dyn-grudge') out.grudge++;
      G.choose(s, pickOption(s, r, strat, s.queue[s.qi]));
    } else if (s.phase === 'outcome' || s.phase === 'quiet') {
      if (s.turn >= MAXM) { G.retire(s); break; }
      const ph = G.termPhase(s).key; out.phase[ph] = (out.phase[ph] || 0) + 1;
      const rk = G.reputation(s).key; if (rk === 'firm') out.repFirm++; if (rk === 'flipflop') out.repFlip++;
      G.proceed(s); mth++;
      const now = meters(s), mv = Object.keys(now).reduce((a, k) => a + Math.abs(now[k] - last[k]), 0); last = now;
      if (mv < 2) bor++;
    } else if (s.phase === 'preelection') G.beginCampaign(s);
    else if (s.phase === 'campaign') { if (s.outcome) G.campaignNext(s); else G.campaignChoose(s, pickOption(s, r, strat, s.queue[s.qi])); }
    else if (s.phase === 'result') G.afterElection(s);
    else if (s.phase === 'manifesto') G.startTerm(s, []);
    else if (s.phase === 'budget') G.proceed(s);
    else throw new Error('phase ' + s.phase);
  }
  out.defend += (s.surv?.tp || []).filter(x => /stood by you/.test(x.text)).length;
  for (const id of seen) careersWith[id] = (careersWith[id] || 0) + 1;
  stories.push(st.size); boring.push(mth ? bor / mth : 0); months.push(mth);
}
const mean = a => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length), f1 = v => Math.round(v * 10) / 10, f2 = v => Math.round(v * 100) / 100;
const never = playable.filter(e => !fires[e.id]).map(e => e.id);
const top = Object.entries(careersWith).filter(([id]) => !G.LIB[id].dyn).sort((a, b) => b[1] - a[1]).slice(0, 10).map(([id, n]) => `${id} ${f1(100 * n / N)}%`);
const dynTop = Object.entries(careersWith).filter(([id]) => G.LIB[id].dyn).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([id, n]) => `${id} ${f1(100 * n / N)}%`);
console.log("dynamic cards by share of careers:", dynTop.join(", "));
const res = {
  careers: N, meanMonths: f1(mean(months)), cardsPerCareer: f1(out.cards / N),
  storylinesPerCareer: f1(mean(stories)), boringMonths: f1(100 * mean(boring)) + '%',
  neverSeen: `${never.length} of ${playable.length} playable cards`, neverSeenIds: never.slice(0, 40),
  mostCommon: top,
  memory: {
    pledgesPerCareer: f2((out.kept + out.missed) / N), pledgeKeptRate: f1(100 * out.kept / Math.max(1, out.kept + out.missed)) + '%',
    neglectCardsPerCareer: f2(out.neglect / N), grudgeCardsPerCareer: f2(out.grudge / N), alliesDefendPerCareer: f2(out.defend / N),
    cardsWithMinisterMemory: f1(100 * out.memo / out.cards) + '%', monthsKnownFirm: f1(100 * out.repFirm / mean(months) / N) + '%', monthsKnownForUturns: f1(100 * out.repFlip / mean(months) / N) + '%',
  },
  termPhaseMonths: out.phase,
};
console.log(JSON.stringify(res, null, 2));
const J = arg('--json', null); if (J) writeFileSync(J, JSON.stringify({ ...res, fires }, null, 2));
