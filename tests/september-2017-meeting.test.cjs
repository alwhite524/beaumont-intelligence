const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const read = path => fs.readFileSync(path, 'utf8');

test('September 2017 card connects the packet, meeting, agenda, briefing and transcript', () => {
  const data = JSON.parse(read('data/council/2017-09-19-interactive-agenda.json'));
  const context = {window: {}};
  vm.runInNewContext(read('docs/council-meeting-sources.js'), context);
  const meeting = context.window.BI_COUNCIL_MEETING_SOURCES.find(row => row.date === data.date);
  assert.equal(meeting.video, data.videoUrl);
  assert.equal(meeting.packet, data.packetArchiveUrl);
  assert.equal(meeting.briefing, 'briefings/2017-09-19.html');
  assert.equal(meeting.interactiveAgenda, 'briefings/2017-09-19-sources.html');
  assert.equal(meeting.transcript, 'transcripts/reader.html?date=2017-09-19');
  assert.equal(data.items.length, 16);
  const agenda = read('docs/' + meeting.interactiveAgenda);
  const briefing = read('docs/' + meeting.briefing);
  assert.match(briefing, /<h1>September 19, 2017 Council briefing<\/h1>/);
  assert.match(briefing, /<details class="card consent-card" id="consent-calendar">/);
  assert.match(briefing, /id="menu-button"/);
  assert.match(agenda, /<dialog class="viewer-dialog" id="viewer-dialog"/);
  assert.match(agenda, /data-url="https:\/\/documents\.beaumontintelligence\.com\/records\/agenda-packets\/2017-09-19\//);
  assert.match(agenda, /id="menu-button"/);
  for (const item of data.items) {
    assert.ok(agenda.includes(`id="item-${item.item}"`));
    assert.ok(item.packet_page_start >= 1 && item.packet_page_end <= data.packetPages);
  }
  assert.match(data.items.find(item => item.item === '6').limit, /do not state the motion result/);
  assert.match(data.items.find(item => item.item === '8').limit, /do not state a separate action/);
  assert.match(read('docs/transcripts/2017-09-19-city-council-transcript.txt'), /automatically generated English captions/);
});
