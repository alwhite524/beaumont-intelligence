const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

test('the five supplied recordings are catalogued with the proper transcript scope', () => {
  const context = { window: {} };
  vm.runInNewContext(fs.readFileSync('docs/council-meeting-sources.js', 'utf8'), context);
  const dates = ['2021-01-19', '2023-05-30', '2024-10-15', '2024-11-19', '2024-12-17'];
  for (const date of dates) {
    const record = context.window.BI_COUNCIL_MEETING_SOURCES.find(item => item.date === date);
    assert.equal(record?.transcript, `transcripts/reader.html?date=${date}`);
    assert.ok(record.video);
  }
  assert.equal(context.window.BI_COUNCIL_MEETING_SOURCES.find(item => item.date === dates[0]).transcriptIncomplete, true);
  const reader = fs.readFileSync('docs/transcripts/reader.js', 'utf8');
  assert.match(reader, /2021-01-19-city-council-partial-transcript\.txt/);
  assert.match(reader, /2023-05-30-city-council-workshop-transcript\.txt/);
});

test('2024 evidence pages retain every mapped finding and flag unverified playback', () => {
  const review = JSON.parse(fs.readFileSync('data/council/2024-autumn-center-review.json', 'utf8'));
  const dates = new Set(['2024-10-15', '2024-11-19', '2024-12-17']);
  for (const finding of review.findings.filter(item => dates.has(item.date))) {
    for (const page of finding.pages.filter(name => name.endsWith('-evidence.html'))) {
      const contents = fs.readFileSync(`docs/${page}`, 'utf8');
      const escape = value => value.replace(/&/g, '&amp;').replace(/'/g, '&#x27;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      assert.ok(contents.includes(escape(finding.title)), `${page}: ${finding.title}`);
      assert.ok(contents.includes(`transcripts/reader.html?date=${finding.date}`));
      assert.ok(contents.includes('playback has not been independently checked'));
    }
  }
});
