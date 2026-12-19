// Scenario authoring helpers. A scenario is plain data plus optional functions for
// eligibility (cond), weighting (w) and consequence probabilities (later[].p).
//
// ev(id, cat, min, title, text, opts, extra)
//   cat: category label. min: the advising minister's role.
//   extra: { bg, w, cond, cd (cooldown months), once, chain (only reached as a consequence),
//            story (storyline id), recur, say: [advice text per option] }
// o(label, fx, extra)
//   fx: effects (see js/engine/events.js applyFx) or a function (s, ctx) => effects.
//   extra: { tags, lean, vote (controversy 0..1), fail (effects if defeated), later, out, news, hint, risk, act }
// later: [{ ev: id, in: [min, max] months, p: number | (s, ctx) => probability, averted: headline }]
//        [{ fx: effects, in, p, note, news }]
export const ev = (id, cat, min, title, text, opts, extra = {}) => ({ id, cat, min, title, text, opts, ...extra });
export const o = (label, fx, extra = {}) => ({ label, fx, ...extra });
export const P = (base, f) => s => Math.max(0, Math.min(1, base + f(s)));

// ---- Helpers for text that responds to the game (use inside text/out/news functions) ----
const NUM = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
export const words = n => (n >= 0 && n < NUM.length ? NUM[n] : String(n));
export const ord = n => (['zeroth', 'first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth'][n] || n + 'th');
// "four months", "a year", "nine years": how long this government has been in office.
export const inOffice = s => { const m = s.turn || 0; if (m < 12) return m <= 1 ? 'a month' : `${words(m)} months`; const y = Math.floor(m / 12); return y === 1 ? 'a year' : `${words(y)} years`; };
// A varied line that stays the same for this career and month (so the screen doesn't change on redraw).
export const vary = (s, ctx, arr, salt = '') => { let h = (s.seed || 1) ^ (s.turn * 131); for (const ch of String(salt) + (ctx?.m || '')) h = Math.imul(h ^ ch.charCodeAt(0), 16777619); return arr[(h >>> 0) % arr.length]; };
// The minister a scenario is about, and how many times this storyline has involved them before.
export const subj = (s, ctx) => (ctx?.m ? s.people[ctx.m] : null);
export const times = (s, ctx, key) => (subj(s, ctx)?.hist?.[key] || 0);
// Decisions already taken: how often the government has chosen options with a tag (e.g. 'blame', 'inquiry').
export const tagCount = (s, tag) => s.decisions.filter(d => d.tags?.includes(tag)).length;
export const chose = (s, id) => s.decisions.some(d => d.id === id);
