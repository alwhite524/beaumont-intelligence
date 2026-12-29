const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const read = file => fs.readFileSync(path.join(root, file), 'utf8');

test('July 18 captions are linked and clearly identified as incomplete', () => {
  const context = { window: {} };
  vm.runInNewContext(read('docs/council-meeting-sources.js'), context);
  const record = context.window.BI_COUNCIL_MEETING_SOURCES.find(r => r.date === '2023-07-18');
  assert.equal(record.video, 'https://www.youtube.com/watch?v=AhyN1uopuSI');
  assert.equal(record.transcript, 'transcripts/reader.html?date=2023-07-18');
  assert.equal(record.transcriptIncomplete, true);

  const transcript = read('docs/transcripts/2023-07-18-city-council-transcript.txt');
  assert.match(transcript, /YouTube automatically generated English captions/);
  assert.match(transcript, /Incomplete transcript: Captions begin at 0:12:31/);
  assert.match(transcript, /\(00:12:31\)/);
  assert.match(transcript, /\(02:52:04\).*adjourn/i);
  for (const page of ['docs/briefings/2023-07-18.html', 'docs/briefings/2023-07-18-sources.html']) {
    const text = read(page);
    assert.match(text, /Read partial transcript/);
    assert.match(text, /begin at 0:12:31/);
  }
  const center = read('docs/citywide-traffic-analysis.html');
  assert.match(center, /2023-truck-route-update/);
  assert.match(center, /do not state a motion or vote/);
});
