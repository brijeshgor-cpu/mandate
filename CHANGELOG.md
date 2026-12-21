# Changelog

## 3.13.3: Offline copies of other apps are kept (2026-12-21)
- Offline: Mandate now clears only its own older caches (`mandate-…`) when it updates, and reads only from its own
  cache. It no longer deletes the offline copies of other BG Studios apps on the same site. Saves and records are untouched.

## 3.13.2: How to last longer (2026-12-21)
- Help: the Tips section is now "How to last longer": current survival figures (average about three years) and ten
  tips drawn from how the game works (handling your first rival, political capital, ministers, crises and shocks,
  popularity wearing off, trade-offs, U-turns, the midterm, the backbenches and promises).

## 3.13.1: Back works on Career records (2026-12-20)
- Fixed: on an iPhone running the game full screen, Career records (and the other setup-style screens) started under
  the status bar, where iOS takes the taps, so Back couldn't be pressed. These screens now leave room for it.
- Career records' header (with Back) stays at the top while you scroll.

## 3.13.0: harder for good play (2026-12-20)
A skilled player could coast: the best bots survived two years 95% of the time with ratings in the 60s–80s, and a
well-run government rarely saw a crisis. Now:
- **Popularity wears off.** Each month public approval and media credibility above 55 lose a fifth of the excess, and
  backbench loyalty above 62 a tenth. Ministers' goodwill above 60 fades too.
- **Good news lifts a popular government less.** Gains in approval, credibility and loyalty shrink as the meter rises
  (to about half at 72).
- **Nothing comes free.** An option with gains and no cost to anyone (money, capital, a group, a service or a meter)
  pays half.
- **Shocks.** About once a year on average (10% a month, at least 6 months apart) a crisis starts at stage 2 in a random
  area, whatever your record, and can't fade on its own for 5 months.
- **Meters show where you stand.** They are half anchored to a typical start, and the opening feud with your rival
  shows as an early dip. Before, the Cabinet meter climbed to the 90s once the rival settled down.
- To keep the overall curve, the early rival threat is a little lower (0.55 → 0.47).

Simulated results:
- Skilled bots now average Public 58 and Media 55 at two years, against 65 and 61 before.
- They face about 3 crises in two years, against 1.6 before.
- Overall survival is 84/80/77/71% at 6/12/18/24 months. A full five-year term is about 25%, against 36% before.

## 3.12.8: the cabinet has an opinion (2026-12-20)
- The Cabinet meter now reacts to most decisions (unchanged after 28% of them, was 87%):
  - backing the minister in charge +2; overruling them −1.5, or −3 on a matter of conviction;
  - with no minister in charge, the table reacts to how far the choice is from where the cabinet stands (−1.5 to +1);
  - a U-turn −1.5, a defeat in parliament −3, a popular win +1, a hardline move that costs loyalty −1.
  The reaction fades by a tenth a month.
- Fixed: overruling a minister's advice cost no goodwill (the check never ran). It now costs a little, and overruling
  them on a matter of conviction costs more and some political capital, as intended.
- Fixed: relations above 62 didn't count at all, so a warm cabinet looked frozen. They now count at a third of the rate.
- Survival odds unchanged.

## 3.12.7: less predictable plots and rebellions (2026-12-20)
- Each stage of a leadership plot now has three different cards, and a career uses the one it has seen least, picked at
  random. New: a minister's podcast, a think-tank speech about "values", a colour-coded spreadsheet of MPs, a very well
  attended birthday party, a resignation letter left in the printer, and five cabinet ministers with the same dentist.
  The dinner card used to appear in 68% of careers; now about 38%.
- The first two stages of a backbench rebellion get the same treatment: a "study group", MPs who have stopped laughing
  at your jokes, a "friendly amendment" and a letter with forty signatures.
- The options and their effects are unchanged, so survival odds are the same.
- `test/content.mjs` now lists the dynamic cards that turn up in the most careers.

## 3.12.6: coloured month swings, no month pop-up (2026-12-20)
- The ▲/▼ swings on the house windows and the Public plaque are now green for a rise and red for a fall (they took the
  meter's colour, so a fall on a healthy meter showed green).
- Removed the dark pop-up that summarised the month's changes after each decision. The swings on the windows show the
  same thing. Achievement and personal-best notes still appear, now sooner.

## 3.12.5: you can't sack a backbencher (2026-12-20)
- Fixed: the "what comes next" plot card offered to sack a plotter who had already left government. The options now
  depend on where they sit:
  - in cabinet: sack them, or give them a bigger job (as before);
  - in a junior post: sack them from it, or give them a grander title;
  - on the backbenches: withdraw the whip (they sit as an independent and your majority drops by one), or bring them
    back inside as your special envoy;
  - without the whip: have the whips brief against them, or restore the whip and make them your envoy.
- Ministers remember losing the whip ("hasn't forgotten that you took the whip away").
- The Harbourside report and the scandal and leak cards say "Condemn" or "Disown" instead of "Sack" for someone with no
  government job.
- Fixed: an outcome's text was written after its effect, so a sacking card could describe the minister as already gone.

## 3.12.4: every month's story in Recent impact (2026-12-20)
- Fixed: a meter's *Recent impact* listed a month only if something moved that meter by a whole point, so a decision
  that didn't touch it (or moved it by less than a point) was missing, and this month's story often seemed absent.
  Every month's decision now shows, marked "no change" where it didn't move the meter. This month's row says
  *This month* and notes that the month's knock-on effects appear when you end the month.
- Fixed: in a budget month, adding the decision row could hide the Chancellor's budget line.

## 3.12.3: delete saved careers (2026-12-20)
- **Saved careers** (title screen) now has a clear *Delete* button on each career, with a confirm step ("Delete this
  career? This can't be undone."), and *Delete all saved careers* when there is more than one. Records and
  achievements are kept. Before, deleting was a small unlabelled ✕ that deleted at once.
- Fixed: party names could come out as real parties ("Liberal Democrats", "National Front", "Social Democrats",
  "Forward Party" and others). Every fixed and generated name is now invented; existing saves keep their name.

## 3.12.2: a move is a move (2026-12-20)
- Fixed: "Move {minister} to a quieter job" in the gown-contract story said they became Minister for Coastal Affairs but
  left them in their cabinet post, so later cards still called them, say, the Health Secretary. It now moves them out
  of cabinet to that junior post and appoints a replacement. Later cards call them by the junior title, and cards
  that need a cabinet minister no longer pick them. "Move them to a job they will hate" works the same way.
- A minister's memory line now mentions being moved or sacked ahead of an ordinary disagreement.
- Checked every option whose wording moves, demotes or sacks a minister: no others were out of step.

## 3.12.1: no recommendations (2026-12-20)
- Briefings no longer show the minister's recommendation: the "Private Office note" and the "Minister's advice" tag on
  an option are gone. The memo still comes from the minister responsible, and ministers still have their own views and
  remember when you went against them. Help updated, with a new briefing screenshot.

## 3.12.0: the past comes back (2026-12-20)
- **Promises fall due.** A decision that clearly improves a service or the economy is now a promise. Eight to twelve
  months later the papers check whether it lasted, and a card quotes your original decision back to you. Kept: take
  the credit (worth more than the original choice). Missed: admit it and set a new deadline, blame someone, insist it
  was kept, or pay to fix it late. In testing about 1.2 promises a career fall due, and 59% are kept.
- **A reputation.** Stand firm four times in 18 months and a U-turn becomes a big story (extra credibility cost).
  Back down twice and the papers don't believe you when you stand firm. Keeping or missing promises builds a record too.
- **Ministers remember.** Each minister remembers when you followed their advice, overruled them or sacked them. Memos
  about a minister can say so. Ministers you keep overruling are likelier to lead a plot and may come to see you about
  it; ministers you have backed may defend you when a plot gathers.
- **Cuts catch up with you.** Cuts and underfunding build a hidden backlog that shows 8–12 months later as a service
  that keeps sliding, with a card that names the decision that caused it.
- **The shape of a term.** Honeymoon, first year, midterm, second half and the run-up to the election, each with its
  own pressures (a midterm slump and more plots; MPs closing ranks before the election) and new cards: spend the
  honeymoon, the midterm blues, candidate selection rows, a pre-election giveaway, when to call the election. Your study
  shows the stage and when the election is due.
- **"Could backfire".** Options that are real gambles (a bluff, a threat, a by-election, a move with a follow-up that
  can go badly) are marked. No other hints.
- **Fewer look-alike options.** 12 cards had two options with near-identical effects; each now has a distinct trade-off.
- **New test tools:** `test/content.mjs` (card frequency, unseen cards, storylines per career, boring months, the new
  systems), `test/replay.mjs` (same seed, different choice) and `test/options.mjs` (look-alike options).
- **Balance:** Standard now uses `chal 0.65` (was 0.55). 4,000 careers: 83% survive 6 months, 79% a year, 78% 18
  months, 74% two years (dev; validation 83 / 79 / 77 / 74). About 12% of careers win an election (13% before).
- Offline: the service worker now also pre-caches the story and recent-events packs.

## 3.11.0: winning buys you time (2026-12-20)
- **A truce after a win.** See off a leadership challenge (9 months), win a confidence vote (6), win round a cabinet
  delegation (5), or face down, purge or outlast a plot (2–4 months), and the party falls in behind you: no new plot
  can start, an existing one can only fade, and ultimatums and walkouts wait. Winning a challenge no longer counts
  against you as a "wound" while the truce lasts.
- **It ends early if the public or the press turn on you:** Public or Media 10 points below where they were.
- Your study shows the truce and when it ends.
- Plot cards no longer come back the month after you beat them (in 600 test careers: about 290 back-to-back plot
  repeats before, 1 now).
- Rebalanced so the game is as hard as before: 82% survive 6 months, 78% a year, 76% 18 months, 73% two years
  (4,000 careers). A challenge by the end of the first year: 31% of careers (was 44%).

## 3.10.2: a crisis that comes back picks up where you left it (2026-12-20)
- When a crisis worsens within five months of its last briefing, the card now follows on from what you did:
  "Economic downturn worsens: now a political crisis", opening with your last choice ("The Jobs and Growth Council,
  funded last month, has a logo and a weekly press release. The problem has read neither."; "The global conditions
  you blamed last month have been asked for comment and have not replied.").
- Its options are reworded ("More emergency money, and a second task force", "Relaunch the plan with a shorter
  timetable", "Blame global conditions again, more firmly"). Effects are unchanged, so survival is unchanged.

## 3.10.1: a plot that comes back reads like the next chapter (2026-12-20)
- When you push a leadership plot back a stage, the plotters can regroup and the same card used to return word for word,
  sometimes the very next month. A returning plot card now has its own title, text and options: "The plotters book
  the same table", "Demand loyalty pledges again, this time in writing", "Meet the waverers again, with better biscuits".
- The plot still returns (holding the card back would take away your chance to push back: early challenges rose from
  28% to 43% when tested), so the difficulty is unchanged.

## 3.10.0: impact by story, and a better Public sign (2026-12-20)
- **Recent impact shows the story.** Each meter's list now has one row per month, headed by that month's briefing
  ("Words on the lectern"), with the total change and what made it up: your decision, the budget, and the knock-on
  effects through the month ("the backbenches calm down"). Scroll back to read your premiership as a story.
- **Small moves are no longer lost.** Changes under a point used to be dropped, so a meter could read 70% while saying
  nothing had moved. They now add up until they reach a point, and the list always totals to the meter.
- **The Public sign** matches the window sills (label on top, percentage and mood on one line, brass edge), and a
  noticeboard with posters in your party colour balances the other side of the door.

## 3.9.0: fewer early leadership challenges (2026-12-20)
- **Leadership challenges come less often early on.** Your defeated leadership rival now holds a grudge in about half
  of careers (was nine in ten). In 3,000 test careers, a challenge by month 6 fell from 51% to 28%, and by the end of
  the first year from 74% to 44%.
- When the rival does hold a grudge, they are more dangerous, so the survival curve holds: 84% at 6 months, 77% at a
  year, 75% at 18 months and 71% at two years (4,000 careers).

## 3.8.0: 160 new briefings from recent politics (2026-12-20)
- **500 scenarios and 123 storylines** (from 340 and 83). Five new packs, each 32 cards with 8 storylines, retell
  real recent events in the game's invented country with a satirical twist:
  - **Sleaze:** the office party "ambushed by a cake", aides betting on the election date, a donor's free wardrobe and
    glasses, an MP in the jungle, ministers' messages read out by an inquiry, a former PM lobbying by text.
  - **Economy:** "The Unleashing" budget, the markets and a lettuce in a wig; the inherited black hole (an inflatable
    one, on tour); farm inheritance tax and tractor convoys; school fees VAT; eat-out discounts; the cancelled rail leg.
  - **Services:** crumbling school concrete, the postal software that convicted branch managers, a bin strike and Norman
    the rat, prisons too full to accept a man handing himself in, renationalised trains still late.
  - **Borders and society:** a 290-million-crown plane that never leaves, the bacteria barge, "two-tier policing",
    clean-air cameras, the "15-minute city" plot in a cathedral town; riots after a false post, played straight.
  - **Campaigns and media:** an election called in the rain, an eight-way leadership race, a milkshaked insurgent,
    MPs hosting TV shows, a deepfake PM who polls better than you, a foreign president's golf photo.
- Every follow-up opens from what you chose before, as in 3.6. Survival is unchanged within a point (4,000 careers).
- The title screen shows the library size.

## 3.7.0: a simpler title screen (2026-12-20)
- **One main action:** a large gold card that continues your current career (name, date and term), or starts a new
  one if you have none. Below it, two tiles: New career and Daily Mandate (or How to play on a first visit).
- **Removed:** Crisis Mode and Import a save from the title screen, and Export this save from the in-game menu. Careers
  already under way in Crisis Mode still continue.
- Saved careers, Records, How to play and Theme are quiet links underneath; Records appears once you've finished a career.
- The title screen's navy now fills the whole screen on iPhone (no pale strip at the bottom), and short phones get a
  tighter layout with no scrolling.

## 3.6.0: stories that follow through, and a sharper satire pass (2026-12-20)
- **Your decisions come back.** A follow-up briefing now quotes what you decided and when ("Your decision, December
  2028: Refer it to an independent panel"), and its text changes with the option you picked: "The independent panel
  you set up last month has approved the peerage."
- **Ten new three-part stories (30 cards):** a gnome-maker's peerage, the pothole "recalibration", a hot mic, a
  40-million-crown logo, a summit photo, the wallpaper and the swan, the gowns contract and the brother-in-law, a
  floating garden with a heron, a leaders' debate against a cardboard cutout, and a plot lunch.
- **Every scenario file rewritten in a deadpan, Private Eye-style voice:** about 280 cards sharpened (cronyism, u-turns
  as "recalibrations", consultants, PR misfires). Serious cards (war, refugees, coups, disasters) stay straight. Effects,
  odds and timings are unchanged.
- **Survival unchanged** (4,000 careers): 84% at 6 months, 76% at a year, 74% at 18 months, 70% at two years.
- Money is in crowns throughout.

## 3.5.0: the PM's study (2026-12-20)
- **Tap your study window** (or the date pill) to step into your study, full screen, like the other rooms: your figure
  at work (head in hands when you're in danger), with your status on the tag.
- **Below it:** time in office, personal best, your most fragile and strongest relationships (meter and mood), what's
  keeping you up at night, political capital and fatigue, crises, battles survived (leadership challenges, confidence
  votes, elections), confidence over time for all four meters, and Career records and Step down buttons.

## 3.4.0: one briefing a month, the seasons, and inside the rooms (2026-12-20)
- **One briefing a month.** If more urgent business arrives than fits, up to two items wait for next month's desk
  instead of being lost. Leadership challenges still come first. Survival is unchanged (4,000 careers on each seed set:
  84.6/76.6/73.7/69.9% at 6/12/18/24 months on the development seeds, 84.0/75.5/73.1/69.6% on the validation seeds).
- **The weather follows the game's month.** Summer is mostly sunny with a deeper blue sky. Winter brings snow and sleet,
  and snow lies on the roof and sills all season. Spring has showers and drifting blossom. Autumn has rain and fog,
  more wind, and leaves falling all season.
- **Step inside a room:** tapping a window opens it full screen: the Cabinet Room, the Members' Lounge and the Briefing
  Room each have their own wall, decor and a side window showing the real sky, with the same people (moving, in the
  room's mood) drawn large. The square is seen from the pavement. The numbers and recent impact sit below.
- Fix: on iPhone Safari a strip of sky colour could show under the house; the space below is now the pavement's stone.

## 3.3.0: the house fills the screen (2026-12-20)
- **Edge to edge:** no frame or margins. The sky runs to the top of the screen and the square to the bottom, and the
  browser's bars take the sky's colour.
- **Date and menu float over the sky:** the date pill also shows your time in office (tap it for how secure you are);
  the title bar is gone in the house.
- **Fits short screens:** the windows squat and each sill shows the percentage and mood on one line. On the shortest
  phones the house is squeezed slightly in height (up to 12%) instead of shrinking and leaving gaps at the sides.
  Tablets and computers show the house at up to 640px wide, centred on the sky.

## 3.2.0: weather and time of day (2026-12-20)
- **The sky follows your clock:** dawn, daylight with the sun, dusk, and night with the moon and stars. It updates
  while you play.
- **Weather changes each month, by season:** sun, cloud, rain, sleet, snow (it settles on the roof, the sills and the
  square), fog and wind (faster clouds, a snapping flag, blown leaves). Storms still mean your position is in danger,
  now with lightning.
- **More life outside:** clouds drift, birds cross the sky, staff walk past the door (under umbrellas when it's wet)
  and the street lamps switch on at dusk.
- **People move more:** bigger sways, nods and gestures in every room, quicker walkers, and more of the crowd shuffling.
- Fix: a new career is saved as soon as you take office (before, only after the first month).

## 3.1.3 (2026-12-20)
- The Chancellery fills the screen: it takes the full width and its windows grow or shrink in height so the
  building ends at the bottom of the screen. Only very short screens still shrink the whole scene.

## 3.1.2 (2026-12-20)
- Removed the *Party reaction* section from the outcome card. Factions still react behind the scenes, through the
  Backbenchers meter and Commons votes.

## 3.1.1: a fairer start (2026-12-19)
- **A two-month honeymoon:** the rival you beat for the leadership can't move their plot on in your first two months.
  Before, 71% of careers saw it advance by month two.
- **No more 21-point cliffs:** each stage of a plot now costs the Cabinet meter 6–12 points instead of up to 21. The
  share of careers with a 15+ point Cabinet drop in the first six months falls from 90% to 6%.
- The meter page marks each change as *Your decision* or *During the month, not your decision*.
- Fix: the meter chart showed the first month twice.
- Survival curve kept (Standard: feud 75, 2-month grace): about 85% survive six months, 77% a year, 75% eighteen
  months and 70% two years.

## 3.1.0: official papers (2026-12-19)
- **No hints:** options no longer show which meters they move, or flags such as *Needs a vote*. You find out on the
  outcome card.
- **Briefings are memos on official paper:** an original letterhead and seal, a Confidential stamp, typed To / From /
  Date lines, the minister's advice as a Private Office note, and options on dotted rules. Your choice is ringed in
  ink; *Sign off* commits it. The paper stays cream in dark mode.
- **The desk slides up from the bottom** of the screen when you tap *On your desk*, and slides back down when closed.

## 3.0.1 (2026-12-19)
- Customise is one page: name, likeness, party and colour, then *Take office*. The country screen is gone.
- Crisis Mode shows the crisis goal on the new-PM card.

## 3.0.0: one screen (2026-12-19)
- **The Chancellery is the whole game screen.** Once you take office there's nothing to scroll: the building scales
  to fit your phone, tablet or computer.
- **On your desk opens a pop-up** with the month's briefing: choose, confirm, see the outcome and end the month
  without leaving the house.
- **The people in the windows move:** ministers lean in and gesture, backbenchers pace and sip tea, reporters scribble,
  the crowd sways and waves. Calm rooms move gently; rooms in revolt shake fists. Off when the device asks for
  reduced motion.
- **Removed:** the manifesto, choosing an ideology (it's drawn at random with your PM, behind the scenes), and the
  Cabinet, News and Career tabs. Your study window and the time label open how secure you are; **Career records**
  are in the ☰ menu and fill in as each premiership ends.
- **Same survival curve:** without promises PMs lasted longer, so the leadership rival is a little more dangerous
  (Standard: about 83% survive six months, 78% a year, 75% eighteen months and 70% two years).
- Saves from 2.x carry on; any promises they held are dropped.
- Help guide rewritten, with new screenshots.

## 2.2.0 — meet your Prime Minister (2026-12-19)
- **New career starts with a ready-made PM:** a random name, likeness (eight original portrait busts), party,
  colour, ideology and a comic CV line, plus five manifesto promises chosen to be reachable from the country you
  inherit and to suit your ideology. Dice reroll the name, face or CV; *Someone else* draws a new PM and country.
- **Take office** starts at once; **Customise** opens the full setup pre-filled from the card, now with a likeness
  picker. Works in Campaign, Crisis Mode (random crisis) and Daily (same country for everyone, your own PM).
- Your portrait and CV appear on the Career tab.
- Fix: manifesto promises showed "At risk" from the first month; they now read "Early days" for the first year.

## 2.1.0 — the Chancellery (2026-12-19)
- **Illustrated Office screen:** the seat of government at dusk, drawn in SVG (original artwork). The Cabinet Room,
  Members' Tea Room and Press Gallery windows and the crowd in the square are the four meters, and they react:
  warm light and relaxed figures when support is high; dimmer light, huddles and lowered blinds as it falls; a red
  glow, raised fists, flying papers and camera flashes in revolt. The crowd waves party flags or carries placards.
  The flag on the roof is in your party's colour; the clock moves with the months.
- **Danger shows in the scene:** storm clouds and rain when your position is dangerous, with a red warning that opens
  the survival details.
- **Briefing banner:** a sealed banner at the foot of the building shows what's on your desk; tap it to jump to the
  decision. Your study opens your career record.
- Desktop puts the building beside the briefing. Animations stop when the device asks for reduced motion.

## 2.0.0 — four confidence meters (2026-12-19)
*Survival, not government management.*
- **Four confidence meters replace the six indicators:** Cabinet, Backbenchers, Media and Public, each starting at
  69% for every new Prime Minister. Tap a meter to see its mood, history and every recent decision or monthly
  development that moved it, with the change (▲ / ▼). Outcome cards list the change to each meter.
- **Each meter carries its own threat:** a hostile Cabinet leads to an ultimatum or coup, angry Backbenchers to a
  challenge or confidence vote, a lost Public to defeat at the election, and a hostile Media drags the others down.
  The end screen names the final straw.
- **The budget is gone from play.** The Chancellor sets it automatically each year; the economy and public services
  still run in the background and are felt through the meters. The Treasury and Legacy tabs are removed; Career
  shows time in office, the meters over time, promises, defining decisions and elections.
- **Leadership status label replaced** by a red warning line, shown only when your position is genuinely dangerous,
  so the header never contradicts the meters.
- **Crisis Mode goals** are now meter targets; the Daily Mandate score is the average final meter × 10 (up to 990).
- **Engine unchanged underneath:** the meters are a view on the survival engine, so the survival curve holds.
  4,000 careers each: survive 6 months 84.0 / 82.9%, 1 year 78.8 / 77.9%, 18 months 75.6 / 74.7%, 2 years
  70.4 / 69.0% (dev / validation), mean 3.9 / 3.8 years.
- Saves from 1.x load and continue (meters start from 69% at the point of loading). Help guide rewritten.

## 1.4.0 — political survival comedy (2026-12-19)
*A political survival comedy. Running a country is easy. Keeping your job is harder.*
- **Scenario library rewritten and expanded:** 318 scenarios (was 203) and 73 storylines (was 45), about 60% comic,
  30% dilemmas and 10% serious. Every title, text and option is rewritten, every option has its own outcome
  line, and many outcomes react to the state of the game (time in office, finances, approval, earlier choices,
  how many inquiries or U-turns you have made). Dull scenarios were redesigned around a situation rather than
  given a joke. Serious events (disasters, crises, violence, strikes in health and emergency services) are
  written straight. One serious scenario about an attack on an MP was reframed as threats and security.
- **New storylines** include Operation Replace the PM, the massage chair, the high-speed railway, the bridge to
  nowhere, the 12-billion hole, 47 advisers on advisers, the citizens' assembly, the national app that works on
  Tuesdays, the 19-year temporary levy and the eleven-year inquiry. Seven storylines bring a concealed problem
  back 6–18 months later.
- **Cabinet personalities** (`js/data/personas.js`): every minister is a leader-in-waiting, untouchable,
  loyalist, survivor, announcer, liability, process person, open microphone or safe pair of hands. Each changes
  behaviour (plotting, scandal risk, the cost of sacking them, their advice, crisis escalation, gaffes) and
  scenarios are written about them. Cards show the personality and their latest incidents.
- **Satire layer** (`js/engine/wit.js`): newspaper headlines in each outlet's voice from things that really
  happened (reshuffles, U-turns, inquiries, recession, scandals); status quips under the leadership label; a
  comic obituary from the career's real numbers; a share card ("I survived X as Prime Minister", ministers
  sacked, scandals, challenges, promises, reason for departure, personal best, difficulty).
- **Twelve comic achievements** for the record only (It Was Like That When I Got Here, Lessons Will Be
  Learned, The Art of the U-Turn, …). They give no advantage.
- **Options are shown in a varied order** (a stable hash), so position never reveals the best choice.
- **Fixes:** "the the" and lower-case sentence starts from place names; a youth-centre consequence that never
  fired; resignations counted as sackings; five satire options with no effect now have a small trade-off.
- **Balance:** the bigger library lowered survival slightly, so Standard's `base` moved −8 → −12 and `fatigue`
  1.0 → 0.8. 5,000 careers each: survive 6 months 83.1 / 82.4%, 1 year 77.8 / 77.5%, 18 months 75.1 / 74.5%,
  2 years 69.8 / 68.7% (dev / validation), mean 3.8 / 3.7 years, matching 1.2's curve. `simulate.mjs 3000`:
  no flags. No scenario other than the budget repeats five times in a career. Saves from 1.3 load (ministers
  get personalities) and play on.

## 1.3.0 — one level, no difficulty picker (2026-12-19)
- Every new career is played on the Standard tuning from 1.2 (the reference survival curve: 82 / 78 / 75 /
  70% survive 6 / 12 / 18 / 24 months); the difficulty picker is gone from setup (owner's decision).
  Personal bests, the title-screen top three and Career records count these careers only, so every record
  is comparable.
- Older saves on Casual, Hard or Westminster keep playing on their own settings, which stay in the code.

## 1.2.0 — survival curve matched to the reference (2026-12-19)
Standard is tuned to the owner's reference curve (82% survive six months, 78% a year, 74% eighteen months,
71% two years).
- **The leadership race you won:** on most careers the runner-up starts out organising against you
  (`seedRival`): their plot begins well advanced, needs less discontent to move, their supporters regroup
  when you knock it back, and the contest leans their way. The feud fades month by month, ends if you beat
  them in a contest, and weakens if you bring them into a bigger job. Your first months are the most
  dangerous; survive them and you can last for years.
- **Settling-in period:** other plots form only after the first months (12 on Standard), so the early danger
  comes from the rival, not general discontent.
- New difficulty settings: `base` (threat offset), `settle`, `fatigue`, `rival`, `feud`, `feudFade`,
  `feudStage`. Casual, Hard and Westminster re-spaced around Standard.
- Results (10,000 careers each, development / validation seeds), Standard: survive 6 months 82.9 / 81.4%,
  1 year 78.1 / 76.8%, 18 months 75.5 / 74.0%, 2 years 69.8 / 68.0%, 5 years 34 / 31%, 10 years 6.9 / 6.3%;
  mean 3.8 / 3.7 years. Year one: Casual 95%, Hard 63%, Westminster 42%.
- `test/survival.mjs` adds 6- and 18-month survival, exits by quarter, and `--override` for tuning.

## 1.1.0 — political survival and replayability (2026-12-19)
Careers now end the way real premierships do: from pressure that builds, not from a clock. Nothing removes
the PM for time in office alone; the v0.2 "years in office" threat term is gone.
- **Survival engine** (`js/engine/survival.js`): a leadership threat score from loyalty, polls, approval,
  cabinet confidence, the majority, the economy, credibility, crises, broken promises, scandals, defeats,
  backbench unrest, a rival's plot, fatigue, political capital and succession talk, scaled by difficulty.
- **Leadership status** in six levels (Secure, Stable, Under pressure, Vulnerable, Leadership crisis,
  Critical) at the top of the Office screen, with time in office, personal best and a "Why?" list of reasons.
  No probabilities shown.
- **Political capital:** spent on controversial votes, reshuffles, emergency interventions, overruling advisers
  and deals with rebels; earned from popularity, unity, kept pledges, resolved crises and election wins. When
  it runs out, the same moves cost loyalty.
- **Backbench rebellions** in four stages, each a decision with trade-offs (concessions, the whip, meetings, a
  promise to stand down).
- **Leadership challenges** build through plot stages (briefings, letters, a public call) you can respond to.
  Contests offer seven responses: negotiate, concessions, offer posts, address the party, discredit the rival,
  refuse to compromise, resign. Odds come from the party's mood; no option is a sure thing, and a win leaves a
  wounded leader and a grudge-bearing rival.
- **Cabinet:** private warnings, resignation threats, public splits, leaks, coordinated walkouts and
  ultimatums, driven by cabinet confidence.
- **Crises** in six areas escalate through five stages (Emerging to Out of control) with emergency, plan,
  hold-firm and replace-the-minister responses.
- **Credibility memory** (U-turns, spin, broken pledges, festering crises), **dynamic fatigue** (faster with
  controversy and stagnation, slower with delivery), **unpredictable events** (leaks, donor rows, failed talks,
  shock defeats) and a **proactive opposition** that tables confidence motions and attacks weak spots.
- **Confidence votes** are negotiated (whip, rebels, other parties, or an election).
- **Career records** kept apart from saves: top ten per difficulty, longest, average and total time, most
  elections and challenges survived, best legacy, approval and recovery, most common exit. **Ten milestones.**
  Personal-best notification during play.
- **End screen:** "Your premiership has ended", time in office, personal best, reason, elections won,
  challenges survived, legacy, an obituary with turning points.
- **Difficulties:** Casual, Standard, Hard, Westminster (Relaxed and Brutal saves map to Casual and Hard).
- Saves migrate automatically (save format v2).
- Balance (10,000 careers each on separate development and validation seeds, Standard): mean 3.9–4.0 years;
  survive 1 year 94%, 2 years 74–75%, 3 years 54–55%, 5 years 28–30%, 10 years 5%, 15 years 0.2–0.4%.
  Details in `docs/DESIGN.md` §8c.
- Fixes: the historical assessment no longer repeats one decision as several "defining calls"; repeated turning
  points are merged; the end screen's main button is visible on the navy panel; no month toast over the end screen.

## 0.2.0 — survival (2026-12-19)
The goal is now to stay in power as long as possible (owner's direction).
- **Threat score** (`politics.js → threat`): party loyalty, polls, approval, years in office, sacked ministers,
  recent Commons defeats, less a honeymoon. Shown as **Your position** (Secure / Uneasy / Under threat / On the
  brink) with its reasons.
- **Leadership challenges come from pressure** (`game.js → challengeChance`): monthly chance rises steeply above
  threat 42; a rival is the most ambitious, least loyal minister or backbencher. No challenge in the first 6
  months, within 6 months of the last, or 3 months after an election win. Contest odds follow the threat level.
- **Confidence votes are survivable** with a working majority (MPs rarely vote down their own government); they
  were lost 94% of the time.
- Voter and party fatigue now grow with total years in office, not the term number.
- **Records:** time in office is the score; personal bests per difficulty, a top-3 on the title screen, "New
  personal best" on the end screen. Top bar shows time in office.
- Titles: The Fallen Leader only for short careers; The Great Survivor from 5½ years; new The Shooting Star.
- Balance (1,200 careers): Standard median 50 months (was 170), Relaxed 74, Brutal 25; 89% end with the party
  removing the PM; good play lasts about twice as long as poor play.

## 0.1.1 (2026-12-19)
- App logo: a seal with a serif M (gold centre, echoing the wordmark's gold A) inside 60 tick marks, one for
  each month of a term. Full icon set: SVG, 192/512 PNG, maskable for Android, a full-bleed Apple touch icon
  (the old rounded one showed black corners on iPhone), and a simplified favicon. Emblem added to the title screen.
- Budget sliders drag smoothly: moving one no longer rebuilds the screen (which replaced the slider under your
  finger on iPhone); only its value, the amount and the projection update, at most once per frame. Larger
  thumbs and a gold fill track. (Player feedback.)
- Decisions are clearer: options sit under a "Your decision · choose one of N" heading, each a lettered card (A–D)
  with a radio dot; tapping selects, and a Confirm button commits, so one stray tap can't make a decision.
  The minister's pick is labelled "Minister's advice". (Player feedback: the options didn't read as choices.)
- Player's guide (`help.html`) with screenshots, linked from the title screen and menu.

## 0.1.0 — first playable build (2026-12-19)

### Phase 1: foundations
- Architecture: engine (no DOM) separate from data and UI; ES modules, no build step; Node runs the same engine for tests.
- Central state: one JSON-serialisable object (`newState`), including the RNG state, so saves restore exactly.
- Seeded RNG (mulberry32) for reproducible careers, Daily Mandate seeds and test runs.
- Six indicators, detailed economy, six public services, monthly turn loop, 60-month terms.
- Event schema (`js/data/scenarios/_h.js`) and the first scenario packs.

### Phase 2: core systems
- Consequence engine: delayed, probabilistic follow-ups re-checked when due, so later decisions can avert them.
- Cabinet of eight with competence, loyalty, ambition, integrity, popularity, ideology and experience; advice, leaks,
  resignations, rows, leadership plots; reshuffles with a settling-in penalty and grudges.
- Annual budget: seven levers, a projection, lagged spending effects, markets refusing deficits over 10% of GDP.
- Parliament: seats, factions reacting to decision tags, rebel votes, confidence votes, leadership challenges.
- Eight voter groups; voting intention separate from approval; a simulated opposition.
- Seven invented outlets with slanted headlines; about one in three satirical.

### Phase 3: elections, legacy and modes
- Pre-election brief, campaign events, weighted seat simulation and an animated election night.
- Legacy score (eight components, separate from approval), 14 titles, written assessment, then-vs-now table.
- Crisis Mode (six scenarios) and Daily Mandate (date seed, shareable result; scoring isolated in `dailyScore` for a
  future leaderboard).
- Saves: autosave each month, multiple slots, export/import text; PWA manifest and offline service worker.
- Developer diagnostics.

### Balancing (1,200-career runs)
- Vote shares were 82% vs 8% → flatter logistic group model, seat exponent 2.4, smaller ideology affinity.
- Events repeated up to 18 times → lifetime caps per event and storyline; repeats now at most 3.
- No leadership challenges ever → loyalty now tracks the poll gap, term length and grudges.
- Approval ran away for good governments → rising public expectations.
- Debt spiral produced NaN → capped risk premium and borrowing rate, market refusal of reckless budgets, a forced
  bailout event.
- Test harness tied each strategy to one difficulty → difficulty cycles independently.
- Titles: People's Champion and Iron Treasurer never appeared → thresholds widened; all 14 now occur.

### UI fixes from browser checks (iPhone, desktop, light and dark)
- Whole game screen re-faded on every render → fade only on new cards.
- Phone top bar overcrowded → party chip hidden under 560px.
- Cards in grids were offset by the stacked-card margin → reset inside grids.
- Minister ideology labels read "Far left" in mainstream parties → Left wing / Centre-left / Centre / Centre-right / Right wing.
- Wide charts scaled their text up → chart width follows the screen.
