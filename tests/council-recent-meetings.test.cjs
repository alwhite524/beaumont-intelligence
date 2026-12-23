const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const read = path => fs.readFileSync(path, 'utf8');
const page = read('docs/council-intelligence.html');
const catalog = read('docs/council-meeting-sources.js');
const elements = Object.fromEntries(['#meeting-source-list', '#meeting-source-count', '#meeting-year-picker'].map(id => [id, {}]));
elements['#meeting-year-picker'].options = [];
elements['#meeting-year-picker'].add = option => elements['#meeting-year-picker'].options.push(option);
elements['#meeting-year-picker'].addEventListener = (event, callback) => { elements['#meeting-year-picker'][event] = callback; };
let openedId;
let hashChange;
const yearTarget = {open:false, scrollIntoView(){this.scrolled=true;}};
const linked = {open: false, scrollIntoView() {this.scrolled = true;}};
elements['#meeting-source-list'].contains = node => node === linked || node === yearTarget;
const context = vm.createContext({
  window: {addEventListener(event, callback) {if (event === 'hashchange') hashChange = callback;}},
  document: {
    querySelector: id => elements[id],
    getElementById: id => {openedId = id; return id === 'meeting-2026-12-01' ? linked : id === 'meeting-2024-12-17' ? yearTarget : null;}
  },
  location: {hash: '#december-1-meeting'},
  requestAnimationFrame: cb => cb(),
  Intl, Option: function(text, value) { this.text = text; this.value = value; }
});
vm.runInContext(catalog, context);
const records = context.window.BI_COUNCIL_MEETING_SOURCES;
for (const script of page.matchAll(/<script>([\s\S]*?)<\/script>/g)) vm.runInContext(script[1], context);
const rendered = elements['#meeting-source-list'].innerHTML;
const cards = [...rendered.matchAll(/<details class="briefing-card council-meeting-card" id="meeting-([^"]+)">([\s\S]*?)<\/details>/g)];
const dates = cards.map(card => card[1]);
assert.equal(dates.length, new Set(records.filter(record => record.date !== '2008-01-15').map(record => record.date)).size, 'All displayed catalog dates appear exactly once');
assert.deepEqual(dates, [...dates].sort().reverse(), 'Newest first');
assert.ok(dates.includes('2026-01-06') && dates.includes('2026-01-13') && dates.includes('2026-01-20'));
assert.ok(dates.some(date => date.startsWith('2015-')), 'Historical records remain available');
assert.ok(dates.includes('2026-12-15') && dates.includes('2026-12-01'));
for (const [date, html] of cards.map(card => [card[1], card[2]])) {
  const record = records.find(row => row.date === date);
  const expected = [...(record.minutes ? [record.minutes] : []), ...(record.documents || []).filter(doc => /\bminutes\b/i.test(doc.title + ' ' + doc.url)).map(doc => doc.url)];
  const buttons = [...html.matchAll(/href="([^"]+)">(Meeting minutes|Special meeting minutes|Workshop minutes) →<\/a>/g)];
  assert.equal(buttons.length, new Set(expected).size, `${date} minutes buttons`);
  for (const [, href] of buttons) {
    const url = new URL(href, 'https://example.com/');
    const source = url.searchParams.get('url');
    assert.ok(expected.some(value => source === value || source === `../${value}`), `${date} minutes source`);
    assert.equal(url.searchParams.get('returnUrl'), `../council-intelligence.html#meeting-${date}`);
  }
  if (!expected.length) assert.match(html, /Minutes not collected/, date);
}
assert.equal(openedId, 'meeting-2026-12-01', 'Legacy meeting anchor resolves to canonical record');
assert.ok(linked.open && linked.scrolled);
const years = [...new Set(dates.map(date => date.slice(0,4)))];
assert.deepEqual(Array.from(elements['#meeting-year-picker'].options, option => option.value), years, 'One picker option per available year, newest first');
for (const year of years) {
  const latest = dates.find(date => date.startsWith(year + '-'));
  assert.match(rendered, new RegExp('id="meeting-' + latest + '"><summary id="year-' + year + '">'), 'Year anchor is on newest available meeting: ' + year);
}
context.location.hash = '#year-2024';
hashChange();
assert.equal(openedId, 'meeting-2024-12-17');
assert.ok(yearTarget.scrolled && !yearTarget.open, 'Year jump scrolls without expanding target or filtering cards');
assert.ok(linked.open, 'Year jump preserves other meeting card states');
assert.equal(elements['#meeting-source-list'].innerHTML, rendered, 'Year jump does not re-render or filter meeting list');
assert.doesNotMatch(rendered, /<details[^>]*\bopen\b/);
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
