// Survival milestones. They recognise a career; they never make the next one easier.
// check(s, ctx): ctx.best is the player's previous record on this difficulty, in months.
const tagN = (s, tag) => s.decisions.filter(d => d.tags?.includes(tag)).length;
export const ACHIEVEMENTS = [
  { id: 'first100', name: 'First 100 Days', desc: 'Complete your fourth month in office.', check: s => s.turn >= 4 },
  { id: 'survivor', name: 'Political Survivor', desc: 'Survive one year.', check: s => s.turn >= 12 },
  { id: 'odds', name: 'Against the Odds', desc: 'Survive a leadership challenge.', check: s => (s.surv?.challengesWon || 0) >= 1 },
  { id: 'midterm', name: 'Mid-Term Survivor', desc: 'Survive two and a half years.', check: s => s.turn >= 30 },
  { id: 'full', name: 'Full Mandate', desc: 'Complete a five-year term.', check: s => s.turn >= 60 },
  { id: 'comeback', name: 'The Comeback', desc: 'Recover from a Critical leadership status to Stable or better.', check: s => !!s.surv?.comeback },
  { id: 'second', name: 'Second Mandate', desc: 'Win re-election.', check: s => s.termRecords.some(t => t.result !== 'lost') },
  { id: 'decade', name: 'A Decade in Power', desc: 'Survive ten years.', check: s => s.turn >= 120 },
  { id: 'veteran', name: 'Political Veteran', desc: 'Win three elections in a row.', check: s => { let n = 0, b = 0; for (const t of s.termRecords) { n = t.result !== 'lost' ? n + 1 : 0; b = Math.max(b, n); } return b >= 3; } },
  // The comic ones: they mark what happened, and give nothing back.
  { id: 'c-blame', comic: 1, name: 'It Was Like That When I Got Here', desc: 'Blame your predecessors five times.', check: s => tagN(s, 'blame') >= 5 },
  { id: 'c-inquiry', comic: 1, name: 'Lessons Will Be Learned', desc: 'Launch five independent inquiries.', check: s => tagN(s, 'inquiry') >= 5 },
  { id: 'c-stable', comic: 1, name: 'Strong and Stable-ish', desc: 'Survive twelve months in a row with critically low party loyalty.', check: s => (s.comic?.lowLoyBest || 0) >= 12 },
  { id: 'c-door', comic: 1, name: 'The Revolving Door', desc: 'Sack five ministers.', check: s => (s.sackedCount || 0) >= 5 },
  { id: 'c-conf', comic: 1, name: 'Full Confidence, Apparently', desc: 'Win a confidence vote in parliament.', check: s => (s.surv?.confWon || 0) >= 1 },
  { id: 'c-nothing', comic: 1, name: 'Nothing to See Here', desc: 'Still be in office a year after a ministerial scandal.', check: s => (s.surv?.scandalT || []).some(t => s.turn - t >= 12) },
  { id: 'c-uturn', comic: 1, name: 'The Art of the U-Turn', desc: 'Make three policy reversals.', check: s => (s.surv?.reversals || []).length >= 3 },
  { id: 'c-week', comic: 1, name: 'A Very Long Week', desc: 'Face two serious crises in the same month.', check: s => (s.comic?.longWeek || 0) >= 1 },
  { id: 'c-last', comic: 1, name: 'The Last One Standing', desc: 'Lose three cabinet ministers in six months, by resignation or reshuffle, and still be in office three months later.', check: s => (s.comic?.lastOne || 0) >= 1 },
  { id: 'c-advice', comic: 1, name: 'Against All Advice', desc: 'Overrule your ministers five times and have it work out.', check: s => (s.againstAdvice || 0) >= 5 },
  { id: 'c-temp', comic: 1, name: 'Temporary Measure', desc: 'Keep an emergency measure in place for more than two years.', check: s => (s.surv?.emerg || []).some(t => s.turn - t > 24) },
  { id: 'c-opp', comic: 1, name: 'A Career in Opposition', desc: 'Lose a general election within your first year.', check: s => !!s.ended && ['lost', 'lost_conf'].includes(s.ended.detail) && s.turn < 12 },
  { id: 'record', name: 'The Record Breaker', desc: 'Beat your personal tenure record.', check: (s, c) => c.best > 0 && s.turn > c.best },
];
