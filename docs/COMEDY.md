# MANDATE comedy and scenario guide

MANDATE is a political survival comedy with a serious simulation underneath. Players should laugh at the
situation, agonise over the decision, and recognise the people around them. "Running a country is easy.
Keeping your job is harder."

## Tone

- British political satire in the tradition of Yes Minister, The Thick of It and Private Eye: dry,
  understated, witty, believable. **Never copy or paraphrase their lines, characters or catchphrases**, and
  never use anything from the mobile game *No. 10: Full Confidence*. Everything is original.
- The joke comes from incompetence, hypocrisy, bureaucracy, vanity, embarrassment and unintended
  consequences. The best ones make the player think "I could actually imagine this happening".
- Impartial: every ideology, party and faction gets mocked equally. No real politicians, parties,
  newspapers, companies, brands or apps (say "group chat", not a brand; "video call", not a product).
- Avoid puns, forced jokes, childish humour, meme or internet slang, swearing, repeated punchlines,
  and "LOL random" absurdity. Understatement beats exclamation marks (use none).
- **Outrageous but plausible (3.6, owner's brief):** push situations further than real life, in the deadpan
  Private Eye register: the donor whose ermine has a gnome on it, the 40 million pound logo that is a slightly
  different shade, the swan the state turns out to own. Mundane headaches sit next to unhinged spirals.
- **Stories follow through (3.6):** a follow-up opens from what the player did. The engine passes `ctx.via` (index
  of the option chosen on the earlier card), `ctx.prev` (its label), `ctx.prevT` (when), and the placeholders
  `{prev}` and `{prevago}` ("three months ago"). Branch the text on `ctx.via` so each choice leads to its own next
  chapter, and keep a fallback. Multi-part stories live in `js/data/scenarios/arcs.js`.
- **Serious events stay serious.** Deaths, disasters, abuse, terrorism, war and humanitarian emergencies are
  written straight and respectfully. The comedy can be in the politics around them (the minister who
  turns up in the wrong boots), never in the suffering.
- Plain English, readable on a phone, no jargon a non-political player would miss.

## Shape of a scenario

- **Title:** short and witty, at most about 45 characters ("The bridge to nowhere").
- **Text:** one to three sentences, at most about 240 characters. Set up a specific, concrete situation with
  a named person or a number. Redesign dull administrative dilemmas so the *situation itself* is funny or
  sharp; don't just bolt a joke onto a formal briefing.
- **Options:** two to four, at most about 70 characters each, each a different leadership style. Mix:
  responsible government, opportunism, pragmatic compromise, damage limitation, denial and deflection,
  bureaucratic avoidance, personal ambition, comic recklessness.
- **The funny option is not automatically the worst.** Sometimes the cheeky answer works surprisingly well;
  sometimes the sensible one backfires (use `risk: true` and `later` consequences). Never let the writing
  reveal the best option: a cautious-sounding label must not always be the safe one.
- Option order is shuffled at display time, so write them in any order.
- **Every option has an `out`** (the outcome card text, at most about 200 characters): a specific, witty
  consequence, ideally one that refers to the player's situation (time in office, the minister involved,
  earlier choices). No generic "The decision was made." lines.
- **Every option has a meaningful `fx`.** Nothing is pure flavour.
- Add `news:` headlines (an outlet's headline about this choice) where a choice deserves one. Headlines are
  satirical but plausible: "Government launches inquiry into why previous inquiry has not reported".
- `tone:` on every scenario: `'comic'` (humorous political situation), `'dilemma'` (realistic dilemma, with
  some wit in responses or outcomes) or `'serious'` (a genuine crisis, written straight). The library aims
  for roughly 60 / 30 / 10.

## Schema (see `js/data/scenarios/_h.js` and `js/engine/events.js`)

```js
ev(id, cat, min, title, text, [ o(label, fx, extra), ... ], extra)
```
- `cat`: existing category labels (Economy, Healthcare, Political scandals, Satire, Cabinet disputes, ...).
- `min`: the role who advises (chancellor, home, foreign, health, education, defence, transport, environment).
- `extra` on the scenario: `tone`, `story` (a storyline id shared by its parts), `chain: true` (only reached as
  a consequence), `cond: s => bool`, `w: s => weight` (default 1), `cd` (cooldown months, default 18),
  `once`, `bg` (one line of background), `say: [...]` (minister's advice per option), and
  `who: 'persona' | 'role' | [...]` to make the scenario about a minister (see personalities below).
- `extra` on an option: `tags`, `lean` (-2 left .. 2 right: who it appeals to), `vote` (controversy 0..1, a
  Commons vote), `out`, `news`, `risk`, `later`, `hint`, `act`.
- **Text fields can be functions** `(s, ctx) => string`. Placeholders: `{country} {adj} {capital} {party} {pm}
  {opp} {oppLeader} {region} {min}` (advising minister) `{mname} {mrole} {mpers}` (the minister the scenario is
  about), and every cabinet role by name: `{chancellor} {home} {foreign} {health} {education} {defence}
  {transport} {environment}`. Foreign places: `{rival} {ally} {partner} {neighbour} {bloc} {south} {unstable}`.
- Helpers in `_h.js`: `inOffice(s)` ("nine years"), `words(n)`, `ord(n)`, `vary(s, ctx, [...])` (a stable
  varied line), `subj(s, ctx)` (the minister), `times(s, ctx, key)` (how often this storyline involved
  them), `tagCount(s, 'blame')`, `chose(s, id)`. Useful state: `s.turn` (months in office), `s.term`,
  `s.termTurn`, `s.ind.approval|loyalty|economy`, `s.econ.debtRatio|deficitPct|growth|inflation`,
  `s.vi.gov|opp` (polls), `s.parl.gov` and majority, `s.surv.pc` (political capital), `s.party.lean`,
  `s.opp.strength`, `s.flags`.
- **Consequences:** `later: [{ ev: 'next-id', in: [min, max], p: 0.6 | (s, ctx) => p, averted: 'headline' }]`
  sets off a follow-up scenario (mark it `chain: true`); `later: [{ fx: {...}, in, p, note, news }]` applies a
  delayed effect with a development note. Probabilities can depend on later state, so the player can defuse
  or worsen a story.

### Effects (`fx`) and their usual sizes

Indicators move 0–100. Typical sizes in the library: `approval` ±1–5 (6+ is a big moment), `loyalty` ±1–5,
`economy` ±1–4, `stability` ±1–4, `influence` ±1–4, `credibility` ±1–3, `services` / `health` / `education` /
`transport` / `safety` / `housing` / `environment` ±1–5, `cost` (one-off, in "billions" scaled to the
economy) 1–10 (negative saves), `annual: [bn, months]`, `growth` ±0.1–0.8, `inflation` ±0.1–1,
`unemployment` ±0.1–0.5, `groups: { pensioners, lowincome, families, business, students, ... }` ±1–5,
`opposition` ±1–3, `strikes`, `unrest`. Survival levers: `pc` (political capital, −3 to −12 to spend, +1 to
+6 to earn), `bb` (backbench unrest ±3–12), `fatigue` (±1–4), `plot` (−1 to set a plot back), `reversal: 1`
(a U-turn: credibility cost grows with repeats). Ministers: `rel` and `pop` on the advising minister.

**Balance rules.** Every option needs a real cost or risk; no free lunches. An option that gains approval
should usually cost money, credibility, capital, loyalty or a future risk. Never give political capital away
cheaply (`pc` gains above +4 only for genuinely hard choices). Keep magnitudes inside the ranges above; when
rewriting an existing scenario, **keep its effects as they are** unless the redesigned situation genuinely
needs a change, and then keep the overall size similar. Lean values must be spread so no ideology is
favoured.

### Tags (they drive factions, diminishing returns and achievements)

The first tag is the policy type factions react to: `state`, `market`, `spend`, `cut`, `taxup`, `taxdown`,
`cautious`, `hardline`, `liberal`, `green`, `dirty`, `reform`, `populist`, `welfare`, `spin`. Add, *after* the
first tag, any of: `blame` (blaming predecessors or circumstances), `inquiry` (an independent review, inquiry
or commission), `spin` (presentational fixes), `uturn`. Achievements count `blame` and `inquiry`.

## Cabinet personalities (`who`)

Each minister has one personality (`js/data/personas.js`), which changes real behaviour:

| id | Who they are | What it does in the simulation |
|---|---|---|
| `climber` | The leader-in-waiting | More likely to lead a plot; advice chases popularity; always bears a grudge when sacked |
| `teflon` | The untouchable: incompetent but popular | Sacking them costs extra approval |
| `loyalist` | Defends you, unhelpfully | Rarely plots; defends you in public more often |
| `veteran` | Has survived six governments | More competent; sacking them stirs the backbenches |
| `announcer` | Announces policy before telling cabinet | Advice chases headlines |
| `scandal` | Private life is a government problem | Scandals far more likely |
| `inquirer` | Every problem needs an inquiry | Advises inquiries; crises in their area escalate more slowly |
| `gaffe` | Forgets the microphone is on | (scenarios about them) |
| `steady` | Unremarkable, which is rare and precious | none |

A scenario with `who: 'gaffe'` only appears when a gaffe-prone minister is in cabinet, and `{mname}`,
`{mrole}` refer to them. `who: 'transport'` targets whoever holds that role. Use `times(s, ctx, story)` to
make recurring jokes evolve ("for the third time this year") instead of repeating. To act on that minister use `act: 'sack'`
(sacks them; the engine appoints a replacement and charges the usual reshuffle costs), `act: 'relup'` (they
warm to you) or `act: 'reldown'` (they cool on you). For `who` scenarios, set `min` to the role whose
advice fits, usually the same department.

## Storylines

A storyline is two to five linked scenarios (shared `story`, later parts `chain: true`, joined by `later`).
Each stage should develop from the player's choice: let them resolve it, abandon it, conceal it or make it
worse, and let concealed problems come back months later (`in: [6, 18]`). Example arc (from the brief): a
transport secretary's high-speed railway whose costs double before construction starts, which stops
stopping at its destination, whose completion date is removed so it stays "on schedule", and which turns out
to be slower than the existing service.
