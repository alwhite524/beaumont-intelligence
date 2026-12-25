const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const date = '2025-01-21';
const context = { window: {} };
vm.runInNewContext(fs.readFileSync('docs/council-meeting-sources.js', 'utf8'), context);
vm.runInNewContext(fs.readFileSync(`docs/briefings/${date}-sources.js`, 'utf8'), context);
const meeting = context.window.BI_COUNCIL_MEETING_SOURCES.find(record => record.date === date);
const documents = context.window.BI_JANUARY_21_2025_SOURCES;
const review = JSON.parse(fs.readFileSync(`data/council/${date}-packet-review.json`, 'utf8'));
const briefing = fs.readFileSync(`docs/briefings/${date}.html`, 'utf8');
const agenda = fs.readFileSync(`docs/briefings/${date}-sources.html`, 'utf8');
const timestamps = JSON.parse(fs.readFileSync('docs/briefings/agenda-video-times.json', 'utf8'))[date];
assert.equal(meeting.video, review.video);
assert.equal(meeting.packet, review.packet.archiveUrl);
assert.ok(meeting.minutes && meeting.briefing && meeting.interactiveAgenda && meeting.transcript);
assert.equal(new Set(documents.map(doc => doc.item)).size, 22);
for (const doc of documents) {
  assert.equal(doc.archiveUrl, `${meeting.packet}#page=${doc.packet_page_start}`);
  assert.ok(doc.packet_page_start >= 1 && doc.packet_page_start <= review.packet.pages);
  assert.ok(!('packet_page_end' in doc), 'Unverified attachment endings are not asserted');
}
for (const [item, page] of Object.entries(review.packetItemStartPages)) {
  assert.ok(documents.some(doc => doc.item === item && doc.packet_page_start === page), item);
  const id = item.toLowerCase().replace('.', '-');
  assert.ok(briefing.includes(`id="${id}"`), item);
  assert.ok(briefing.includes(`returnUrl=..%2Fbriefings%2F${date}.html%23${id}`), item);
}
for (const {item, page} of review.additionalDocumentStartPages) {
  assert.ok(documents.some(doc => doc.item === item && doc.packet_page_start === page), `${item} page ${page}`);
}
assert.match(agenda, /Individual attachment boundaries have not all been verified/);
assert.match(agenda, /grid-template-columns:3\.25rem minmax\(0,1fr\) auto/);
assert.equal(timestamps.items.J3, 7340);
assert.ok(briefing.includes('t=7340s'));
const transcript = fs.readFileSync('docs/transcripts/2025-01-21-city-council-transcript.txt', 'utf8');
assert.match(transcript, /automatic captions/i);
assert.ok((transcript.match(/^\((?:(?:\d+):)?\d+:\d{2}\)/gm) || []).length > 2000, 'Transcript reader can parse caption lines');
console.log('January 21 meeting links, packet starts, return navigation and caption timestamps passed.');
