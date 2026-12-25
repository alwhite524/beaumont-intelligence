const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const date = '2025-05-06';
const context = { window: {} };
vm.runInNewContext(fs.readFileSync(`docs/briefings/${date}-sources.js`, 'utf8'), context);
const docs = context.window.BI_ARCHIVED_MEETING_SOURCES;
const html = fs.readFileSync(`docs/briefings/${date}.html`, 'utf8');
const timestamps = JSON.parse(fs.readFileSync('docs/briefings/agenda-video-times.json', 'utf8'))[date];
for (const item of new Set(docs.map(doc => doc.item))) {
  const id = `item-${item.toLowerCase().replace(/\./g, '-')}`;
  const card = html.match(new RegExp(`<article class="card briefing-item" id="${id}">([\\s\\S]*?)</article>`));
  assert.ok(card, `${item} briefing item`);
  const href = card[1].match(/href="(\.\.\/documents\/viewer\.html\?[^"]+)"/);
  assert.ok(href, `${item} document viewer link`);
  const url = new URL(href[1].replaceAll('&amp;', '&'), 'https://example.com/briefings/');
  assert.equal(url.searchParams.get('returnUrl'), `../briefings/${date}.html#${id}`);
  assert.ok(docs.some(doc => doc.item === item && doc.archiveUrl === url.searchParams.get('url')));
  const seconds = timestamps.items[item.replace(/\./g, '')];
  if (Number.isInteger(seconds)) assert.ok(card[1].includes(`&amp;t=${seconds}s`), `${item} video timestamp`);
}
console.log('May 6 briefing item documents, return links and supported timestamps passed.');
