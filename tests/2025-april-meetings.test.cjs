const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const context = {window: {}};
vm.runInNewContext(fs.readFileSync('docs/council-meeting-sources.js', 'utf8'), context);
const dates = ['2025-04-22', '2025-04-29'];
for (const date of dates) {
  const meeting = context.window.BI_COUNCIL_MEETING_SOURCES.find(record => record.date === date);
  assert.ok(meeting.packet && meeting.briefing && meeting.interactiveAgenda, date);
  if (date === '2025-04-22') {
    assert.equal(meeting.video, 'https://www.youtube.com/watch?v=jXTT2BUNTAk');
    assert.ok(meeting.transcript);
  } else {
    assert.ok(!meeting.video && !meeting.transcript, date);
  }
  assert.ok(meeting.documents.some(doc => /minutes/i.test(doc.title)), date);
  const briefing = fs.readFileSync(`docs/briefings/${date}.html`, 'utf8');
  const agenda = fs.readFileSync(`docs/briefings/${date}-sources.html`, 'utf8');
  assert.ok(briefing.includes(`returnUrl=..%2Fbriefings%2F${date}.html%23c-1`), date);
  if (date === '2025-04-22') {
    assert.match(agenda, /timestamp is approximate/);
    assert.match(briefing, /jXTT2BUNTAk&amp;t=945s/);
  } else {
    assert.match(agenda, /Video is not available; a transcript has not been collected/);
  }
  assert.doesNotMatch(briefing + agenda, /archive upload is pending/i);
  const sourceContext = {window: {}};
  vm.runInNewContext(fs.readFileSync(`docs/briefings/${date}-sources.js`, 'utf8'), sourceContext);
  const docs = Object.values(sourceContext.window)[0];
  assert.equal(docs.length, date === '2025-04-22' ? 9 : 7);
  for (const doc of docs) {
    assert.equal(doc.item, 'C.1');
    assert.equal(doc.archiveUrl, `${meeting.packet}#page=${doc.packet_page_start}`);
    assert.ok(!doc.packet_page_end || doc.packet_page_end >= doc.packet_page_start);
  }
  if (date === '2025-04-22') {
    const appended = docs.find(doc => doc.packet_page_start === 86);
    assert.match(appended.title, /boundaries not verified/);
    assert.ok(!('packet_page_end' in appended));
  } else {
    assert.ok(docs.some(doc => doc.packet_page_start === 33 && /appended event layout/i.test(doc.title)));
  }
}
const timestamps = JSON.parse(fs.readFileSync('docs/briefings/agenda-video-times.json', 'utf8'));
assert.equal(timestamps['2025-04-22'].items.C1, 945);
assert.match(fs.readFileSync('docs/transcripts/2025-04-22-city-council-transcript.txt', 'utf8'), /^\(15:45\).*item C1/im);
console.log('April meeting cards, item links, source boundaries and unavailable video status passed.');
