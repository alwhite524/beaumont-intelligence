const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const context = {window: {}};
vm.runInNewContext(fs.readFileSync('docs/council-meeting-sources.js', 'utf8'), context);
const meetings = context.window.BI_COUNCIL_MEETING_SOURCES;
const find = date => meetings.find(meeting => meeting.date === date);
const january = find('2025-01-29');
const march = find('2025-03-13');
assert.equal(january.video, 'https://www.youtube.com/watch?v=bVxYWSK5lcA');
assert.ok(january.agenda && !january.packet && january.transcript);
assert.ok(march.packet && march.transcript);
assert.equal(march.video, 'https://www.youtube.com/watch?v=84XYOY2iR08');
for (const date of ['2025-01-29', '2025-03-13']) {
  const meeting = find(date);
  assert.ok(meeting.briefing && meeting.interactiveAgenda);
  assert.ok(meeting.documents.some(doc => /workshop.*minutes/i.test(doc.title)));
  const briefing = fs.readFileSync(`docs/briefings/${date}.html`, 'utf8');
  const agenda = fs.readFileSync(`docs/briefings/${date}-sources.html`, 'utf8');
  assert.match(briefing, new RegExp(`returnUrl=..%2Fbriefings%2F${date}\\.html%23`));
  assert.match(agenda, /class="agenda-number"/);
  assert.match(agenda, /class="agenda-title"/);
  assert.doesNotMatch(briefing + agenda, /archive upload is pending/i);
}
vm.runInNewContext(fs.readFileSync('docs/briefings/2025-03-13-sources.js', 'utf8'), context);
const rows = context.window.BI_WORKSHOP_2025_03_13;
assert.deepEqual(Array.from(rows, doc => [doc.packet_page_start, doc.packet_page_end]), [[3,5],[6,367],[368,368],[369,371]]);
const times = JSON.parse(fs.readFileSync('docs/briefings/agenda-video-times.json', 'utf8'));
assert.equal(times['2025-01-29'].items.C1, 820);
assert.equal(times['2025-03-13'].items.D1, 4260);
assert.match(fs.readFileSync('docs/briefings/2025-03-13.html', 'utf8'), /84XYOY2iR08&amp;t=4260s/);
assert.match(fs.readFileSync('docs/transcripts/2025-03-13-city-council-transcript.txt', 'utf8'), /^\(1:11:00\).*zoning code update/im);
assert.match(fs.readFileSync('docs/transcripts/2025-01-29-city-council-transcript.txt', 'utf8'), /^\(13:40\)/m);
console.log('Workshop source coverage, packet boundaries and video navigation passed.');
