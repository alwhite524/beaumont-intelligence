const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const test = require('node:test');
const days = ['2023-01-17','2023-02-07','2023-02-21','2023-03-07','2023-03-21','2023-04-04','2023-04-18','2023-05-02','2023-05-16','2023-06-20','2023-07-18'];
const ctx = {window:{}};
vm.runInNewContext(fs.readFileSync('docs/council-meeting-sources.js','utf8'), ctx);
test('early 2023 packet cards and item links preserve bookmark starts and disclose boundary limits', () => {
  for (const day of days) {
    const inventory = JSON.parse(fs.readFileSync(`data/council/${day}-packet-inventory.json`,'utf8'));
    const card = ctx.window.BI_COUNCIL_MEETING_SOURCES.find(x => x.date === day);
    const agenda = fs.readFileSync(`docs/briefings/${day}-sources.html`,'utf8');
    const briefing = fs.readFileSync(`docs/briefings/${day}.html`,'utf8');
    assert.equal(card.packet, inventory.packet, day);
    assert.equal(card.briefing, `briefings/${day}.html`, day);
    assert.equal(card.interactiveAgenda, `briefings/${day}-sources.html`, day);
    assert.equal(inventory.boundaryStatus, 'unverified', day);
    assert.match(agenda, /end boundaries have not been independently verified/i, day);
    assert.equal(inventory.items.flatMap(x => x.documents).length, inventory.documents.length, day);
    for (const item of inventory.items) {
      const id = `item-${item.item.toLowerCase().replaceAll('.','-')}`;
      assert.ok(agenda.includes(`id="${id}"`), `${day} ${id}`);
      assert.ok(briefing.includes(`id="${id}"`), `${day} ${id}`);
      assert.ok(agenda.includes(`class="agenda-number">${item.item}</span><strong class="agenda-title"`), `${day} ${id} separate number`);
      for (const doc of item.documents) {
        assert.ok(doc.page > inventory.agendaPages && doc.page <= inventory.packetPages, `${day} ${id} page`);
        assert.ok(agenda.includes(`${inventory.packet}#page=${doc.page}`), `${day} ${id} document link`);
      }
    }
  }
});

test('July 18 recording is linked without claiming an unavailable transcript', () => {
  const day = '2023-07-18';
  const card = ctx.window.BI_COUNCIL_MEETING_SOURCES.find(x => x.date === day);
  assert.equal(card.video, 'https://www.youtube.com/watch?v=AhyN1uopuSI');
  assert.ok(!card.transcript);
  for (const suffix of ['', '-sources']) {
    const page = fs.readFileSync(`docs/briefings/${day}${suffix}.html`, 'utf8');
    assert.match(page, /A meeting recording is available; a transcript has not been collected/);
    assert.doesNotMatch(page, /transcripts\/reader\.html\?date=2023-07-18/);
  }
  assert.match(fs.readFileSync(`docs/briefings/${day}-sources.html`, 'utf8'), /AhyN1uopuSI/);
});

test('May workshop videos remain distinct from the May 16 regular recording', () => {
  const regular = ctx.window.BI_COUNCIL_MEETING_SOURCES.find(x => x.date === '2023-05-16');
  const workshop = ctx.window.BI_COUNCIL_MEETING_SOURCES.find(x => x.date === '2023-05-30');
  assert.equal(regular.video, 'https://www.youtube.com/watch?v=2YM2XXdQ_No');
  assert.equal(regular.workshopVideo, 'https://www.youtube.com/watch?v=xwq_qDrj258');
  assert.equal(workshop.video, 'https://www.youtube.com/watch?v=ZdXE2AkNY90');
  assert.equal(workshop.videoScope, 'workshop');
  for (const suffix of ['', '-sources']) {
    const page = fs.readFileSync(`docs/briefings/2023-05-16${suffix}.html`, 'utf8');
    assert.doesNotMatch(page, /xwq_qDrj258/);
    if (suffix === '-sources') assert.match(page, /transcripts\/reader\.html\?date=2023-05-16/);
  }
  for (const suffix of ['', '-sources']) {
    const page = fs.readFileSync(`docs/briefings/2023-05-16-workshop${suffix}.html`, 'utf8');
    assert.match(page, /xwq_qDrj258/);
    assert.doesNotMatch(page, /2YM2XXdQ_No/);
  }
  const agenda = fs.readFileSync('docs/briefings/2023-05-30-sources.html', 'utf8');
  assert.match(agenda, /agenda packet, minutes, and transcript have not been collected/);
  assert.doesNotMatch(agenda, /class="agenda-record"/);
});


test('May 16 transcript and item timestamps point to the regular recording', () => {
  const source = JSON.parse(fs.readFileSync('data/council/2023-05-16-packet-inventory.json', 'utf8'));
  const card = ctx.window.BI_COUNCIL_MEETING_SOURCES.find(x => x.date === source.date);
  const transcript = fs.readFileSync('docs/transcripts/2023-05-16-city-council-transcript.txt', 'utf8');
  assert.match(transcript, /AI-generated transcript/);
  assert.match(transcript, /2YM2XXdQ_No/);
  assert.match(transcript, /\(3:06:36\)/);
  assert.equal(card.transcript, 'transcripts/reader.html?date=2023-05-16');
  for (const suffix of ['', '-sources']) {
    const page = fs.readFileSync(`docs/briefings/2023-05-16${suffix}.html`, 'utf8');
    for (const item of source.items.filter(item => item.timestampSeconds != null)) {
      assert.ok(page.includes(`2YM2XXdQ_No&amp;t=${item.timestampSeconds}s`), `${suffix} ${item.item}`);
    }
    assert.match(page, /Watch public report at/);
  }
});
