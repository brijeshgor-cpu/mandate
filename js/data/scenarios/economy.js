// Economy, Technology and Infrastructure scenarios (see docs/COMEDY.md for tone and schema).
import { ev, o, P, inOffice, ord, tagCount, chose } from './_h.js';
const E = 'Economy', T = 'Technology', I = 'Infrastructure';

// Local helpers for text that reacts to the game.
const picked = (s, id, tag) => s.decisions.some(d => d.id === id && d.tags?.includes(tag));
const toElection = s => Math.max(1, 60 - (s.termTurn || 0));
const clamp01 = x => Math.max(0, Math.min(1, x));
const inquiries = s => tagCount(s, 'inquiry');
// Story memory: did this follow-up come from card `id` (and, if given, one of these options)?
const came = (ctx, id, ...idx) => ctx?.from === id && (!idx.length || idx.includes(ctx?.via));

export default [
// --- Storyline: regional bank collapse ---
ev('bank-wobble', E, 'chancellor', 'A run on Northbridge',
  'Northbridge Building Society, which holds the savings of two million households in {region}, says it cannot meet withdrawals beyond Friday. Queues are already forming outside its branches. The regulator rated it "robust" in March.',
  [ o('Guarantee every deposit and nationalise it', { cost: 9, economy: 2, approval: 2, credibility: -1, groups: { pensioners: 4 } }, { tags: ['state'], lean: -1, out: 'The queues vanish overnight. The taxpayer now owns a building society, its savers and its collection of empty office blocks.', later: [{ ev: 'bank-bonus-row', in: [4, 8], p: 0.6 }] }),
    o('Broker a rescue by a larger bank', { cost: 2, economy: 1, approval: -1, groups: { business: 2 } }, { tags: ['market'], lean: 1, risk: true, out: 'A bigger bank takes Northbridge for a token sum and a long list of conditions. Its chief executive calls it "an act of public service". His share options agree.', later: [{ ev: 'bank-contagion', in: [2, 4], p: s => 0.25 + (50 - s.econ.confidence) / 100 }] }),
    o('Let it fail; protect only insured savings', { cost: 3, economy: -4, approval: -4, stability: -3, groups: { pensioners: -6 }, credibility: 2 }, { tags: ['cut', 'market'], lean: 2, out: 'Insured savers are repaid within weeks. Those above the limit, many of them retired, learn what the limit was.', news: 'Northbridge savers above the limit face heavy losses', later: [{ ev: 'bank-contagion', in: [1, 3], p: 0.55 }] }) ],
  { tone: 'serious', story: 'bank', bg: 'Northbridge lent heavily against office blocks nobody now wants to rent. Markets are watching how you respond.', cd: 60, once: true, w: s => 0.6 + (50 - s.econ.confidence) / 50,
    say: ['Expensive, but nobody queues outside a government.', 'Let a bank clean up after a bank, if one will.', 'Moral hazard matters. So, unfortunately, do pensioners.'] }),
ev('bank-contagion', E, 'chancellor', 'The panic spreads',
  (s, ctx) => came(ctx, 'bank-wobble', 1)
    ? 'The bank that swallowed Northbridge {prevago} has indigestion. Its shares, and those of two rivals, are down a third since breakfast. One chief executive was filmed carrying a box out of his office. It was his lunch.'
    : came(ctx, 'bank-wobble', 2)
      ? 'Since you let Northbridge fail {prevago}, shares in three mid-sized banks have fallen by a third. One chief executive was filmed carrying a box out of his office. It was his lunch, but nobody was listening.'
      : 'Shares in three mid-sized banks have fallen by a third since breakfast. One chief executive was filmed carrying a box out of his office. It was his lunch, but nobody was listening.',
  [ o('Guarantee the entire banking system', { cost: 6, economy: 3, credibility: -2, approval: 1 }, { tags: ['state'], lean: -1, out: 'The panic subsides. You now underwrite every bank in {country}, including one whose risk committee turns out to be a man called Gerald and a whiteboard.' }),
    o('Set up an emergency liquidity scheme with the central bank', { cost: 2, economy: 1, growth: -0.3 }, { tags: ['cautious'], out: 'Markets steady, nervously. The governor\'s statement uses the word "orderly" eleven times. Traders run a sweepstake on the twelfth.' }),
    o('Hold your nerve and say nothing', { economy: -5, approval: -3, growth: -0.8, unemployment: 0.4 }, { tags: ['market'], lean: 2, risk: true, out: 'By lunchtime your silence is read as a plan. By teatime it is read, correctly, as the absence of one.' }) ],
  { tone: 'dilemma', chain: true, story: 'bank' }),
ev('bank-bonus-row', E, 'chancellor', 'Bonuses at the bank you own',
  (s, ctx) => came(ctx, 'bank-wobble')
    ? 'Northbridge, which you nationalised {prevago}, has awarded its board bonuses for "successfully completing the rescue". The rescue was you. The paperwork reached you after the press release did.'
    : 'Northbridge, rescued with public money, has awarded its board bonuses for "successfully completing the rescue". The rescue was you. The paperwork reached you after the press release did.',
  [ o('Block the bonuses', { approval: 3, economy: -1, groups: { lowincome: 3, families: 2 } }, { tags: ['populist', 'state'], lean: -1, out: 'The bonuses are cancelled. The board says morale has never been lower and requests a morale allowance.' }),
    o('Allow them: the bank must keep its talent', { approval: -4, credibility: -2, economy: 1 }, { tags: ['market'], lean: 1, out: 'The board keeps its bonuses and its talent, which you have been assured exists and is being kept somewhere safe.', news: 'Bosses of taxpayer bank rewarded for being rescued by taxpayer' }),
    o('Cap the bonuses and sell the bank back to the market', { cost: -6, approval: 1, economy: 1 }, { tags: ['market', 'reform'], lean: 1, vote: 0.3, out: 'Northbridge returns to private hands at a modest profit. Its board celebrates with a bonus, which is now legally someone else\'s problem.' }) ],
  { tone: 'comic', chain: true, story: 'bank' }),

// --- Storyline: energy price shock ---
ev('energy-shock', E, 'environment', 'Gas prices double overnight',
  'A pipeline "outage" in {rival} has doubled wholesale gas prices weeks before winter. Household bills will soar unless you act. {rival}\'s energy minister has sent his sympathies, and a revised price list.',
  [ o('Cap household energy bills', { cost: 10, annual: [6, 12], approval: 5, inflation: -1, groups: { pensioners: 5, lowincome: 5 } }, { tags: ['state', 'spend'], lean: -1, out: 'Bills are frozen. The Treasury\'s estimate of the cost is a range with no top to it, which officials describe as "weather-dependent".', later: [{ ev: 'energy-suppliers', in: [3, 6], p: 0.5 }] }),
    o('Targeted support for the poorest households', { cost: 4, approval: 1, inflation: 0.6, groups: { lowincome: 5, families: -2 } }, { tags: ['cautious', 'welfare'], out: 'Help reaches the poorest. Families earning eleven crowns over the threshold find out precisely where the threshold is.', later: [{ ev: 'energy-winter', in: [4, 7], p: s => s.month >= 0 ? 0.45 : 0.4 }] }),
    o('Let prices rise; fast-track renewables', { inflation: 1.6, approval: -4, green: 1.2, environment: 3, groups: { pensioners: -5 } }, { tags: ['green', 'market'], out: 'Wind farms are approved at record speed. They will help in about four winters. This one starts in four weeks.', later: [{ ev: 'energy-winter', in: [3, 6], p: 0.6 }] }),
    o('Windfall tax on energy producers to fund relief', { cost: 1, approval: 4, economy: -2, inflation: 0.3, groups: { business: -4 } }, { tags: ['taxup', 'state'], lean: -1, vote: 0.3, out: 'The producers warn it will kill investment, then report record profits, slightly smaller than planned, at a celebration dinner.' }) ],
  { tone: 'dilemma', story: 'energy', cd: 36, w: s => s.flags.energyCrisis ? 3 : 0.8, bg: 'You import a third of your gas. Storage covers about six weeks, or four if it is cold.',
    say: ['Popular and open-ended. The bill is ours.', 'Cheaper. Someone will always be just over the line.', 'Right in the long run. Winter is not the long run.', 'Popular with everyone except the people paying it.'] }),
ev('energy-suppliers', E, 'environment', 'Four suppliers go bust before lunch',
  (s, ctx) => came(ctx, 'energy-shock')
    ? 'Since you capped bills {prevago}, four small energy suppliers have collapsed under the cap. The largest, with 300,000 customers, was run from a flat above a launderette by two former estate agents.'
    : 'Four small energy suppliers have collapsed under the price cap. The largest, with 300,000 customers, turns out to have been run from a flat above a launderette by two former estate agents.',
  [ o('Fund a supplier of last resort', { cost: 5, approval: 1 }, { tags: ['state'], lean: -1, out: 'Customers move to a state-backed supplier. Their first bill arrives addressed to the company that went bust, with a late payment charge.' }),
    o('Raise the cap to keep the rest afloat', { approval: -3, inflation: 0.6, credibility: -1, groups: { pensioners: -3 } }, { tags: ['market', 'uturn'], lean: 1, out: s => picked(s, 'energy-shock', 'state') ? 'The suppliers survive. Bills rise after all, a few months after ministers posed beside a giant padlock to promise they would not.' : 'The suppliers survive. Bills rise, and the cap becomes mainly a ceiling on other people\'s hopes.', news: 'Government "recalibrates" frozen bills upwards' }),
    o('Let the big suppliers absorb their customers', { economy: -1, approval: -1 }, { tags: ['market'], out: 'The giants take on the customers, along with their unanswered complaints, which go into a warehouse with their own.' }) ],
  { tone: 'comic', chain: true, story: 'energy' }),
ev('energy-winter', E, 'environment', 'Blackout warning for January',
  (s, ctx) => (came(ctx, 'energy-shock', 2)
    ? 'The wind farms you fast-tracked {prevago} are still on paper. '
    : came(ctx, 'energy-shock', 1)
      ? 'Your targeted support helps people pay for power; it cannot make more of it. '
      : '') + 'The grid operator warns of rolling power cuts if January is cold and windless. Hospitals have backup generators. Many care homes and households do not.',
  [ o('Pay heavy industry to cut demand at peak times', { cost: 3, economy: -1, stability: 1 }, { tags: ['cautious'], out: 'Factories pause at peak hours. Output dips, the lights stay on, and the care homes never notice, which was the point.' }),
    o('Restart a mothballed coal plant', { environment: -4, green: -0.6, stability: 2, approval: 1 }, { tags: ['dirty'], lean: 1, out: 'The old plant comes back to life. Ministers who opened its demolition fund last year are not available for comment.', news: 'Coal back on the grid as blackout fears grow' }),
    o('Launch a national energy-saving campaign', { approval: -1, stability: -1 }, { tags: ['green'], risk: true, out: 'Adverts urge households to turn the heating down a degree. The minister fronting them is photographed in shirtsleeves in January.', later: [{ fx: { stability: -4, approval: -4, economy: -2 }, in: [1, 2], p: 0.35, note: 'Rolling blackouts hit three regions during a cold snap', news: 'Lights go out across {country} as grid buckles' }] }) ],
  { tone: 'serious', chain: true, story: 'energy' }),

// --- Storyline: steelworks ---
ev('steel-closure', E, 'chancellor', 'Ironvale to close with 4,000 jobs',
  'The owners of the Ironvale steelworks in {region} say it loses money every day and will close in three months. It has been the town\'s largest employer for a century. Four ministers have visited it; none in the last two years.',
  [ o('Take a public stake to keep it open', { cost: 4, annual: [1.5, 24], approval: 3, unemployment: -0.1, groups: { rural: 4, public: 2 } }, { tags: ['state', 'union'], lean: -1, out: 'The furnaces stay lit at public expense. The town holds a street party. The Treasury holds its breath.', later: [{ ev: 'steel-buyer', in: [8, 14], p: 0.6 }] }),
    o('Fund retraining and a regional jobs fund', { cost: 2, approval: -1, unemployment: 0.15, groups: { rural: -3 } }, { tags: ['cautious', 'reform'], out: 'Courses open in logistics and software. Take-up is slow: most of the workforce is over fifty and has made steel all its life.' }),
    o('Let it close; the market has spoken', { approval: -3, unemployment: 0.3, economy: 1, groups: { rural: -6 }, stability: -2 }, { tags: ['market'], lean: 2, out: 'The furnaces go out in the spring. The jobs go with them, and so does the town\'s opinion of the {party}.', news: 'Steel town betrayed, say unions, as plant closure confirmed' }),
    o('Subsidise a switch to green steel', { cost: 6, green: 1, environment: 2, approval: 2, groups: { rural: 3 } }, { tags: ['green', 'state'], lean: -1, risk: true, out: 'Engineers start planning an electric furnace. It is the future of steel, provided the future arrives on budget.' }) ],
  { tone: 'serious', story: 'steel', once: true }),
ev('steel-buyer', E, 'chancellor', 'A buyer for Ironvale, with conditions',
  (s, ctx) => (came(ctx, 'steel-closure') ? 'You kept Ironvale\'s furnaces lit {prevago}. ' : '') + 'A conglomerate from {partner} now wants your stake. It promises five years of jobs, a museum of steelmaking, and that its founder will stop calling {country} "the little one".',
  [ o('Sell, with job guarantees written in', { cost: -4, approval: 1, economy: 1 }, { tags: ['market'], lean: 1, out: 'The sale goes through. The guarantees run for five years. The buyer\'s lawyers are already working on year six.' }),
    o('Keep it in public hands', { approval: 1, annual: [1, 24] }, { tags: ['state'], lean: -1, out: 'Ironvale stays yours: the furnaces, the pension fund and the roof, which you are now told is mostly a memory of a roof.' }),
    o('Block the sale on security grounds', { influence: -2, approval: 2, groups: { rural: 2 } }, { tags: ['hardline'], lean: 1, out: '{partner} is offended. Asked which security grounds, officials say "steel" and then, after a pause, "generally".' }) ],
  { tone: 'comic', chain: true, story: 'steel' }),

// --- Storyline: automation ---
ev('ai-jobs', T, 'chancellor', 'Your call is important to a machine',
  'Three of the biggest employers in {region} will replace 30,000 call-centre staff with AI assistants. The assistants were trained on recordings of the staff they are replacing, and have picked up their habit of saying "bear with".',
  [ o('Launch a national retraining guarantee', { cost: 3, annual: [2, 24], approval: 2, unemployment: -0.1, tech: 1 }, { tags: ['reform', 'spend'], out: 'A retraining scheme opens. Its enquiry line is answered by an AI assistant, which the minister calls "an oversight" and the assistant calls "a priority".', later: [{ ev: 'ai-regulation', in: [6, 12], p: 0.55 }] }),
    o('Tax automation to slow it down', { approval: 2, economy: -3, growth: -0.2, groups: { business: -5 } }, { tags: ['taxup', 'state'], lean: -1, out: 'The jobs stay, for now. The investment goes to {partner}, where the assistants are now answering {adj} phones from abroad.' }),
    o('Embrace it: cut red tape for AI firms', { economy: 3, growth: 0.3, tech: 2, approval: -2, unemployment: 0.3, groups: { young: -2, business: 4 } }, { tags: ['tech', 'market'], lean: 1, out: '{region} becomes a test bed. Productivity rises, and so does the number of people shouting "speak to a human" at their phones.', later: [{ ev: 'ai-regulation', in: [4, 9], p: 0.7 }] }) ],
  { tone: 'dilemma', story: 'ai', once: true, w: 0.9 }),
ev('ai-regulation', T, 'chancellor', 'The fake that fooled two ministers',
  (s, ctx) => came(ctx, 'ai-jobs', 2)
    ? 'The AI test bed you opened in {region} {prevago} has produced its first big export: a fake video of a hospital chief confessing to fraud, shared four million times. Two of your ministers shared it. One has not deleted it.'
    : came(ctx, 'ai-jobs', 0)
      ? 'Your retraining scheme now offers a course in spotting fakes. Two ministers should have taken it: both shared a fake video of a hospital chief confessing to fraud, seen four million times. One has not deleted it.'
      : 'A fake video of a hospital chief confessing to fraud was shared four million times before it was exposed. Two of your ministers shared it. One has not yet deleted it.',
  [ o('Pass a strict AI safety law', { approval: 3, economy: -1, credibility: 2, tech: -0.5 }, { tags: ['state', 'reform'], vote: 0.3, out: 'The law passes. The tech industry warns it will stifle innovation, in a statement it plainly did not write itself.' }),
    o('Agree a voluntary code with industry', { approval: -1, economy: 1 }, { tags: ['market', 'tech'], out: 'The firms sign the code. Compliance is voluntary, they point out, and so is reading it.' }),
    o('Create a regulator with teeth but light rules', { cost: 1, approval: 1, tech: 0.5 }, { tags: ['reform', 'tech'], out: 'A new regulator opens with sharp teeth and very little to bite. Its first ruling concerns its own logo, which an AI designed.' }) ],
  { tone: 'comic', chain: true, story: 'ai' }),

// --- Storyline: tech giant ---
ev('tech-hq', T, 'chancellor', 'Halcyon would like a deal',
  'Halcyon, the search and cloud giant, will bring 12,000 jobs to {capital} for a tax rate "in single figures, ideally the first one". Its founder wants an answer before his afternoon ice bath.',
  [ o('Agree the tax deal', { economy: 4, growth: 0.3, unemployment: -0.15, tech: 1.5, approval: -1, credibility: -1 }, { tags: ['market', 'business'], lean: 1, out: 'Halcyon arrives with a glass headquarters and an effective tax rate best described as decorative.', later: [{ ev: 'tech-privacy', in: [6, 12], p: 0.5 }] }),
    o('Offer standard incentives only', { economy: 1, risk: 1 }, { tags: ['cautious'], risk: true, out: 'Halcyon thanks you for your time and says it is "considering all options", one of which has just abolished its taxes.', later: [{ fx: { economy: -2, approval: -1 }, in: [2, 3], p: 0.55, note: 'Halcyon chose {partner} instead', news: 'Halcyon snubs {country} for {partner}' }] }),
    o('Refuse: no special treatment for big tech', { approval: 2, economy: -2, groups: { young: 2, business: -3 } }, { tags: ['state', 'integrity'], lean: -1, out: 'You refuse. Halcyon\'s founder publishes a long essay about countries that "fear the future". It is very popular in {partner}.' }) ],
  { tone: 'comic', story: 'tech', once: true }),
ev('tech-privacy', T, 'home', 'Halcyon knows where you were',
  (s, ctx) => (came(ctx, 'tech-hq') ? 'The tax deal you gave Halcyon {prevago} is now the second most embarrassing thing about it. ' : '') + 'Leaked files show Halcyon sold millions of location records to advertisers, including a minister "on a hospital visit" who spent three hours at a garden centre.',
  [ o('Impose a record fine', { approval: 3, economy: -1, credibility: 2 }, { tags: ['state', 'integrity'], out: 'Halcyon pays the fine, about eleven hours of its revenue, and describes the matter as closed and the fine as "tax-deductible".' }),
    o('Quietly negotiate new safeguards', { approval: -3, credibility: -3 }, { tags: ['business', 'spin'], out: 'Safeguards are agreed in private, which is exactly where nobody believes they will stay. Halcyon knows where the meeting was.', news: 'Government accused of going soft on Halcyon' }),
    o('Launch a full public inquiry', { cost: 0.5, approval: 1, credibility: 1 }, { tags: ['cautious', 'integrity', 'inquiry'], out: s => inquiries(s) >= 3 ? `Your ${ord(inquiries(s) + 1)} inquiry is launched. The civil service now keeps a spare chair for retired judges.` : 'An inquiry is launched. It will report in two years, roughly the time it takes to read Halcyon\'s terms and conditions.' }) ],
  { tone: 'comic', chain: true, story: 'tech' }),

// --- Storyline: cost of living ---
ev('food-prices', E, 'chancellor', 'The weekly shop costs 14% more',
  'Food prices have risen 14% in a year. Food banks in {region} report record demand, much of it from people in work. The two largest supermarkets have just reported record profits.',
  [ o('Temporary VAT cut on essentials', { cost: 3, annual: [3, 12], approval: 4, inflation: -0.6, groups: { families: 4, lowincome: 4 } }, { tags: ['taxdown', 'spend'], out: 'Prices on essentials ease a little. The supermarkets pass on part of the cut, and advertise the fact on billboards that cost more than the cut.', later: [{ ev: 'wage-demands', in: [3, 6], p: P(0.2, s => (s.econ.inflation - 3) / 10) }] }),
    o('Increase support payments for low-income families', { cost: 2, annual: [2.5, 12], approval: 2, groups: { lowincome: 6 } }, { tags: ['welfare', 'spend'], lean: -1, out: 'Payments rise for the poorest families. It helps. The queues at the food banks shorten, slowly.' }),
    o('Investigate supermarket profiteering', { approval: 2, economy: -1, inflation: -0.2 }, { tags: ['populist', 'state', 'inquiry'], risk: true, out: 'The investigation finds margins "elevated but explicable". The supermarkets cut the price of bananas while the cameras are there.' }),
    o('Hold firm: inflation must be beaten first', { approval: -4, credibility: 2, groups: { lowincome: -5, families: -3 } }, { tags: ['cautious', 'cut'], lean: 1, out: 'You hold the line on inflation. Food bank volunteers are asked for their view on the radio, and give it.', later: [{ ev: 'wage-demands', in: [2, 5], p: 0.6 }] }) ],
  { tone: 'serious', story: 'col', cond: s => s.econ.inflation > 3.5, cd: 24 }),
ev('wage-demands', E, 'chancellor', 'The unions name their price',
  (s, ctx) => {
    const inf = s.econ.inflation.toFixed(1);
    if (came(ctx, 'food-prices', 3)) return `You said {prevago} that inflation must be beaten first. It is ${inf}%, and unbeaten. The Federation of Trade Unions wants every public sector worker to get a rise to match, or it will ballot for coordinated strikes.`;
    if (came(ctx, 'food-prices', 0)) return `The supermarkets kept most of your VAT cut and inflation is ${inf}%. The Federation of Trade Unions wants every public sector worker to get a rise to match, or it will ballot for coordinated strikes.`;
    return `The Federation of Trade Unions wants every public sector worker to get a rise matching inflation, now ${inf}%, or it will ballot for coordinated strikes. Its general secretary has already booked the hall.`;
  },
  [ o('Agree inflation-matching rises', { annual: [8, 24], approval: 2, inflation: 0.5, services: 2, groups: { public: 8 } }, { tags: ['union', 'spend'], lean: -1, out: 'The deal is done. The unions celebrate, and the fiscal hawks in your party start a new group chat called "Concerned (private)".', news: 'Unions celebrate as government caves on pay' }),
    o('Offer half of inflation', { annual: [4, 24], strikes: 1, groups: { public: -3 } }, { tags: ['cautious'], out: 'The unions call it "half an offer and a whole insult" and start printing ballot papers.', later: [{ ev: 'general-strike', in: [2, 4], p: 0.3 }] }),
    o('Refuse: no pay rises above 2%', { approval: -2, credibility: 1, strikes: 2, groups: { public: -8 } }, { tags: ['cut', 'hardline'], lean: 2, out: 'The 2% limit stands. The ballot papers were already printed: someone had guessed.', later: [{ ev: 'general-strike', in: [1, 3], p: 0.6 }] }) ],
  { tone: 'dilemma', chain: true, story: 'col', cond: s => s.econ.inflation > 2.5 }),
ev('general-strike', 'Industrial action', 'chancellor', 'Everything shuts on Tuesday',
  (s, ctx) => (came(ctx, 'wage-demands', 1)
    ? 'The unions have answered your offer of half of inflation. '
    : came(ctx, 'wage-demands', 2)
      ? 'Your 2% limit has achieved what no union leader could: unity. '
      : String(ctx?.from || '').startsWith('strike-')
        ? 'You called the last strike "unacceptable". Every other union has taken that as an invitation. '
        : '') + 'Two million public sector workers walk out on the same day, the biggest strike in a generation. Schools, hospitals and trains are running on goodwill and agency staff.',
  [ o('Return to talks with a better offer', { annual: [5, 24], approval: 1, strikes: -2, groups: { public: 5 } }, { tags: ['union'], lean: -1, out: 'Talks resume with biscuits and a better offer. Both sides claim victory, which is how you know it is over.' }),
    o('Introduce minimum service laws', { approval: -1, strikes: -1, stability: -3, groups: { public: -6 } }, { tags: ['hardline'], lean: 2, vote: 0.5, out: 'The law passes. The unions challenge it in the courts, where the court staff are also on strike.' }),
    o('Ride it out', { approval: -3, economy: -2, growth: -0.4, strikes: 1, stability: -3 }, { tags: ['cut'], lean: 1, risk: true, out: 'You decide to ride it out. The unions, it turns out, had planned a longer ride, and booked the coaches.' }) ],
  { tone: 'dilemma', chain: true, story: 'col' }),

// --- Storyline: credit downgrade ---
ev('credit-watch', E, 'chancellor', 'Granite Ratings is concerned',
  'Granite Ratings, which rated three failed banks "excellent" until the morning they failed, says it may downgrade {country} unless there is a credible plan to cut borrowing.',
  [ o('Announce a fiscal rule and a spending review', { credibility: 4, economy: 2, approval: -1, loyalty: -1 }, { tags: ['cautious', 'cut'], lean: 1, out: 'A fiscal rule is announced. Granite welcomes it, and sets a reminder to check whether you follow it.', later: [{ ev: 'credit-downgrade', in: [4, 8], p: s => s.econ.deficitPct > 4 ? 0.5 : 0.1 }] }),
    o('Dismiss the agency as politically motivated', { approval: 1, credibility: -3 }, { tags: ['populist', 'blame'], out: 'You call Granite politically motivated. Its reply is one line long: "We note the Prime Minister\'s view."', later: [{ ev: 'credit-downgrade', in: [2, 5], p: s => s.econ.deficitPct > 3 ? 0.7 : 0.35 }] }),
    o('Raise a temporary solidarity levy on high earners', { approval: 1, economy: -1, credibility: 2, groups: { business: -4 } }, { tags: ['taxup'], lean: -1, vote: 0.35, out: 'The levy passes. Several high earners discover a sudden fondness for {partner}, until they check its weather.', later: [{ fx: { cost: -8 }, in: [3, 4], note: 'The solidarity levy raised more than expected' }] }) ],
  { tone: 'comic', story: 'debt', cond: s => s.econ.debtRatio > 85 || s.econ.deficitPct > 4.5, cd: 30, w: s => 1 + (s.econ.deficitPct - 4) / 2,
    bg: s => `Debt is ${Math.round(s.econ.debtRatio)}% of national income and the deficit ${s.econ.deficitPct.toFixed(1)}%. Granite's analysts have been seen in cafés near the Treasury, ordering nothing.` }),
ev('credit-downgrade', E, 'chancellor', 'Downgraded',
  (s, ctx) => (came(ctx, 'credit-watch', 1)
    ? 'You called Granite politically motivated {prevago}. It has replied in its own way: it has cut {country}\'s credit rating. '
    : came(ctx, 'credit-watch', 0)
      ? 'Granite checked whether you were following your fiscal rule. It has cut {country}\'s credit rating. '
      : came(ctx, 'ec-hole', 1)
        ? 'Granite has found the hole you filled with borrowing {prevago}, and cut {country}\'s credit rating. '
        : 'Granite has cut {country}\'s credit rating. ') + 'Borrowing costs jumped overnight, the crown fell, and the opposition has issued a statement of deep and joyful concern.',
  [ o('Emergency budget: immediate spending cuts', { credibility: 5, economy: 1, services: -3, approval: -4, groups: { public: -6 } }, { tags: ['cut'], lean: 2, vote: 0.5, act: 'cutSpend', out: 'The cuts reassure the markets, who do not use public services.' }),
    o('Reassure markets and stay the course', { credibility: -2, economy: -3, growth: -0.3 }, { tags: ['cautious'], out: 'You reassure the markets. They reply in the only language they speak, which is a higher interest rate.' }),
    o('Blame the previous government', { approval: 1, credibility: -2, opposition: -1 }, { tags: ['spin', 'blame'], out: s => s.turn >= 36 ? `You blame the previous government. After ${inOffice(s)} in office, several journalists point out that it was you.` : 'You blame the previous government. It is a familiar tune, and for now people still hum along.' }) ],
  { tone: 'dilemma', chain: true, story: 'debt' }),
ev('bond-jitters', E, 'chancellor', 'The bond market has noticed you',
  'Ten-year borrowing costs are at a fifteen-year high. The central bank governor has cancelled a holiday, which in his line of work counts as a public warning. He has also stopped returning texts.',
  [ o('Cut the deficit with an emergency package', { credibility: 6, economy: 2, services: -3, approval: -4, cost: -10 }, { tags: ['cut'], lean: 1, vote: 0.45, out: 'Spending is cut hard. Yields fall, and so does your standing in the members\' tearoom.' }),
    o('Ask the central bank for support', { credibility: -3, inflation: 0.8, economy: 1 }, { tags: ['state'], risk: true, out: 'The central bank steps in, reluctantly and visibly. Its independence is now a talking point, which is the one thing it never wants to be.' }),
    o('Sack the Chancellor to restore confidence', { credibility: 3, loyalty: -4, economy: 2 }, { tags: ['reform'], act: 'sackChancellor', out: 'The markets rally on news of the sacking: the first time the old Chancellor ever moved them upwards.' }) ],
  { tone: 'dilemma', cond: s => s.econ.premium > 1.2 || s.econ.deficitPct > 6.5, cd: 12, recur: true, w: s => 1 + s.econ.premium }),

// --- Standalone economy ---
ev('min-wage', E, 'chancellor', 'The minimum wage question',
  'The Low Pay Commission recommends a 9% rise in the minimum wage. Small business groups warn of job losses, in a letter co-signed by a bakery chain with 900 branches and a chief executive on 4 million crowns.',
  [ o('Accept in full', { approval: 3, unemployment: 0.15, inflation: 0.2, groups: { lowincome: 6, young: 3, business: -5 } }, { tags: ['union', 'welfare'], lean: -1, out: 'The rise goes through in full. Low-paid workers notice. So does the bakery chain, which puts up the price of a sausage roll and blames you on the wrapper.' }),
    o('Phase it in over two years', { approval: 1, groups: { lowincome: 3, business: -1 } }, { tags: ['cautious'], out: 'The rise is phased in. Both sides are disappointed, which the Treasury regards as balance.' }),
    o('Reject: protect small firms', { approval: -2, economy: 1, groups: { lowincome: -5, business: 4 } }, { tags: ['market', 'business'], lean: 1, out: 'Small firms are relieved, as is the bakery chain, which is not one. Low-paid workers are told the economy needs them to stay affordable.' }) ],
  { tone: 'dilemma', cd: 24 }),
ev('gig-ruling', E, 'chancellor', 'The riders are employees',
  'The Supreme Court has ruled that delivery riders for QuickDrop are entitled to holiday pay and pensions. QuickDrop is threatening to leave {country}, presumably within thirty minutes.',
  [ o('Write the ruling into law for all gig workers', { approval: 2, economy: -2, groups: { young: 4, business: -4 } }, { tags: ['union', 'state'], vote: 0.3, lean: -1, out: 'The ruling becomes law. QuickDrop does not leave, but its delivery charge doubles and is renamed a "fairness fee".' }),
    o('Create a new "independent worker" category', { approval: 1, economy: 1 }, { tags: ['reform'], out: 'A third kind of worker is created. Lawyers are delighted: it will take ten years of cases to find out what it means.' }),
    o('Legislate to overturn the ruling', { approval: -3, economy: 2, credibility: -2, groups: { young: -5, business: 3 } }, { tags: ['market'], lean: 2, vote: 0.55, out: 'The ruling is overturned. Riders protest outside parliament. Most of them arrive within ten minutes, and are rated by the police.' }) ],
  { tone: 'dilemma', once: true }),
ev('crypto-collapse', T, 'chancellor', 'CoinHarbour sinks',
  'CoinHarbour, which sponsored the prime-time weather forecast and the drinks at your last party conference, has collapsed. 400,000 people have lost their savings. Its founder is said to be "travelling".',
  [ o('Compensate small savers', { cost: 2, approval: 2, credibility: -1 }, { tags: ['spend', 'populist'], out: 'Small savers get some money back. Others ask why the taxpayer is insuring a casino that did the weather.' }),
    o('Bring crypto under full financial regulation', { approval: 2, tech: -0.3, credibility: 1 }, { tags: ['state', 'reform'], out: 'Crypto is brought under financial rules. The industry warns this will drive innovation abroad, where the founder already is.' }),
    o('Caveat emptor: warn the public, no bailout', { approval: -2, credibility: 1, groups: { young: -3 } }, { tags: ['market'], lean: 1, out: 'You remind the public that investments can go down as well as up. 400,000 people reply that they had noticed. The party returns the drinks money, eventually.' }) ],
  { tone: 'comic', once: true }),
ev('wealth-fund', E, 'chancellor', 'A fund for the nation\'s wealth',
  'Economists propose a national wealth fund to invest in green industry. Other countries fund theirs from oil. You would fund yours from borrowing, which the economists call "a detail".',
  [ o('Create the fund with a large endowment', { cost: 12, growth: 0.2, tech: 1, green: 0.6, credibility: -1 }, { tags: ['state', 'green'], lean: -1, out: 'The fund launches with a large cheque and a larger logo. Returns are expected in about a decade, or two governments.', later: [{ fx: { growth: 0.4, economy: 2 }, in: [12, 20], note: 'Wealth fund investments begin to pay off' }] }),
    o('A small pilot fund only', { cost: 3, growth: 0.1 }, { tags: ['cautious'], out: 'A pilot fund opens, with enough money to be noticed and not quite enough to matter. Its first investment is its own office.', later: [{ fx: { economy: 1 }, in: [12, 18], note: 'The wealth fund pilot reports modest returns' }] }),
    o('Reject it: the state is a poor investor', { credibility: 1, groups: { business: 1 } }, { tags: ['market'], lean: 1, out: 'The idea is dropped. The economists write to the papers. The fiscal hawks send you a card, unsigned, out of caution.' }) ],
  { tone: 'comic', once: true, w: 0.7 }),
ev('pension-age', E, 'chancellor', 'Sixty-eight is the new sixty-seven',
  'People are living longer, which the Treasury regards as a costing issue. It wants the state pension age raised to 68. Your most reliable voters are, disproportionately, 67.',
  [ o('Raise the pension age to 68', { approval: -5, credibility: 3, annual: [-6, 120], groups: { pensioners: -6, families: -3 } }, { tags: ['reform', 'cut'], lean: 1, vote: 0.5, out: 'The pension age rises. It is responsible, overdue and deeply unpopular with the people most likely to vote, and to write in.', later: [{ ev: 'pension-protest', in: [1, 3], p: 0.65 }] }),
    o('Means-test pensions for the wealthiest', { approval: -2, annual: [-3, 120], groups: { pensioners: -3, lowincome: 1 } }, { tags: ['reform'], lean: -1, vote: 0.35, out: 'The wealthiest pensioners lose part of their pension and gain a new hobby: writing to newspapers.' }),
    o('Kick it into the long grass', { credibility: -2 }, { tags: ['cautious'], out: s => s.turn >= 48 ? `The decision is postponed, again. After ${inOffice(s)}, the long grass is now a small, well-tended meadow with a bench.` : 'The decision is postponed. The bill keeps growing, quietly, in someone else\'s future.' }) ],
  { tone: 'dilemma', story: 'pension', once: true, cond: s => s.turn > 8 }),
ev('pension-protest', 'Public opinion', 'chancellor', 'The silver march',
  (s, ctx) => (came(ctx, 'pension-age') ? 'You raised the pension age {prevago}. ' : '') + 'Tens of thousands of pensioners, many lifelong {party} voters, have marched on {capital}. They were orderly, punctual and had brought their own sandwiches. The police were unnerved.',
  [ o('Offer transitional protection for those near retirement', { approval: 2, annual: [1.5, 60], groups: { pensioners: 4 } }, { tags: ['cautious'], out: 'Protection for those near retirement calms the marchers. They go home on time, exactly as they arrived, and tidy up.' }),
    o('Stand firm', { approval: -2, credibility: 2, groups: { pensioners: -4 } }, { tags: ['reform'], lean: 1, out: 'You stand firm. The marchers have already booked the same coaches for next month, at the group rate.' }),
    o('Reverse the policy', { approval: 3, credibility: -5, annual: [5, 120], groups: { pensioners: 5 } }, { tags: ['populist', 'uturn'], act: 'brokenVote', out: 'The policy is "recalibrated" back to where it started. The pensioners cheer. Your credibility with everyone under sixty goes for a long walk.', news: 'Pension age rise reversed in "recalibration"' }) ],
  { tone: 'comic', chain: true, story: 'pension' }),
ev('trade-deal', 'Foreign affairs', 'foreign', 'A trade deal with {ally}',
  'Negotiators have agreed a free trade deal with {ally}. Prices would fall and exporters would gain. Farmers fear cheap imports, and {ally}\'s cheese lobby has already ordered the champagne.',
  [ o('Sign it', { economy: 3, growth: 0.3, inflation: -0.3, influence: 3, groups: { rural: -6, business: 4 } }, { tags: ['market'], lean: 1, vote: 0.3, out: 'The deal is signed. Shoppers save money. Farmers do the arithmetic and start fuelling their tractors.', later: [{ ev: 'farm-anger', in: [3, 6], p: 0.6 }] }),
    o('Demand protections for agriculture first', { economy: 1, influence: 1, groups: { rural: 2 } }, { tags: ['cautious', 'rural'], risk: true, out: 'You send the negotiators back. {ally} sighs diplomatically and reopens the chapter on cheese, all ninety pages of it.', later: [{ fx: { economy: 2, influence: 2 }, in: [4, 7], p: 0.55, note: 'A revised trade deal with {ally} is signed', news: 'Trade deal signed after farm safeguards agreed', averted: 'Trade talks with {ally} collapse' }] }),
    o('Walk away from the talks', { influence: -3, economy: -1, groups: { rural: 4 } }, { tags: ['rural', 'hardline'], out: 'The talks collapse. Farmers are delighted. Exporters ring {partner} to ask if it is still interested.' }) ],
  { tone: 'dilemma', story: 'trade', once: true }),
ev('farm-anger', 'Public opinion', 'environment', 'Tractors on the motorway',
  (s, ctx) => (came(ctx, 'trade-deal') ? 'Since you signed the deal with {ally} {prevago}, farmers have blocked' : 'Farmers angry at imports from {ally} have blocked') + ' every motorway into {capital}. They have brought a sheep. Nobody knows what the sheep is for, which makes it more effective.',
  [ o('Offer a farm support package', { cost: 2, annual: [1, 36], approval: 1, groups: { rural: 6 } }, { tags: ['spend', 'rural'], out: 'A support package is agreed and the tractors go home. The sheep, it emerges, was borrowed and goes home too.' }),
    o('Order the police to clear the roads', { approval: -1, stability: -1, groups: { rural: -5 } }, { tags: ['hardline'], lean: 1, out: 'The roads are cleared. Footage of three officers negotiating with a sheep leads every bulletin. The sheep wins.' }),
    o('Meet farming leaders and promise a review', { groups: { rural: 2 }, stability: 1 }, { tags: ['cautious', 'inquiry'], out: 'A review is promised. The farmers agree to move, on the understanding that they know where the review lives.' }) ],
  { tone: 'comic', chain: true, story: 'trade' }),
ev('port-automation', I, 'transport', 'The port and the wading bird',
  'A consortium wants to build a deep-water container port in {region}, with thousands of jobs. The site is a protected wetland, home to a rare and extremely photogenic wading bird with its own fan club.',
  [ o('Approve it', { economy: 3, growth: 0.2, environment: -4, unemployment: -0.1, groups: { business: 3, urban: -2 } }, { tags: ['business', 'dirty'], lean: 1, out: 'The diggers move in. The bird moves out, and onto every protest banner in the country.', later: [{ fx: { growth: 0.3, economy: 1 }, in: [18, 30], note: 'The new port opens and trade volumes rise' }] }),
    o('Approve a smaller site with green conditions', { economy: 1, environment: -1 }, { tags: ['cautious', 'green'], out: 'A smaller port is approved with a bird sanctuary attached. The consortium says it is too small. The bird has not commented.' }),
    o('Reject it to protect the wetland', { environment: 3, economy: -1, groups: { young: 2, business: -3 } }, { tags: ['green'], lean: -1, out: 'The wetland is saved. The consortium builds in {partner}. The bird remains unaware of its economic significance.' }) ],
  { tone: 'comic', once: true }),
ev('currency-slide', E, 'chancellor', 'The crown takes a holiday',
  s => `The {adj} crown has hit a ten-year low. Imports cost more, exporters are delighted, and a week abroad now costs what a fortnight did.${s.econ.premium > 1 ? ' Traders mention your borrowing in every other sentence.' : ''}`,
  [ o('Talk up the economy and do nothing', { inflation: 0.8, economy: 1 }, { tags: ['cautious'], out: 'You tell everyone the economy is strong. The crown listens politely and carries on falling.' }),
    o('Announce measures to cut the deficit', { credibility: 3, approval: -2, inflation: 0.3 }, { tags: ['cut'], lean: 1, out: 'The deficit measures steady the currency. Voters notice the cuts some time before they notice the crown.' }),
    o('Launch an export promotion drive', { cost: 1, economy: 2, growth: 0.1, inflation: 0.6 }, { tags: ['business'], out: 'Ministers tour the world selling {adj} goods, on expenses priced in foreign money. Exports rise. So does the price of everything imported.' }) ],
  { tone: 'comic', cd: 30, w: s => 0.5 + s.econ.premium }),
ev('tax-avoidance', E, 'chancellor', 'The Harbour Papers',
  'Leaked files show 300 of {country}\'s richest people used offshore trusts to avoid tax. Two are {party} donors. One gave a speech at your conference on "fairness", and is on the next honours list.',
  [ o('Crack down with new anti-avoidance laws', { approval: 4, cost: -3, credibility: 3, loyalty: -2, groups: { business: -2 } }, { tags: ['integrity', 'state'], vote: 0.3, out: 'Anti-avoidance laws pass. Two donors cancel their pledges, and the party treasurer develops a twitch.' }),
    o('Return the donors\' money and review the rules', { approval: 1, credibility: 1, cost: 0.5 }, { tags: ['integrity', 'cautious', 'inquiry'], out: 'The donations are returned and the rules reviewed. The donors are wounded, though not financially. The honour survives the review.' }),
    o('Defend it as legal tax planning', { approval: -5, credibility: -4, groups: { business: 2 } }, { tags: ['market', 'spin'], lean: 2, out: 'You point out that it was all legal. It was. That turns out to be the problem.', news: 'PM defends donors named in Harbour Papers' }) ],
  { tone: 'comic', once: true }),
ev('four-day-week', E, 'chancellor', 'Thursday is the new Friday',
  'A pilot at 70 firms found productivity held up on a four-day week. Campaigners want the civil service to try it next. The civil service has volunteered with a speed nobody has seen from it before.',
  [ o('Trial it across the civil service', { approval: 2, services: -1, groups: { young: 4, public: 4 } }, { tags: ['reform', 'union'], lean: -1, risk: true, out: 'The trial begins. Productivity mostly holds up. On Fridays, the phones in every ministry ring out in perfect unison.' }),
    o('Encourage private firms to experiment', { approval: 1 }, { tags: ['cautious'], out: 'Firms are encouraged to experiment. A few do, and their staff become unbearable on Thursday evenings.' }),
    o('Reject it as a fantasy', { approval: -1, groups: { young: -3, business: 2 } }, { tags: ['market'], lean: 1, out: 'You call it a fantasy, on a Friday afternoon, from a constituency garden party. Younger voters make a note of the word.' }) ],
  { tone: 'comic', once: true, w: 0.7 }),
ev('recession-warning', E, 'chancellor', 'The R-word',
  s => `Weak growth, falling orders, rising layoffs: the Institute of Economic Studies says recession is likely.${s.econ.growth < 0 ? ' Some say it has already started.' : ''} {chancellor} has banned the word from Treasury meetings and now says "growth-adjacent".`,
  [ o('Stimulus: bring forward infrastructure projects', { cost: 8, growth: 0.6, unemployment: -0.2, credibility: -1 }, { tags: ['spend', 'borrow'], lean: -1, out: 'Projects are brought forward. Cranes return to the skyline, along with the question of who is paying for them.', later: [{ fx: { transport: 3, economy: 1 }, in: [8, 14], note: 'Stimulus projects come on stream' }] }),
    o('Temporary tax cuts for business', { cost: 5, growth: 0.4, economy: 2, groups: { business: 4 } }, { tags: ['taxdown', 'business'], lean: 1, out: 'Business taxes fall. Firms welcome the cut and promise to invest, once they have seen what happens next.' }),
    o('Hold steady and trust the recovery', { credibility: 1, approval: -1 }, { tags: ['cautious'], risk: true, out: 'You hold steady. The word stays banned in the Treasury. Nobody has told the economy.', later: [{ fx: { growth: -0.5, unemployment: 0.3 }, in: [2, 4], p: P(0.3, s => (1 - s.econ.growth) / 5), note: 'The slowdown deepens' }] }) ],
  { tone: 'dilemma', cond: s => s.econ.growth < 0.9, cd: 18 }),
ev('housing-bubble', E, 'chancellor', 'House prices up 12% in a year',
  'House prices rose 12% last year. Homeowners feel rich, first-time buyers feel nothing in particular, and the central bank says the market is overheating. Half the cabinet are landlords.',
  [ o('Tax empty and second homes', { approval: 2, cost: -1, groups: { young: 4, pensioners: -2 } }, { tags: ['taxup', 'state'], lean: -1, out: 'The tax lands. Second-home owners discover a sudden passion for letting to locals, on very short leases.' }),
    o('Help-to-buy subsidies for first-time buyers', { cost: 3, approval: 2, inflation: 0.2, groups: { young: 4 } }, { tags: ['spend', 'populist'], out: 'First-time buyers get help. Sellers notice the help and add it to the asking price.', later: [{ fx: { housing: -2 }, in: [6, 10], note: 'Subsidies push prices even higher' }] }),
    o('Relax planning rules to build more', { homes: 1, groups: { rural: -3, young: 3 } }, { tags: ['market', 'reform'], lean: 1, out: 'Planning rules are relaxed. Every proposed estate is met by a residents\' group with a laminated banner, two of them chaired by ministers.' }) ],
  { tone: 'dilemma', cd: 30, cond: s => s.econ.rate < 5 }),

// --- New storyline: the hole in the public finances ---
// ec-hole -> (review) ec-hole-review -> (review of the review) ec-hole-found
//         -> (round it away) ec-hole-found, 6-18 months later -> ec-hole-committee
ev('ec-hole', E, 'chancellor', 'A minor accounting error',
  s => `The Treasury has found a 12-billion-crown hole in the public finances. {chancellor} calls it "a rounding issue". ${s.econ.debtRatio > 90 ? 'With debt already high, the markets may round it differently.' : 'Nobody has yet asked which way it was rounded.'}`,
  [ o('Make emergency spending cuts to close it', { cost: -6, services: -2, approval: -3, credibility: 2, groups: { public: -3 } }, { tags: ['cut'], lean: 1, out: 'Departments are told to find savings by Friday. Most find them in the budgets of other departments.' }),
    o('Borrow to cover it and move on', { cost: 5, credibility: -2, approval: 1 }, { tags: ['spend', 'borrow'], lean: -1, out: 'The hole is filled with new borrowing. It is still a hole, technically, but now one that pays interest.',
      later: [{ ev: 'credit-downgrade', in: [3, 6], p: s => (s.econ.deficitPct > 5 ? 0.3 : 0.05) }] }),
    o('Commission an independent review', { cost: 0.5, credibility: 1, pc: -2 }, { tags: ['cautious', 'inquiry'], out: s => inquiries(s) >= 3 ? `A retired auditor leads your ${ord(inquiries(s) + 1)} inquiry. She asks for six months, a calculator and a list of the other ${inquiries(s)}.` : 'A retired auditor is appointed to investigate. She asks for six months, a calculator and no visitors.',
      news: 'Government orders review into missing billions', later: [{ ev: 'ec-hole-review', in: [4, 8], p: 0.85 }] }),
    o('Suggest rounding it in the opposite direction', { economy: 1, approval: 1, credibility: -1 }, { tags: ['spin'], risk: true, out: '{chancellor} revises the figures. The hole becomes a modest surplus, which is announced with a photocall. Three officials ask for their objections to be minuted.',
      later: [{ ev: 'ec-hole-found', in: [6, 18], p: s => clamp01(0.4 + (s.opp.strength - 50) / 150 + (50 - (s.cred ?? 50)) / 200) }] }) ],
  { tone: 'comic', story: 'hole', once: true, cond: s => s.turn > 4, w: s => 0.8 + Math.max(0, s.econ.deficitPct - 3) / 4,
    bg: 'Most of it is an IT contract paid for twice and a defence order priced in the wrong currency.',
    say: ['Painful and quick, and nobody can say we hid it.', 'Markets barely notice a hole the size of all the other holes.', 'A review buys time, and someone else to blame.', 'Technically, rounding goes both ways.'] }),
ev('ec-hole-review', E, 'chancellor', 'The auditor reports',
  (s, ctx) => (came(ctx, 'ec-hole') ? 'The auditor you appointed {prevago} has reported. ' : 'The review is in. ') + 'The hole is real, a little larger than thought, and partly caused by a contract to manage the Treasury\'s spreadsheets. The review itself came in over budget.',
  [ o('Publish it in full and act on every finding', { cost: -4, credibility: 3, approval: -1, services: -1, pc: -2 }, { tags: ['cut', 'inquiry'], lean: 1, out: 'The report is published with a plan to close the gap. Commentators call it honest, which in this context is a mixed review.' }),
    o('Publish it at 5pm on the Friday before a holiday', { credibility: -1, pc: 1 }, { tags: ['spin'], risk: true, out: 'The report appears as the country leaves for the long weekend. Nobody reads it, apart from the people paid to.',
      later: [{ fx: { credibility: -2, approval: -2 }, in: [1, 3], p: s => clamp01(0.35 + (s.opp.strength - 50) / 100), note: 'An opposition researcher spent the holiday weekend reading the review', news: 'Missing billions review "buried" on holiday Friday' }] }),
    o('Commission a review of the review', { cost: 0.5, credibility: -1, pc: -1 }, { tags: ['cautious', 'inquiry'], out: 'A second, larger review is set up to check the first. The auditor is asked to give evidence to it, and laughs for some time.',
      later: [{ ev: 'ec-hole-found', in: [6, 14], p: 0.45 }] }) ],
  { tone: 'comic', chain: true, story: 'hole',
    say: ['Take the pain now, while we can still blame the review.', 'Nobody reads anything on a holiday Friday.', 'If one review is good, two is rigour.'] }),
ev('ec-hole-found', E, 'chancellor', 'It was not a rounding issue',
  (s, ctx) => (ctx?.from ? ctx.from === 'ec-hole-review' : chose(s, 'ec-hole-review'))
    ? 'The review of the review you ordered {prevago} has leaked. The hole is now 19 billion crowns, and the working files sat in a folder named "do not open". Someone opened it.'
    : 'You rounded the 12 billion crowns away {prevago}. The fiscal watchdog has rounded them back. It is now 19 billion, and the column hiding it was headed "do not open".',
  [ o('Come clean, apologise and fix it properly', { cost: -8, credibility: 2, approval: -3, services: -2, pc: -2 }, { tags: ['cut', 'uturn'], lean: 1, out: s => `You apologise in the Commons and set out cuts to close the gap. After ${inOffice(s)} in office, honesty is respected, briefly, and then costed.` }),
    o('Blame Treasury officials', { credibility: -3, loyalty: -2, approval: -1 }, { tags: ['spin', 'blame'], risk: true, out: 'You blame unnamed officials. Within the hour, every official in the Treasury has named themselves, as not responsible.',
      later: [{ fx: { credibility: -2, approval: -2 }, in: [2, 6], p: 0.5, note: 'The official you blamed gave a long interview, with emails', news: 'Treasury official: "I told them it was not rounding"' }, { ev: 'ec-hole-committee', in: [1, 3], p: 0.5 }] }),
    o('Blame the previous government', { approval: -2, credibility: -2, opposition: -1 }, { tags: ['spin', 'blame'], out: s => s.turn >= 24 ? `You blame the previous government. After ${inOffice(s)}, the previous government is mostly you.` : 'You blame the previous government. It is not entirely untrue, which is the most anyone can say for it.',
      later: [{ ev: 'ec-hole-committee', in: [1, 3], p: s => clamp01(0.3 + (s.opp.strength - 50) / 100) }] }),
    o('Insist the watchdog rounded in the wrong direction', { credibility: -4, approval: -1, economy: -2 }, { tags: ['populist', 'spin'], risk: true, out: 'You accuse the watchdog of poor arithmetic. The watchdog publishes its arithmetic. It is very good arithmetic.',
      news: 'Watchdog publishes workings; workings are correct', later: [{ ev: 'ec-hole-committee', in: [1, 3], p: 0.8 }] }) ],
  { tone: 'comic', chain: true, story: 'hole' }),
ev('ec-hole-committee', E, 'chancellor', 'The Chancellor faces the committee',
  (s, ctx) => (came(ctx, 'ec-hole-found', 1)
    ? 'The officials you blamed have given evidence, with emails. Now the Treasury committee wants {chancellor}. '
    : came(ctx, 'ec-hole-found', 2)
      ? 'The Treasury committee would like to hear more about the previous government, from {chancellor}, under oath. '
      : came(ctx, 'ec-hole-found', 3)
        ? 'Since you questioned the watchdog\'s arithmetic, the Treasury committee has invited {chancellor} to do some arithmetic live. '
        : 'The Treasury committee has summoned {chancellor} to explain the missing billions. ') + 'In the final rehearsal, {chancellor} called the deficit "a matter of perspective". Rehearsals continue.',
  [ o('Let {chancellor} testify and hope', { credibility: 1, pc: -1 }, { tags: ['cautious'], risk: true, out: '{chancellor} arrives with three folders and a fixed smile. The committee has four hours and no other plans.',
      later: [{ fx: { credibility: -3, approval: -2 }, in: [1, 2], p: 0.45, note: 'Your Chancellor told the committee the missing billions were "broadly the right size"', news: 'Chancellor: missing billions "broadly the right size"' }] }),
    o('Send a junior minister with a heavy cold', { credibility: -2, opposition: 1 }, { tags: ['spin'], out: 'A junior minister answers every question with a cough and a promise to write to the committee. The letters are expected in due course.' }),
    o('Appear yourself and take the questions', { pc: -4, credibility: 3, approval: 1, fatigue: 1 }, { tags: ['cautious'], out: 'You take every question for three hours. It is dull, thorough and almost entirely free of quotable lines, which is the point.' }),
    o('Move the Chancellor to another job before the hearing', { credibility: 2, loyalty: -3, bb: 3 }, { tags: ['reform', 'blame'], act: 'sackChancellor', out: 'The old Chancellor is moved the night before the hearing. The committee simply summons the new one, who has had less time to rehearse.' }) ],
  { tone: 'comic', chain: true, story: 'hole',
    say: ['I am fully prepared. Mostly.', 'Nobody presses a man with a temperature.', 'If you insist on doing my job, at least do it well.', 'I would strongly advise against that one.'] }),

// --- New standalone scenarios ---
ev('ec-focus-group', E, 'chancellor', 'The focus group has spoken',
  s => `Twelve voters in {region} were asked what they want. They want lower taxes, better services, higher pensions and less borrowing. {chancellor} has requested a second focus group.${toElection(s) <= 15 ? ` The election is ${toElection(s)} months away.` : ''}`,
  [ o('Promise all four and do the sums later', { approval: 3, credibility: -3, annual: [2, 24] }, { tags: ['populist', 'spin'], risk: true, out: 'The focus group adores you. The fiscal watchdog asks for your costings and receives a brochure with a photo of a sunrise.',
      later: [{ fx: { credibility: -2, economy: -1 }, in: [6, 12], p: 0.6, note: 'Someone finally did the sums for all four promises. They did not add up.', news: 'Government promises "do not add up", says watchdog' }] }),
    o('Tell voters the truth: they can have two', { credibility: 3, approval: -2, pc: 1 }, { tags: ['cautious'], out: 'You give a speech about hard choices. Voters admire your honesty the way people admire someone else\'s cold shower.' }),
    o('Hold the second focus group', { cost: 0.2, pc: -1 }, { tags: ['cautious', 'inquiry'], out: 'A second group is booked: a different town, the same questions, the same sandwiches.',
      later: [{ fx: { approval: -1, credibility: -1 }, in: [2, 4], p: 0.5, note: 'The second focus group wanted the same four things, and a bypass', news: 'Leaked: second focus group also wants everything, plus a bypass' }] }) ],
  { tone: 'comic', cd: 30, w: s => ((s.termTurn || 0) > 36 ? 1.4 : 0.8),
    say: ['People like being promised things. Briefly.', 'Honesty is a fine policy, if you can afford the polling.', 'Twelve people is not a sample. Twenty-four is.'] }),
ev('ec-tax-computer', T, 'chancellor', 'The new tax computer goes live',
  'The new tax system, nine years and three billion crowns in the making, went live on Monday. It sent every pensioner a refund of one crown and a dentist in {region} a bill for 40 million.',
  [ o('Switch it off and go back to the old system', { cost: 1, tech: -0.5, credibility: -2, services: 1, approval: 1 }, { tags: ['cautious', 'uturn'], out: 'The old system returns. It runs on code that two retired engineers understand. One of them is on a cruise.' }),
    o('Keep it running and pay for emergency fixes', { cost: 3, tech: 1, services: 1 }, { tags: ['state'], lean: -1, risk: true, out: 'Engineers work through the night. By Thursday the dentist owes only four million.',
      later: [{ fx: { cost: 2, approval: -1 }, in: [3, 6], p: 0.4, note: 'The emergency fixes to the tax computer needed emergency fixes' }] }),
    o('Let pensioners keep their crown as a goodwill gesture', { approval: 1, cost: 0.5, credibility: -1, groups: { pensioners: 1 } }, { tags: ['populist', 'spin'], out: 'Pensioners keep the crown. Several frame it. One returns it with a three-page letter about the pavements.' }),
    o('Blame the contractor and withhold payment', { cost: -1, credibility: -1, tech: -0.5 }, { tags: ['market', 'blame'], lean: 1, risk: true, out: 'Payment is withheld. The contractor\'s lawyers ask for a copy of the contract, with a confidence you find unsettling.',
      later: [{ fx: { cost: 2, credibility: -1 }, in: [6, 12], p: 0.5, note: 'The contractor won in court: the contract only required the system to "go live", not to work', news: 'Tax computer firm wins: contract only said system had to switch on' }] }) ],
  { tone: 'comic', once: true, cond: s => s.turn > 6 }),
ev('ec-growth-plan', E, 'chancellor', 'Another growth plan',
  s => `{chancellor}'s new growth plan is ready. It is the ${ord(Math.min(9, 2 + Math.floor((s.turn || 0) / 12)))} since you took office and differs from the last one mainly in its font. The launch is booked at a factory.`,
  [ o('Launch it at the factory in a hard hat', { approval: 1, credibility: -1 }, { tags: ['spin'], risk: true, out: 'You wear the hard hat well. The plan gets a day of coverage, most of it about the hat, which was on backwards.',
      later: [{ fx: { approval: -2, credibility: -1 }, in: [1, 2], p: 0.35, note: 'The factory where you launched the growth plan is moving to {partner}', news: 'Growth plan factory to move abroad' }] }),
    o('Do the hard bit: overhaul the planning rules', { growth: 0.3, economy: 1, homes: 1, bb: 4, groups: { rural: -3 } }, { tags: ['reform', 'market'], lean: 1, vote: 0.35, out: 'Planning reform passes. Growth forecasts rise, and so does a ring of backbenchers whose constituents can now see cranes.' }),
    o('Put the money into skills and transport instead', { cost: 4, growth: 0.2, transport: 1, education: 1 }, { tags: ['spend'], lean: -1, out: 'Money goes into colleges and railway lines. It will pay off in about six years, which is to say for your successor.' }),
    o('Appoint a growth tsar to write the next one', { cost: 0.3, credibility: -1, pc: 1 }, { tags: ['cautious', 'inquiry'], out: 'A businessman who gave the party 400,000 crowns is appointed growth tsar. His first act is to commission a growth plan from his own firm.' }) ],
  { tone: 'comic', cd: 36, cond: s => s.turn > 10, w: s => (s.econ.growth < 1.2 ? 1.2 : 0.7) }),
ev('ec-bypass', I, 'transport', 'The bypass that stops at a field',
  'The {region} bypass has opened, two years late and 40% over budget. It ends in a field, because the last kilometre belongs to a council that plans to build it in 2041.',
  [ o('Pay for the last kilometre now', { cost: 3, transport: 2, approval: 1 }, { tags: ['spend'], lean: -1, out: 'The last kilometre is funded. The council takes the credit at a ribbon-cutting to which you are not invited.' }),
    o('Rebrand it as a scenic route', { credibility: -1, approval: -1, pc: 1 }, { tags: ['spin'], out: 'Brown tourist signs go up. Visitor numbers to the field rise sharply, from none to some. The farmer starts charging.' }),
    o('Order an inquiry into how this happened', { cost: 0.3, credibility: 1, pc: -1 }, { tags: ['cautious', 'inquiry'], out: s => inquiries(s) >= 4 ? 'Another inquiry. Officials now keep a template, and a retired judge on a retainer.' : 'An inquiry is set up. Engineers, planners and the council are asked to explain, separately and in no particular order.',
      later: [{ fx: { credibility: -1 }, in: [8, 14], p: 0.5, note: 'The bypass inquiry found everyone had followed procedure, which was the problem' }] }),
    o('Make the council pay by cutting its grant', { cost: -1, transport: -1, approval: -1, groups: { rural: -2 } }, { tags: ['cut', 'blame'], lean: 1, out: 'The council\'s grant is cut. It responds by cutting the bus that served the bypass. Nobody had known there was a bus.' }) ],
  { tone: 'comic', once: true }),
];
