# MANDATE — design notes

How the game is built and why the simulation works the way it does.

## 1. Architecture

| Layer | Files | Rule |
|---|---|---|
| Engine | `js/engine/*.js` | Pure functions over one state object. No DOM, no `Math.random`. Runs in Node and the browser. |
| Data | `js/data/world.js`, `modes.js`, `scenarios/*.js` | Content only. Adding a scenario never touches the engine. |
| UI | `js/ui/app.js`, `charts.js`, `store.js` | Reads state, calls the public API in `game.js`, re-renders. |

`game.js` is the only API the UI and tests use: `newCareer`, `beginMonth`, `choose`, `proceed`, `endMonth`,
`submitBudget`, `reshuffle`, `callElection`, `runElection`, `endCareer`, and so on.

## 2. State

One plain JSON object (`state.js → newState`). It holds the RNG state (`s.rng`), so a save restores the exact future:
the same choices give the same results. Anything derived (manifesto definitions, labels) is looked up by id, never
stored as functions. Saves carry `SAVE_VERSION` for migrations.

## 3. The month

1. Pending consequences that are due are re-checked and may fire (or be averted).
2. Cabinet behaviour: ministers may leak, threaten to resign, row or plot.
3. Forced events: bailout when debt passes 150% of GDP or the risk premium 5.5 points; confidence votes after defeats.
4. Up to two briefings are drawn (weighted, see §5). Budget month once a year.
5. The player decides; immediate effects apply, delayed ones are queued.
6. Economy, services, indicators, opposition and polling update.
7. Headlines are written; autosave.

## 4. Simulation rules

**Indicators are not budgets of points.** Each moves a fraction of the way toward a target computed from the state
(the economy from growth, inflation, unemployment and confidence; services from effective spending and staffing;
approval from all of them). Decisions mostly change the underlying state, so effects persist and interact.
`nudge()` gives diminishing movement near 0 and 100.

**Approval vs expectations.** Approval responds to indicators relative to `s.expect`, which rises slowly toward what the
public has experienced. Good governments must keep improving; a honeymoon fades; term fatigue grows. This removed
runaway 90%+ approval in testing.

**Economy.** Spending works through lagged "effective" spending (one-eighth closer each month). Growth comes from
productivity, a global cycle, fiscal impulse and tax drag; unemployment follows growth (Okun); an independent central
bank sets rates from inflation; debt raises a market risk premium (capped at 9 points) and the average borrowing cost
(0.3–18%). Revenue has a Laffer-style turn at high rates. Costs in events are written for a 2,000bn economy and scaled.

**No exploits.** Budgets with a deficit over 10% of GDP are refused by markets. Emergency spending draws reserves, then
debt with a credibility hit. Repeating the same kind of decision within 12 months has diminishing effect (0.82ⁿ).

**Voting intention ≠ approval.** Each of eight groups votes by a logistic function of its approval, ideological
affinity, credibility, manifesto delivery, opposition strength and fatigue. Seats use a cube-style law (exponent 2.4).

**Party.** Eight factions react to the tags on each decision (+4 liked, −5 disliked). Loyalty follows factions,
approval, majority, the poll gap, sackings and term length. Low loyalty brings rebellions, confidence votes and
leadership challenges.

**Cabinet.** Competence scales event effects (good ministers amplify gains and soften losses). New ministers have a
three-month settling penalty. Ambitious, disloyal ministers plot; low integrity means scandal risk. Sacking costs
loyalty in proportion to the minister's popularity and faction.

## 5. Event schema

Every scenario is `ev(id, category, minTurn, title, text, options, extra)` in `js/data/scenarios/_h.js`.

| Field | Meaning |
|---|---|
| `when(s)` | eligibility |
| `weight` / `w(s)` | base weight or function of state |
| `cool`, `once`, `max` | cooldown in months; one-off; lifetime cap |
| `story` | storyline group (repeat penalty) |
| `role` | minister who advises; their attributes scale effects |
| option `fx` | immediate effects (indicators, econ, services, groups, cost, annual commitments, seats…) |
| option `later` | `[{in, p, ev | fx}]` delayed consequences; `p` may be a function re-checked when due |
| option `tags` | read by factions, diminishing returns and legacy |
| option `lean`, `vote` | ideological position; needs a Commons vote |

Selection weight = base × eligibility × cooldown × category repetition × storyline penalty. Diagnostics shows every
weight. `scenarios/index.js` validates duplicate ids and unknown follow-up targets at load.

**Library:** 177 events (169 playable, the rest dynamic or forced), 45 storylines in 25 connected groups,
77 with delayed consequences.

Players see qualitative hints only (`hintsFor`: "costly", "popular with pensioners", "risky"), never numbers, before
deciding.

## 6. Legacy

Separate from approval. Eight components scored 0–100 against the country you inherited (50 = unchanged): economy .18,
services .18, fiscal .12, stability .10, influence .08, manifesto .14, integrity .10, long-term .10. Short careers are
shrunk toward 50. Titles come from the pattern of components, not the score alone.

## 7. Visual system

Deep navy, off-white and muted gold; green/amber/red only for performance. Newsreader for headlines and the
wordmark, Inter for data. Light and dark themes (system default, manual toggle). Bottom bar on phones, sidebar from
900px. Progressive disclosure: background, party reaction and minister advice sit behind taps. Reduced motion is
respected; buttons are 44px+.

## 8. Balance results (v0.1, before the survival redesign; see 8b)

| Strategy | Election win % | Survive 1st term % | Legacy | Months |
|---|---|---|---|---|
| Popularity-first | 59.9 | 98.7 | 45.4 | 143 |
| Fiscal responsibility | 48.0 | 82.7 | 57.8 | 102 |
| Public service investment | 62.2 | 96.7 | 63.5 | 150 |
| Political survival | 64.9 | 94.0 | 53.9 | 139 |
| Manifesto-focused | 67.2 | 93.3 | 59.5 | 158 |
| Random | 34.9 | 92.0 | 52.9 | 88 |
| Balanced (visible hints only) | 73.7 | 98.0 | 67.1 | 191 |
| Balanced (reads hidden effects) | 75.0 | 99.3 | 69.7 | 211 |

- Ideologies: election wins 62.3–64.9%, legacy 56.4–60.4. No built-in advantage.
- Difficulty: easy 75% / normal 63% / hard 39% election wins. Legacy is similar because it measures improvement on
  what you inherited.
- Economy: inflation P90 5%, unemployment P90 8.4%, end debt P10–P90 42–108% of GDP; indicators at 5 or 95 in 0.3% of months.
- Repetition: no non-recurring event more than 3 times in a career.
- All 14 legacy titles occur.

**Judgement calls.**
- Balanced play scores best. That's intended: the game rewards good all-round government. It doesn't guarantee
  success (it still loses one election in four), and the hints-only bot is close behind, so reading the hidden
  effects isn't required.
- Popularity-first wins elections but leaves the weakest legacy: the two scores measure different things by design.
- Fiscal hawks lose more first terms; austerity is politically hard, which matches the brief's "no easy route".

## 8b. Survival design (v0.2, replaced by 8c)

The score is time in office. A threat score (0–100) combines loyalty (60 − L)×0.9, approval (48 − A)×0.5,
poll deficit ×0.8, years in office ×7.5, sacked ministers ×2, Commons defeats in the last year ×4 and a
honeymoon in the first six months of a term, around a base of 40. Above 42 a leadership challenge can come
any month: chance = 0.45 × ((T − 42)/58)^1.5, capped at 40%. The PM's chance of winning is a logistic of
(60 − T)/10 less the challenger's popularity.

Results (1,200 bot careers): median tenure 50 months on Standard, 74 on Relaxed, 25 on Brutal; 10th–90th
percentile 19–83 months overall; 89% of careers end with the party removing the PM; best strategy (balanced)
66 months median vs random 27. Elections are reached in fewer than half of careers and are won ~88% of the
time when reached (survivors are strong governments); on Brutal 45%.

Why time weighs so much: without it, a competent government never falls. It is the mechanism that makes
power temporary; performance decides how long you hold off the inevitable.

## 8c. Survival engine (v1.1)

v0.2's threat score added 7.5 points per year in office, which made a hard wall (10-year survival 0%) and
broke the rule that nobody is removed for time alone. v1.1 replaces it with `js/engine/survival.js`.

**Threat score.** Each month: `score = clamp(58 + Σ parts / D.tol)`. Parts: loyalty, approval, poll deficit,
cabinet confidence, majority, economy, credibility, crisis stages, broken pledges, scandals, recent defeats,
fatigue × 0.33, backbench unrest (bb − 32) × 0.35, plot stage, rival strength, opposition momentum, a
wounded-leader term after a challenge, resignations, authority (low political capital) and succession talk
(only from the second term on), less a honeymoon in a term's first months. Statuses at 0/32/46/58/70/82.
Time affects the score only indirectly: fatigue grows 0.55 + 0.12 × (term − 1) a month, faster with
controversy, low credibility and stagnation, slower with delivery; election wins cut it by a third.

**Pressure becomes events.** Backbench unrest drifts to a target from the score and party mood, with stage
events at 35/50/62/72. A rival's plot starts when score ≥ 42 (chance scaled by distance above 42 and
`D.chal`), advances one stage a month with a similar chance (double steps above 75), regresses below 38,
and at stage 5 forces a contest. Cabinet confidence (weighted minister loyalty) drives warnings, splits,
walkouts and ultimatums. Crises start from area pressure and escalate with chance (p + 0.2) × 0.28 × `D.esc`.
The opposition tables confidence motions when the government looks weak (cooldown 10 months).

**Contests.** The PM's chance is a logistic-style sum of party factors (loyalty, approval, poll gap, cabinet
confidence, backbench unrest, rival popularity, earlier wounds) plus the chosen response × capital paid,
clamped to 5–90%. Measured: the PM wins 45–55% of contests; each response wins 50–56% (no dominant option;
they differ in what they cost afterwards).

**Difficulty** changes inheritance, drift, noise, opposition, tolerance (`tol`), crisis escalation (`esc`),
challenge appetite (`chal`), capital cap and regeneration. Nothing is time-gated.

**Results** (`test/survival.mjs`, bots across 9 strategies; dev seeds 50,000+, validation seeds 9,000,000+;
saved in `test/survival-dev.json` and `test/survival-val.json`).

| Standard | Target | v0.1 (1,500) | v0.2 (1,500) | v1.1 dev (2,520) | v1.1 val (2,520) |
|---|---|---|---|---|---|
| Mean years | 3–4 | 12.3 | 4.2 | 3.9 | 4.0 |
| Survive 1 year | 85–95% | 100% | 98.4% | 93.9% | 93.9% |
| 2 years | 60–75% | 98.8% | 88.6% | 74.7% | 74.0% |
| 3 years | 40–55% | 97.4% | 73.6% | 54.3% | 54.8% |
| 5 years | 20–30% | 95.6% | 34.2% | 28.4% | 30.4% |
| 10 years | 3–8% | 73.8% | 0% | 4.9% | 5.0% |
| 15 years | < 1% | 47.6% | 0% | 0.4% | 0.2% |
| Re-election when reached | | 62% | 78% | 47% | 50% |
| Challenges per career | | 0.08 | 1.4 | 1.56 | 1.61 |

Other difficulties (dev): Casual mean 6.8 years, 5-year 62%, 10-year 21%; Hard 2.2 years, 1-year 75%,
5-year 9%; Westminster 1.5 years, 1-year 57%, 5-year 3%. Endings (all difficulties): backbench challenge
49%, cabinet-backed challenge 23%, general election 14%, election forced by no confidence 12%, resignation
2%. Standard by strategy (mean years, dev/val): balanced 5.7/5.6, skilled adaptive 5.4/5.8, hints-only
4.8/5.2, popularity 4.4/4.7, survival 3.8/4.0, services 3.2/3.3, manifesto 3.1/2.9, economy-first 2.8/2.6,
random 1.7/1.7.

Known issues: validation 5-year survival (30.4%) sits on the top edge of its band and 2- and 3-year
survival near their upper edges (not re-tuned on validation data); the skilled adaptive bot is only level
with the balanced one; Casual is generous; the election win rate by ideology varies 43–57% in 1,200-career
runs (tenure varies only 44–51 months, so probably noise; re-check on a larger sample).

## 9. Adding content

1. Add an `ev(...)` to the relevant pack in `js/data/scenarios/`.
2. Use tokens (`{country}`, `{min}`, `{rival}` …) instead of names.
3. Run `node test/simulate.mjs 400`; check the repetition and extremes sections.
