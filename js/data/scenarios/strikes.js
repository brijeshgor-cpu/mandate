// Industrial action: one template, many sectors. Each sector is a separate scenario
// with its own minister, service and affected voters; repeat strikes become likelier
// if a dispute is settled badly (later consequences).
// Tone: the satire is aimed at the negotiations and the politicians, never at the workers. Disputes
// where patients or public safety are at stake ('serious') are written straight.
import { ev, o, tagCount } from './_h.js';

// [id, who, title, advising minister, service, affected group, background, what happened in the talks, tone]
const SECTORS = [
  ['rail', 'Rail workers', 'The trains stop', 'transport', 'transport', 'urban', 'The transport minister is asking for extra money to settle.',
    'Talks collapsed at 2am when the employers presented a 46-slide deck on "modernisation" and the projector failed on slide 3.', 'dilemma'],
  ['nurses', 'Nurses', 'Nurses walk out over pay', 'health', 'health', 'pensioners', 'Hospitals will run emergency cover only.',
    'Nurses say staff shortages are putting patients at risk; hospitals will keep emergency and intensive care running.', 'serious'],
  ['teachers', 'Teachers', 'Schools close as teachers strike', 'education', 'education', 'families', 'Parents face weeks of childcare chaos as schools close.',
    'The government\'s offer came with a 14-page "wellbeing toolkit", which the union says is itself a workload problem.', 'dilemma'],
  ['doctors', 'Junior doctors', 'Junior doctors strike for five days', 'health', 'health', 'pensioners', 'Thousands of operations will be cancelled.',
    'Senior doctors will cover emergency care, but thousands of patients will have operations postponed.', 'serious'],
  ['bins', 'Refuse collectors', 'The bins go uncollected', 'environment', 'environment', 'urban', 'Rats have been spotted in city centres.',
    'Councils say it is a national matter, ministers say it is a council matter, and the bins, which take no view, keep filling.', 'comic'],
  ['border', 'Border staff', 'Strike at the border', 'home', 'safety', 'business', 'Queues of up to eight hours are expected at airports.',
    'The contingency plan is to staff passport desks with volunteer civil servants, two of whom have asked what a passport looks like.', 'comic'],
  ['civil', 'Civil servants', 'Civil servants walk out', 'chancellor', 'safety', 'lowincome', 'Passport renewals and benefit payments may be delayed.',
    'Ministers condemned the strike in a statement that, the union points out, was typed by one of the strikers.', 'comic'],
  ['lecturers', 'University lecturers', 'Lecturers strike over pensions', 'education', 'education', 'young', 'Students are demanding refunds.',
    'The universities say the pension scheme is in deficit. The union says it is in surplus. Both are quoting the same actuary.', 'dilemma'],
  ['firefighters', 'Firefighters', 'Firefighters vote to strike', 'home', 'safety', 'pensioners', 'The army may be needed to provide fire cover.',
    'Fire chiefs warn that army crews with older engines cannot match normal response times.', 'serious'],
  ['dockers', 'Dock workers', 'The docks fall silent', 'transport', 'transport', 'business', 'Supermarkets warn of empty shelves within a fortnight.',
    'The port owners say they cannot afford 8%. Their annual report, published the same morning, celebrates "a record year".', 'comic'],
];

// Outcome lines: the negotiations and the politics, in a voice that fits the dispute.
const OUT = {
  pay: (who, tone) => tone === 'serious'
    ? `The strike is called off and ${who.toLowerCase()} return to work. Within days, other unions ask the Treasury for the same.`
    : `The strike is off. Within the hour three other unions have asked the Treasury for "a quick chat".`,
  phased: (who, tone) => tone === 'serious'
    ? `The offer goes to a ballot. The union calls it "a basis for talks", which could mean anything.`
    : `The union calls the offer "a basis for talks". Both sides then spend a week explaining to reporters what that means.`,
  reject: (who, tone) => s => tone === 'serious'
    ? `You refuse to move on pay. The union says the strike goes ahead, and the public will judge who let it happen.`
    : tagCount(s, 'hardline') >= 3
      ? 'You call the strike "unacceptable". You have used that word so often this year that the union has printed it on mugs.'
      : 'You call the strike "unacceptable". The union calls your statement "the best recruitment leaflet we have had in years".',
  review: (who, tone) => tone === 'serious'
    ? 'The pay review body will report within months. The union agrees to talks in the meantime but keeps its strike dates.'
    : 'The pay review body will report in three to five months. Until then everyone agrees to disagree, more slowly.',
};

export default SECTORS.map(([id, who, title, min, svc, group, bg, detail, tone]) => ev('strike-' + id, 'Industrial action', min, title,
  `${who} have voted to strike after pay talks broke down: the union wants 8%, the Treasury has offered 3%. ${detail}`,
  [ o('Agree to the 8% pay increase', { annual: [1.4, 36], [svc]: 2, approval: 1, strikes: -1, inflation: 0.1, groups: { public: 4, [group]: 2 } }, { tags: ['union', 'spend'], lean: -1, out: OUT.pay(who, tone), later: [{ ev: 'strike-parity', in: [3, 6], p: 0.45 }] }),
    o('Offer a phased deal: 5% now, more next year', { annual: [0.8, 36], [svc]: -1, strikes: 0.5 }, { tags: ['cautious'], risk: true, out: OUT.phased(who, tone), later: [{ fx: { [svc]: 1, strikes: -1 }, in: [1, 2], p: 0.65, note: `${who} accept a phased deal`, news: `${who} accept phased pay deal`, averted: `${who} reject the phased offer and strike again` }] }),
    o('Refuse and call the strike "unacceptable"', { [svc]: -3, approval: -2, strikes: 2, credibility: 1, groups: { public: -4, [group]: -3 } }, { tags: ['hardline', 'cut'], lean: 2, out: OUT.reject(who, tone), later: [{ ev: 'general-strike', in: [2, 4], p: s => (s.strikes || 0) > 3 ? 0.35 : 0.1 }] }),
    o('Hand it to the independent pay review body', { [svc]: -1, strikes: 0.5, credibility: 1 }, { tags: ['reform', 'cautious', 'inquiry'], out: OUT.review(who, tone), later: [{ fx: { annual: [1, 36], strikes: -1.5, [svc]: 1 }, in: [3, 5], note: `The pay review body reports on ${who.toLowerCase()}` }] }) ],
  { bg, tone, cd: 30, max: 3, w: s => 0.4 + (s.econ.inflation > 4 ? 0.4 : 0) + (s.flags.strikeWave ? 0.8 : 0) + (s.strikes || 0) * 0.1 }))
.concat([
  ev('strike-parity', 'Industrial action', 'chancellor', 'Everyone wants the same deal',
    'Within a week of one generous settlement, eleven public sector unions have written to the Treasury asking for the same. One letter is a photocopy of the deal with a different name written on top.',
    [ o('Extend the deal across the public sector', { annual: [6, 36], approval: 2, services: 1, inflation: 0.3, credibility: -2, groups: { public: 6 } }, { tags: ['union', 'spend'], lean: -1,
        out: 'Every union gets the deal. Public services steady, and the Treasury files the bill under "next year\'s problem".' }),
      o('Say that deal was a one-off', { strikes: 1.5, groups: { public: -4 } }, { tags: ['cautious'],
        out: 'You say the deal was a one-off. Eleven unions ask what was special about the first one, and nobody in government can explain.' }),
      o('Link future rises to productivity reforms', { strikes: 0.5, credibility: 1 }, { tags: ['reform'],
        out: 'You offer rises in return for productivity reforms. The unions agree to discuss what "productivity" means, which could take years.' }) ],
    { chain: true, max: 3, tone: 'dilemma' }),
]);
