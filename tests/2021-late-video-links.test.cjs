const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('identified late-2021 recordings stay on their meeting cards with coverage qualified', () => {
  const context = { window: {} };
  vm.runInNewContext(fs.readFileSync('docs/council-meeting-sources.js', 'utf8'), context);
  const registry = JSON.parse(fs.readFileSync('data/council/video-links.json', 'utf8')).videos;
  for (const [date, id] of [
    ['2021-09-07', 'b9qvsUo_PAs'],
    ['2021-09-21', 'hWXJxZzdk0k'],
    ['2021-10-05', 'WeymU2NcxJo'],
  ]) {
    const card = context.window.BI_COUNCIL_MEETING_SOURCES.find(row => row.date === date);
    const source = registry.find(row => row.date === date);
    assert.equal(card.video, `https://www.youtube.com/watch?v=${id}`);
    assert.equal(card.videoScope, 'coverage-unverified');
    assert.equal(source.url, card.video);
    assert.equal(source.scope, card.videoScope);
    assert.ok(card.minutes);
  }
});
