const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const crypto = require('node:crypto');

const catalog = fs.readFileSync('docs/council-meeting-sources.js');
const page = fs.readFileSync('docs/council-intelligence.html', 'utf8');
// The builder writes LF; Windows Git checkouts can materialize CRLF locally.
const version = crypto.createHash('sha256').update(catalog.toString().replace(/\r\n/g, '\n')).digest('hex').slice(0, 12);
assert.ok(page.includes(`council-meeting-sources.js?v=${version}`), 'Page must request the current catalog version');

const elements = Object.fromEntries(['#meeting-source-list', '#meeting-source-count', '#minutes-compilations'].map(id => [id, {}]));
elements['#meeting-year-picker'] = {add() {}, addEventListener() {}};
const linkedCard = { open: false, scrolled: false, scrollIntoView() { this.scrolled = true; } };
elements['#meeting-source-list'].contains = node => node === linkedCard;
const context = vm.createContext({
  window: { addEventListener() {} },
  document: {
    querySelector: id => elements[id],
    getElementById: id => id === 'meeting-2025-08-26' ? linkedCard : null,
  },
  location: { hash: '#meeting-2025-08-26' },
  requestAnimationFrame: callback => callback(),
  Intl, Option: function(text, value) { this.text = text; this.value = value; },
});
vm.runInContext(catalog.toString(), context);
for (const script of page.matchAll(/<script>([\s\S]*?)<\/script>/g)) vm.runInContext(script[1], context);
const rows = elements['#meeting-source-list'].innerHTML.match(/<details\b[\s\S]*?<\/details>/g);
for (const date of ['2022-01-04', '2022-01-18', '2022-02-01', '2022-02-15', '2022-03-01', '2022-03-15', '2022-04-05', '2025-06-03', '2025-06-17', '2025-07-15', '2025-08-19']) {
  const row = rows.find(row => row.includes(`briefings/${date}-sources.html`));
  assert.ok(row, `${date} interactive agenda must appear`);
  assert.ok(row.includes('documents/viewer.html?url='), `${date} PDFs must use the viewer`);
  if (date !== '2022-01-04') assert.ok(row.includes('Full YouTube video'), `${date} video must remain available`);
}
assert.ok(linkedCard.open && linkedCard.scrolled, 'The linked meeting opens and scrolls into view');
for (const date of ['2021-06-01', '2024-11-05', '2025-05-06', '2025-08-26', '2026-05-21']) {
  const row = rows.find(row => row.includes(`id="meeting-${date}"`));
  assert.ok(row?.includes(`briefings/${date}-sources.html`), `${date} archive card links to its agenda`);
}
const november = rows.find(row => row.includes('briefings/2026-11-17-sources.html'));
assert.ok(november, 'November 17 interactive agenda appears in meeting sources');
assert.ok(november.includes('2026-11-17-city-council-agenda-package.pdf'), 'November 17 full packet is available');
console.log('Meeting page renders historical agendas and November 17 with viewer links and a current catalog version.');
