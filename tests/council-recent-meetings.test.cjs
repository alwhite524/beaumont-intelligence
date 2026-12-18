const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const crypto = require('node:crypto');

const page = fs.readFileSync('docs/council-intelligence.html', 'utf8');
const catalog = fs.readFileSync('docs/council-meeting-sources.js', 'utf8');
const version = crypto.createHash('sha256').update(catalog.replace(/\r\n/g, '\n')).digest('hex').slice(0, 12);
assert.ok(page.includes('council-meeting-sources.js?v=' + version));
const script = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(match => match[1].includes('BI_COUNCIL_MEETING_SOURCES'))[1];

function render(now) {
  const children = [];
  const make = tag => ({
    tag, dataset: {}, children: [], open: false,
    append(...nodes) { this.children.push(...nodes); },
    setAttribute() {},
    remove() { if (children.includes(this)) children.splice(children.indexOf(this), 1); }
  });
  const archiveLink = make('div');
  for (const match of page.matchAll(/<details data-meeting-date="([^"]+)"[^>]*>[\s\S]*?<\/details>/g)) {
    const card = make('details');
    card.dataset.meetingDate = match[1];
    card.original = match[0];
    children.push(card);
  }
  children.push(archiveLink);
  const section = {
    querySelector: () => archiveLink,
    querySelectorAll: () => children.filter(child => child.tag === 'details'),
    insertBefore(card, before) {
      assert.equal(before, archiveLink);
      card.remove();
      children.splice(children.indexOf(before), 0, card);
    }
  };
  class FixedDate extends Date { constructor(...args) { super(...(args.length ? args : [now])); } }
  const context = vm.createContext({
    Date: FixedDate, Intl, window: {},
    document: { querySelector: () => section, createElement: make }
  });
  vm.runInContext(catalog, context);
  context.window.BI_COUNCIL_MEETING_SOURCES.push({date: '2027-01-19', agenda: 'upcoming.pdf'});
  vm.runInContext(script, context);
  return children.filter(child => child.tag === 'details');
}
const cards = render('2026-12-17T12:00:00');
const dates = cards.map(card => card.dataset.meetingDate);
assert.equal(new Set(dates).size, dates.length, 'No duplicate meeting cards');
assert.deepEqual(dates, [...dates].sort().reverse(), 'Newest first');
for (const date of ['2026-01-06', '2026-01-13', '2026-01-20', '2026-02-03', '2026-02-23', '2026-04-28', '2026-05-21', '2026-08-26']) {
  assert.ok(dates.includes(date), date + ' is listed');
}
assert.ok(!dates.includes('2025-12-16') && !dates.includes('2027-01-19'));
assert.ok(cards.every(card => !card.open));
assert.ok(cards.find(card => card.dataset.meetingDate === '2026-12-15').original.includes('Golden Triangle'));
const summaryLink = date => cards.find(card => card.dataset.meetingDate === date).children[0].children[1];
assert.equal(summaryLink('2026-01-20').href, 'briefings/2026-01-20-sources.html');
assert.match(summaryLink('2026-01-06').href, /^documents\/viewer\.html\?url=/);
assert.equal(summaryLink('2026-01-06').textContent, 'Agenda PDF');
assert.ok(render('2026-12-16T12:00:00').some(card => card.dataset.meetingDate === '2025-12-16'), 'Cutoff date is inclusive');
assert.ok(!render('2027-01-07T12:00:00').some(card => card.dataset.meetingDate === '2026-01-06'), 'Rolling date window advances');
console.log('Recent meetings include all archived dates, preserve curated cards, and use the inclusive rolling 12-month cutoff.');
