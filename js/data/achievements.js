// Survival milestones. They recognise a career; they never make the next one easier.
// check(s, ctx): ctx.best is the player's previous record on this difficulty, in months.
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
  { id: 'record', name: 'The Record Breaker', desc: 'Beat your personal tenure record.', check: (s, c) => c.best > 0 && s.turn > c.best },
];
