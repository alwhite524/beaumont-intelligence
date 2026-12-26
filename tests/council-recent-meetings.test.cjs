const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const read = path => fs.readFileSync(path, 'utf8');
const page = read('docs/council-intelligence.html');
const catalog = read('docs/council-meeting-sources.js');
const elements = Object.fromEntries(['#meeting-source-list', '#meeting-source-count'].map(id => [id, {}]));
let openedId;
let hashChange;
const yearTarget = {open:false, scrollIntoView(){this.scrolled=true;}};
const linkedYear = {open: false};
const linked = {open: false, scrollIntoView() {this.scrolled = true;}};
elements['#meeting-source-list'].contains = node => node === linked || node === yearTarget;
const context = vm.createContext({
  window: {addEventListener(event, callback) {if (event === 'hashchange') hashChange = callback;}},
  document: {
    querySelector: id => elements[id],
    getElementById: id => {openedId = id; return id === 'meeting-2026-12-01' ? linked : id === 'year-2024' ? yearTarget : id === 'year-2026' ? linkedYear : null;}
  },
  location: {hash: '#december-1-meeting'},
  requestAnimationFrame: cb => cb(),
  Intl, Option: function(text, value) { this.text = text; this.value = value; }
});
vm.runInContext(catalog, context);
const catalogRecords = context.window.BI_COUNCIL_MEETING_SOURCES;
const records = catalogRecords.flatMap(record => record.workshopCard ? [record.workshopCard, {...record, workshopVideo:null, documents:(record.documents || []).filter(doc => !/workshop/i.test(doc.title))}] : [record]);
for (const script of page.matchAll(/<script>([\s\S]*?)<\/script>/g)) vm.runInContext(script[1], context);
const rendered = elements['#meeting-source-list'].innerHTML;
const cards = [...rendered.matchAll(/<details class="briefing-card council-meeting-card" id="meeting-([^"]+)">([\s\S]*?)<\/details>/g)];
const dates = cards.map(card => card[1].slice(0,10));
assert.equal(dates.length, records.filter(record => record.date !== '2008-01-15' && !record.date.startsWith('1981-')).length, 'All displayed catalog dates appear exactly once');
assert.ok(!dates.some(date => date.startsWith('1981-')), '1981 meetings are not shown');
for (const year of new Set(dates.map(date => date.slice(0, 4)))) {
  const withinYear = dates.filter(date => date.startsWith(year));
  assert.deepEqual(withinYear, [...withinYear].sort(), `${year} meetings are oldest first`);
}
assert.ok(dates.includes('2026-01-06') && dates.includes('2026-01-13') && dates.includes('2026-01-20'));
assert.ok(dates.some(date => date.startsWith('2015-')), 'Historical records remain available');
assert.ok(dates.includes('2026-12-15') && dates.includes('2026-12-01'));
const regularMay16 = cards.find(card => card[1] === '2023-05-16')?.[2];
const workshopMay16 = cards.find(card => card[1] === '2023-05-16-workshop')?.[2];
assert.ok(regularMay16 && workshopMay16, 'May 16 regular and workshop cards exist');
assert.match(regularMay16, /2YM2XXdQ_No/);
assert.doesNotMatch(regularMay16, /xwq_qDrj258|Workshop minutes/);
assert.match(workshopMay16, /xwq_qDrj258/);
assert.match(workshopMay16, /Workshop minutes/);
assert.doesNotMatch(workshopMay16, /2YM2XXdQ_No|council-minutes.pdf/);
for (const [cardId, html] of cards.map(card => [card[1], card[2]])) {
  const record = records.find(row => (row.cardId || row.date) === cardId);
  const date = record.date;
  const expected = [...(record.minutes ? [record.minutes] : []), ...(record.documents || []).filter(doc => /\bminutes\b/i.test(doc.title + ' ' + doc.url)).map(doc => doc.url)];
  const buttons = [...html.matchAll(/href="([^"]+)">(Meeting minutes|Special meeting minutes|Workshop minutes) →<\/a>/g)];
  assert.equal(buttons.length, new Set(expected).size, `${date} minutes buttons`);
  for (const [, href] of buttons) {
    const url = new URL(href, 'https://example.com/');
    const source = url.searchParams.get('url');
    assert.ok(expected.some(value => source === value || source === `../${value}`), `${date} minutes source`);
    assert.equal(url.searchParams.get('returnUrl'), `../council-intelligence.html#meeting-${cardId}`);
  }
  const verifiedUnavailable = date.startsWith('2026-') && date !== '2026-12-15';
  const videoAndAgendaUnavailable = verifiedUnavailable || date.startsWith('2025-');
  if (!expected.length) assert.ok(html.includes(`Minutes ${verifiedUnavailable ? 'not available' : 'not collected'}`), date);
  if (!record.video) assert.ok(html.includes(`Video ${videoAndAgendaUnavailable ? 'not available' : 'not collected'}`), date);
  if (!record.packet && !record.agenda) assert.ok(html.includes(`Agenda packet ${videoAndAgendaUnavailable ? 'not available' : 'not collected'}`), date);
}
assert.equal(openedId, 'year-2026', 'Legacy meeting opens its containing year');
assert.ok(linkedYear.open);
assert.ok(linked.open && linked.scrolled);
const years = [...new Set(dates.map(date => date.slice(0,4)))];
assert.deepEqual(years, [...years].sort().reverse(), 'Year cards are newest first');
for (const year of years) {
  assert.ok(rendered.includes(`<details class="meeting-year" name="meeting-years" id="year-${year}"${year === years[0] ? ' open' : ''}>`), `Exclusive year card for ${year}`);
}
assert.doesNotMatch(page, /meeting-year-picker|Jump to year/);
context.location.hash = '#year-2024';
hashChange();
assert.equal(openedId, 'year-2024');
assert.ok(yearTarget.scrolled && yearTarget.open, 'Year anchor opens its year card');
assert.equal((rendered.match(/<details[^>]*\bopen\b/g) || []).length, 1, 'Only the latest year is open by default');
assert.doesNotMatch(page, /Last 12 months|Latest Meeting Record|Editorial standards|council-briefings-2026\.html|council-meeting-sources\.html/);
assert.match(page, /href="council-minutes\.html"/);
for (const path of ['docs/council-meeting-sources.html','docs/council-briefings-2026.html']) {
  const redirect = read(path);
  let destination;
  const script = redirect.match(/<script>([\s\S]*?)<\/script>/)[1];
  vm.runInNewContext(script, {location: {search: '?source=archive', hash: '#meeting-2025-08-26',replace: url => destination = url}});
  assert.equal(destination, 'council-intelligence.html?source=archive#meeting-2025-08-26');
  assert.doesNotMatch(redirect, /id="meeting-source-list"/);
}
assert.doesNotMatch(read('docs/index.html'), /Latest completed meeting ·|council-briefings-2026\.html|council-intelligence\.html#upcoming-meeting/);
console.log('Unified Council Intelligence renders ' + dates.length + ' meetings and preserves legacy URLs and meeting links.');
