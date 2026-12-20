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

## 8c. Survival engine (v1.1–1.2)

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

**The leadership race (v1.2).** Standard is tuned to the owner's reference curve (82% / 77.5% / 74% / 71%
surviving 6 / 12 / 18 / 24 months). With probability `rival` the runner-up starts with a plot at stage
`feudStage` and a feud of `feud` points: their plot threshold is pS − feud, their monthly advance gets
+feud/60, a knocked-back plot recovers with chance feud/30, and the PM's contest logit loses feud/10. The feud
decays by `feudFade` a month, ends on a won contest, and falls 30% if the rival is promoted. Other plots
can't form before month `settle`. `base` shifts the threat score; `fatigue` scales fatigue growth.

**v1.3:** the game offers only Standard (`DEFAULT_DIFFICULTY`), with no picker. The other settings remain for older saves and as tuning references.

**Results** (`test/survival.mjs`, 9 bot strategies; dev seeds 50,000+, validation seeds 9,000,000+; saved in
`test/survival-dev.json` and `test/survival-val.json`).

| Standard | Reference | v0.1 | v0.2 | v1.1 | v1.2 dev | v1.2 val |
|---|---|---|---|---|---|---|
| Survive 6 months | 82.4% | — | — | — | 82.9% | 81.4% |
| 1 year | 77.5% | 100% | 98.4% | 93.9% | 78.1% | 76.8% |
| 18 months | 73.8% | — | — | — | 75.5% | 74.0% |
| 2 years | 70.6% | 98.8% | 88.6% | 74.7% | 69.8% | 68.0% |
| 3 years | | 97.4% | 73.6% | 54.3% | 54.8% | 52.3% |
| 5 years | | 95.6% | 34.2% | 28.4% | 34.1% | 31.3% |
| 10 years | | 73.8% | 0% | 4.9% | 6.9% | 6.3% |
| 15 years | | 47.6% | 0% | 0.4% | 0.8% | 0.6% |
| Mean tenure | 2 y 11 m | 12.3 y | 4.2 y | 3.9 y | 3.8 y | 3.7 y |

Other difficulties (dev, survive 1 year / 5 years / mean): Casual 94.5% / 63% / 6.2 y; Hard 62.5% / 16% /
2.4 y; Westminster 43.8% / 5% / 1.4 y. Endings: backbench challenge 41%, cabinet-backed challenge 25%,
general election 20%, no-confidence election 11%. Standard by strategy (1 year, 5 years, dev): skilled
adaptive 89% / 54%, balanced 86% / 55%, popularity 78% / 48%, survival 91% / 35%, random 64% / 1%.
Contest responses win 45–54% each (no dominant option).

Known gaps: the mean is longer than the reference (3.8 vs 2.9 years). Matching both the 2-year figure and
that mean would force nearly every career to end in years 2–5 and remove the long tail (the reference
game reports a record of 157 years), so the survival checkpoints were matched and the mean left. The bots
can't play as well as a good human, so real players should last longer than these figures.

## 9. Adding content

1. Add an `ev(...)` to the relevant pack in `js/data/scenarios/`.
2. Use tokens (`{country}`, `{min}`, `{rival}` …) instead of names.
3. Run `node test/simulate.mjs 400`; check the repetition and extremes sections.


## The comedy layer (1.4)
Audit of the 1.3 library before the rewrite:
- Many scenarios were administrative briefings with three neutral options and no outcome text, so the
  consequence read as a list of numbers.
- The order of options often gave the answer away (cautious option last); satire was confined to a handful of
  "Satire" events whose options mostly did nothing.
- Ministers were attribute bundles: nothing recurred about a person, and storylines rarely remembered choices.
- Place names that carry "the" produced "the the" in text.

What changed: see `docs/COMEDY.md` (the writing guide and schema) and the 1.4.0 changelog. Principles:
the joke is about politicians and institutions, never people in difficulty; the funny option is not always the
worst and the sensible one sometimes backfires; every option has a real effect; the satire layer reads the
state and uses its own hash, so text can never change the balance.

## Confidence meters (2.0)

The four meters (`js/engine/confidence.js`) are a **derived view**, not new state the engine reacts to. Each is
`clamp(69 + raw − base, 1, 99)`, where `raw` is a mix of existing survival inputs and `base` is its value when the
career started, so every PM starts at 69%:

| Meter | Raw inputs | Linked ending |
|---|---|---|
| Cabinet | cabinet confidence (capped), plot stage, rival threat, feud, recent resignations | ultimatum, coup |
| Backbenchers | party loyalty, backbench unrest and stage, recent Commons defeats | challenge, confidence vote |
| Media | credibility, recent scandals | none directly; feeds the others through the engine |
| Public | approval, poll gap to the opposition | election defeat |

Why a view: the survival curve was tuned on the engine (82/78/75/70% at 6/12/18/24 months). Driving removal from
new meter rules would have meant retuning from scratch; reading the meters from the engine keeps the curve and
keeps the meters honest, because they fall before the ending they are linked to (checked on simulated endings).
Every decision logs the change per meter (`logImpact`), and each month logs drift with a reason (`monthTick`).

The budget is set automatically (`chancellorBudget`: tighten when the deficit is over 3.5% of GDP, spend a little
when under 1.5%), because the game is about staying in power, not running the Treasury. The economy still runs.

## One screen (3.0)

The owner's v3 brief removed the manifesto, the ideology choice and the Cabinet, News and Career tabs. Once in
office the whole screen is the Chancellery (`body.house`, no page scroll; `fitScene()` scales the scene to fit the
viewport). Decisions open from the *On your desk* banner in a pop-up sheet (`ui.sheet = {k:'desk'}`); the study
window and the time pill open "how secure you are" (`surv`); Career records moved into the ☰ menu. Figures in the
windows move (SMIL `animateTransform`, nested so the figure's position transform is kept; off with
prefers-reduced-motion). Ideology is still drawn at random with the PM and shapes the country and factions, but
isn't shown.

**Manifesto removal.** `startTerm(s, [])`: `manifestoScore` returns a neutral 0.5, so there are no promise-kept
bonuses (capital, credibility, fatigue relief) and no tax-promise breach. Saves migrate to v5 with
`manifesto = []` for careers still running. The legacy score drops the "Promises delivered" part (weight 0.14,
renormalised over the other seven) when a career has no promises.

**Retune.** Without promises survival rose about 6 points (dev 87.7 / 83.6 / 81.7 / 76.6 at 6/12/18/24 months).
`base` barely moved it (−22 to −2: 86–88% at six months), because early exits come from the leadership rival. Standard
now uses `rival 0.92, feud 62` (was 0.72 and 55). 4,000 careers each:

| Set | 6 m | 1 y | 18 m | 2 y | 5 y | 10 y | Mean |
|---|---|---|---|---|---|---|---|
| dev | 83.0 | 77.4 | 75.2 | 70.2 | 34.2 | 5.8 | 3.8 y |
| val | 83.0 | 78.0 | 75.6 | 71.1 | 33.6 | 5.4 | 3.8 y |
| target | 82 | 78 | 75 | 70 | | | |

`test/simulate.mjs`: no flags.

## A fairer start (3.1.1)

Owner feedback: a −21 Cabinet drop and an advancing plot in month two. Cause: the leadership rival is seeded at plot
stage 3 in 92% of careers and could advance from the first month, and the Cabinet meter weighed stage 4 at 27 against
9 for stage 3. Changes: `feudGrace: 2` (the feud plot can't advance before turn 2), `feud 75` (was 62) to keep the
curve, and `PLOT = [0, 3, 7, 12, 20, 30]` (was `[0, 2, 5, 9, 27, 43]`; display only, the engine is unchanged).
A full three-month grace can't meet the six-month target (89–99% survive six months), because almost every early
exit comes from this rival.

| Set (4,000) | 6 m | 1 y | 18 m | 2 y | 5 y | 10 y |
|---|---|---|---|---|---|---|
| dev | 85.1 | 77.5 | 75.4 | 71.2 | 34.9 | 4.9 |
| val | 85.1 | 76.8 | 74.2 | 70.2 | 34.7 | 5.8 |

Player-facing (dev, 1,500): careers with a 15+ point Cabinet drop in the first six months 90% → 6%; median worst
monthly drop −22 → −12; plot drift by month two 71% → 0% (by month three 87% → 71%).

## Fewer early leadership challenges (3.9)

Owner feedback: the leadership challenge came too often early on. Measured over 3,000 careers (validation seeds, the
test strategies), about half faced a challenge by month 6 and three-quarters by month 12, because the leadership rival
started a plot in 92% of careers. Standard now uses `rival 0.5` (was 0.92), `feud 120` (was 75) and `chal 0.38` (was
0.35): the feuding rival appears in half of careers and is more dangerous when they do, and plots elsewhere are a little
more likely, so the survival curve holds.

| 3,000 careers (val) | Challenge by 6 m | by 12 m | Alive 6 m | 1 y | 18 m | 2 y |
|---|---|---|---|---|---|---|
| before | 51% | 74% | 83.7 | 75.1 | 73.0 | 69.0 |
| after | 28% | 44% | 84.8 | 77.5 | 75.8 | 71.6 |

`test/survival.mjs 4000 --diff normal`: dev 84.0 / 76.4 / 74.8 / 71.3, val 84.9 / 77.1 / 75.4 / 71.6 (target 82/78/75/70).

## The truce (3.11)

Owner feedback: after beating a plot, the same plotters came straight back. Wins now start a truce (`truce()` /
`inTruce()` in survival.js): contest won 9 months, confidence vote 6, `ultWin` 5, `plotPurge` 4, a card pushing the plot
back or `plotRebuke`/`plotThreaten` succeeding 3, `plotSack` 2, a plot fading on its own 2. During it no plot starts or
advances (25% a month to fade a stage), `dyn-ultimatum` and `dyn-walkout` aren't raised, and `wounded` is 0. It ends if
Public or Media falls 10 below its value at the start. Retuned Standard: `chal 0.55, rival 0.55, feud 140, fatigue 0.95`.
4,000 careers: dev 82.3 / 78.1 / 76.1 / 72.9, val 82.5 / 77.8 / 76.0 / 72.7. Back-to-back plot cards: 1 per 600 careers.

## Memory of the record (3.12)

`js/engine/memory.js`, called once a month from `endMonth` (campaign mode only) and from `resolveEvent` after each
decision. State lives in `s.mem` (created on load for older saves).

| System | Rule |
|---|---|
| Promises | An option tagged spend/reform/state/green/market/tech (not spin) that raises a service by 1.5+ (economy 1.2+) becomes a promise 60% of the time; at most 2 open, 3 months apart. Due 8–12 months later: kept if at least 60% of the gain remains and the area has no stage 2+ crisis. Raises `dyn-pledge-kept` / `dyn-pledge-missed` (priority 3, carried over if crowded out, dropped after 4 months). |
| Reputation | `rec` keeps firm (hardline), fold (uturn tag or reversal), deliver and miss. Firm 4+ in 18 months with no fold: a U-turn costs 3 credibility and 1 approval more. Fold 2+: standing firm costs 1.5 credibility. |
| Ministers | `p.mem`: b (advice followed), c (advice overruled), s (sacked). `rivalScore` × `memRival` (1 + 0.1 per cross − 0.06 per backing, 0.75–1.4). A minister backed twice with rel 55+ can knock a stage-3/4 plot back (30%, once a year each). Crossed 3+ times with rel < 45: `dyn-grudge`. Cards with `ctx.m` show `memLine` unless `noMemo`. |
| Neglect | Per service: `stock` grows with cut-tagged options (6 for the card's area, else 2.5 each to health, education and transport), service losses and underfunding; investment pays it down. `bite` moves a tenth of the way to `stock` each month (stock decays 2.5%); `serviceTargets − 0.9 × bite`. Bite 4+ raises `dyn-neglect` once. |
| Term | Honeymoon < 9, midterm 18–41 (approval −0.1 a month, backbench unrest +0.5, threat +5, plot start ×1.5), run-up last 12 (threat −3, plot start ×0.5, unrest −0.6). `tm-*` cards in `scenarios/record.js`. |
| Gambles | `gamble(o)` in events.js: bluff, plotRebuke, plotThreaten, ultWin, ultRefuse, byelection, walkoutSplit, smear, or `risk` with a follow-up event. Shown as "Could backfire". |

Tuning: midterm approval −0.3 and fatigue 1.15 both cut election wins (about 7.5% of careers, from 13%), so survival
was brought back with `chal 0.65` instead. Dev 83.2 / 79.4 / 77.6 / 74.0, val 82.8 / 78.8 / 77.4 / 73.6 (2y about 4 above
the 70 target). `test/content.mjs`: 1.2 promises a career, 59% kept; 0.44 neglect cards; 0.18 grudge cards; 0.35
defences; 13% of cards carry a minister's memory; 5.6% boring months; 1 of 301 playable cards unseen (`riots`, which needs
stability under 48). `test/replay.mjs`: a different choice at month 6 moves the meters by 6.6 points on average a year
later and changes whether the career survives that year in 5% of branches.
