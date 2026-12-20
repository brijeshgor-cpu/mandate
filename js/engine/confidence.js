// The four confidence meters: Cabinet, Backbenchers, Media and Public. Every premiership starts with each at
// 69%. They are a plain view of the forces the survival engine already weighs (cabinet relations and plots,
// party loyalty and backbench unrest, credibility and scandal, approval and the polls), so a falling meter
// always means real danger from that quarter:
//   Cabinet low      → plots, resignations and a cabinet-backed challenge
//   Backbenchers low → rebellions, letters, a backbench challenge or a lost confidence vote
//   Public low       → poll leads for the opposition and a lost election
//   Media low        → scandals that bite harder and drag the other three down
// Every decision's effect on each meter is logged, so the player can see exactly what moved them.
import { cabinetConfidence, strongestRival } from './survival.js';

export const METERS = [
  { k: 'cabinet', label: 'Cabinet', who: 'your cabinet' },
  { k: 'backbench', label: 'Backbenchers', who: 'your MPs' },
  { k: 'media', label: 'Media', who: 'the press' },
  { k: 'public', label: 'Public', who: 'the public' },
];
export const START = 69;
const clamp = (v, a = 1, b = 99) => Math.max(a, Math.min(b, v));

// How much a leadership plot weighs on the cabinet at each stage (the last stages are the dangerous ones).
const PLOT = [0, 3, 7, 12, 20, 30]; // smoothed in 3.1.1: one stage costs 6–12 points, not 21
// How dangerous the most ambitious colleague is (0–6), as the survival engine weighs it.
function rivalThreat(s) {
  const rv = strongestRival(s); if (!rv) return 0;
  return Math.max(0, Math.min(6, (rv.amb - 60) * 0.06 + (rv.pop - 50) * 0.08 + (rv.grudge ? 1.5 : 0)));
}
// Relations above 62 still count, at a third of the rate, so a warm cabinet can still warm or cool.
const softCap = x => (x > 62 ? 62 + (x - 62) * 0.35 : x);
// The cabinet's reaction to your recent decisions (set in events.js), fading by a tenth a month.
export function cabinetMood(s, d) { const c = C(s); c.mood = clamp((c.mood || 0) + d, -12, 6); }
// The average starting signal for each meter (400 careers, 3.12.9).
const REF = { cabinet: 13.0, backbench: 25.3, media: 69.6, public: 43.1 };
// The underlying signal for each meter. Higher is better.
export function raw(s) {
  const V = s.surv || {}, plot = V.plot ? V.plot.stage : 0;
  const recentScandals = (V.scandalT || []).filter(t => s.turn - t < 9).length;
  return {
    cabinet: softCap(cabinetConfidence(s)) * 0.5 + (s.conf?.mood || 0) - PLOT[plot] * 1.2 - rivalThreat(s) * 3 - (V.feud || 0) * 0.1 - (V.resigns || []).filter(t => s.turn - t < 6).length * 5,
    backbench: s.ind.loyalty * 0.8 - (V.bb ?? 28) * 0.8 - (V.bbStage || 0) * 3 - (s.parl?.defeats || []).filter(t => s.turn - t < 12).length * 3,
    media: s.cred * 1.2 - recentScandals * 6,
    public: s.ind.approval * 0.7 - ((s.vi?.opp ?? 0) - (s.vi?.gov ?? 0)) * 0.9,
  };
}

export function initConfidence(s) {
  // Half anchored to a typical start, so the meters show where you really stand: a career that starts with a
  // dangerous rival starts with an uneasy cabinet, and that rival settling down can't lift it to the 90s.
  const V = s.surv, feud = V?.feud; if (V) V.feud = 0; // the opening feud with your rival shows as an early dip, not the baseline
  const r0 = raw(s), base = {}; if (V) V.feud = feud; for (const m of METERS) base[m.k] = 0.5 * r0[m.k] + 0.5 * REF[m.k];
  s.conf = { base, log: { cabinet: [], backbench: [], media: [], public: [] }, hist: [], last: null, shown: null };
  s.conf.hist.push({ t: s.turn, ...meters(s) });
  s.conf.last = meters(s); s.conf.shown = { ...s.conf.last };
  return s.conf;
}
const C = s => s.conf || initConfidence(s);

// Current meters, 1–99, starting at 69.
export function meters(s) {
  const c = s.conf; if (!c) return { cabinet: START, backbench: START, media: START, public: START };
  const r = raw(s), out = {};
  for (const m of METERS) out[m.k] = clamp(START + r[m.k] - c.base[m.k]);
  return out;
}

// Record what one decision (or the month's events) did to each meter. Returns the deltas.
// Changes are logged against the value last logged (c.shown), so small moves under a point add up until they
// reach a whole point and the log always explains the meter's movement. `card` is the month's briefing title,
// so a month's knock-on effects can be read against the story that caused them.
export function logImpact(s, before, title, kind = 'decision', card) {
  const c = C(s), now = meters(s), d = {};
  c.shown ||= { ...(c.last || before) };
  for (const m of METERS) {
    const x = Math.round(now[m.k] - c.shown[m.k]);
    if (Math.abs(x) >= 1) {
      d[m.k] = x; c.shown[m.k] += x;
      c.log[m.k].push({ t: s.turn, h: typeof title === 'function' ? title(m.k, x) : title, d: x, kind, card: card ?? (kind === 'decision' ? title : undefined) });
      if (c.log[m.k].length > 60) c.log[m.k].shift();
    }
  }
  c.last = now;
  return d;
}

// End of the month: whatever moved the meters outside your decisions (the economy, crises, plots, polls).
export function monthTick(s, monthLabel) {
  const c = C(s);
  const V = s.surv || {}, plot = V.plot?.stage || 0;
  const LBL = {
    cabinet: d => (d < 0 && plot >= 3 ? 'A plot against you is gathering pace' : d < 0 ? 'Grumbling around the cabinet table' : 'Cabinet settles down'),
    backbench: d => (d < 0 ? (V.bbStage >= 2 ? 'Backbench rebellion grows' : 'Mood on the backbenches sours') : 'The backbenches calm down'),
    media: d => (d < 0 ? 'A rough month in the papers' : 'A kinder month in the papers'),
    public: d => (d < 0 ? (s.econ?.growth < 0 ? 'Polls slide as the economy struggles' : 'Polls slip') : 'Polls improve'),
  };
  if (c.mood) c.mood *= 0.85;
  const card = [...(s.decisions || [])].reverse().find(x => x.t === s.turn)?.title;
  if (c.last) logImpact(s, c.last, monthLabel || ((k, d) => LBL[k](d)), 'month', card);
  c.hist.push({ t: s.turn, ...meters(s) });
  if (c.hist.length > 400) c.hist.shift();
  c.last = meters(s);
}

// Words for a meter, and a one-line read of it.
export const moodWord = v => (v >= 75 ? 'Enthusiastic' : v >= 62 ? 'Supportive' : v >= 50 ? 'Broadly content' : v >= 40 ? 'Uneasy' : v >= 28 ? 'Restless' : v >= 16 ? 'Hostile' : 'In revolt');
export const tone = v => (v >= 55 ? 'good' : v >= 38 ? 'warn' : 'bad');
const READ = {
  cabinet: [[62, 'Cabinet is solid. You have room to spend political capital.'], [45, 'Cabinet is behind you, for now. Keep the big beasts onside.'], [30, 'Ministers are hedging their bets. Watch your most ambitious colleague.'], [0, 'Cabinet is preparing for life after you. A coup is close.']],
  backbench: [[62, 'The backbenches are quiet and the whips are bored.'], [45, 'Some grumbling in the tea room. Nothing the whips can’t handle.'], [30, 'MPs are restless. Rebellions are likely; letters are being drafted.'], [0, 'Your MPs are collecting names for a challenge.']],
  media: [[62, 'The press is giving you the benefit of the doubt.'], [45, 'Coverage is mixed. One bad story could set the tone.'], [30, 'The papers smell blood. Every mistake becomes a story.'], [0, 'The media has decided you are finished, and is writing accordingly.']],
  public: [[62, 'The public is broadly with you. Strong ground to fight from.'], [45, 'Voters are unconvinced but listening.'], [30, 'The public is turning. An election now would be dangerous.'], [0, 'Voters want you gone. Your MPs fear for their seats.']],
};
export const meterRead = (k, v) => READ[k].find(([min]) => v >= min)[1];

// Weakest and strongest meter, for the summary tiles.
export function extremes(s) {
  const m = meters(s), arr = METERS.map(x => ({ ...x, v: m[x.k] })).sort((a, b) => a.v - b.v);
  return { weak: arr[0], strong: arr[arr.length - 1] };
}

// Which meter a career's ending belongs to.
export const ENDING_METER = { ousted_cab: 'cabinet', resigned_ult: 'cabinet', ousted_bb: 'backbench', confidence: 'backbench', lost_conf: 'backbench', resigned_ch: 'backbench', lost: 'public', resigned_debt: 'public' };
