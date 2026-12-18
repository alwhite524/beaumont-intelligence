const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const read = path => fs.readFileSync(path, 'utf8');
const page = read('docs/council-intelligence.html');
const catalog = read('docs/council-meeting-sources.js');
const elements = Object.fromEntries(['#meeting-source-list', '#meeting-source-count', '#minutes-compilations'].map(id => [id, {}]));
let openedId;
const linked = {open: false, scrollIntoView() {this.scrolled = true;}};
elements['#meeting-source-list'].contains = node => node === linked;
const context = vm.createContext({
  window: {addEventListener() {}},
  document: {
    querySelector: id => elements[id],
    getElementById: id => {openedId = id; return id === 'meeting-2026-12-01' ? linked : null;}
  },
  location: {hash: '#december-1-meeting'},
  requestAnimationFrame: cb => cb(),
  Intl
});
vm.runInContext(catalog, context);
const records = context.window.BI_COUNCIL_MEETING_SOURCES;
for (const script of page.matchAll(/<script>([\s\S]*?)<\/script>/g)) vm.runInContext(script[1], context);
const rendered = elements['#meeting-source-list'].innerHTML;
const cards = [...rendered.matchAll(/<details class="briefing-card council-meeting-card" id="meeting-([^"]+)">([\s\S]*?)<\/details>/g)];
const dates = cards.map(card => card[1]);
assert.equal(dates.length, new Set(records.map(record => record.date)).size, 'All catalog dates appear exactly once');
assert.deepEqual(dates, [...dates].sort().reverse(), 'Newest first');
assert.ok(dates.includes('2026-01-06') && dates.includes('2026-01-13') && dates.includes('2026-01-20'));
assert.ok(dates.some(date => date.startsWith('2015-')), 'Historical records remain available');
assert.ok(dates.includes('2026-12-15') && dates.includes('2026-12-01'));
assert.equal(openedId, 'meeting-2026-12-01', 'Legacy meeting anchor resolves to canonical record');
assert.ok(linked.open && linked.scrolled);
assert.doesNotMatch(rendered, /<details[^>]*\bopen\b/);
assert.doesNotMatch(page, /Last 12 months|Latest Meeting Record|Editorial standards|council-briefings-2026\.html|council-meeting-sources\.html/);
assert.ok(elements['#minutes-compilations'].innerHTML.includes('minutes compilation'));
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
