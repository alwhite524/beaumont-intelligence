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
    ['2021-11-16', '6hFMA_aoxPY'],
    ['2021-12-07', 'm7D4YMJtTKg'],
    ['2021-12-21', 'jggfcoCFQCY'],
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


test('November 2 recording coverage is corroborated independently of transcript completeness', () => {
  const context = { window: {} };
  vm.runInNewContext(fs.readFileSync('docs/council-meeting-sources.js', 'utf8'), context);
  const card = context.window.BI_COUNCIL_MEETING_SOURCES.find(row => row.date === '2021-11-02');
  const source = JSON.parse(fs.readFileSync('data/council/video-links.json', 'utf8')).videos.find(row => row.date === '2021-11-02');
  assert.equal(card.video, 'https://www.youtube.com/watch?v=fQiIufaEEaY');
  assert.notEqual(card.videoScope, 'coverage-unverified');
  assert.equal(source.verificationStatus, 'verified-recording-and-official-minutes-public-session-coverage');
  assert.match(source.transcriptStatus, /uncorrected/);
});

test('October 19 recording coverage is checked and transcript remains qualified', () => {
  const context = { window: {} };
  vm.runInNewContext(fs.readFileSync('docs/council-meeting-sources.js', 'utf8'), context);
  const card = context.window.BI_COUNCIL_MEETING_SOURCES.find(row => row.date === '2021-10-19');
  assert.equal(card.video, 'https://www.youtube.com/watch?v=vx_ux_vbRXY');
  assert.notEqual(card.videoScope, 'coverage-unverified');
  assert.equal(card.transcriptIncomplete, true);
});
