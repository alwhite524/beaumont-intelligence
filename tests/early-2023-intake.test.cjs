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

test('May 2 agenda entries link to their recorded discussion or consent vote', () => {
  const day = '2023-05-02';
  const source = JSON.parse(fs.readFileSync(`data/council/${day}-packet-inventory.json`, 'utf8'));
  for (const suffix of ['', '-sources']) {
    const html = fs.readFileSync(`docs/briefings/${day}${suffix}.html`, 'utf8');
    for (const item of source.items) {
      const id = `item-${item.item.toLowerCase().replaceAll('.', '-')}`;
      const section = html.slice(html.indexOf(`id="${id}"`));
      const untilNext = section.slice(id.length + 5).search(/id="item-[a-z0-9-]+"/);
      const entry = untilNext < 0 ? section : section.slice(0, untilNext + id.length + 5);
      assert.ok(entry.includes(`I22ZvW6YwsQ&amp;t=${item.timestampSeconds}s`), `${suffix} ${item.item}`);
    }
    assert.match(html, /Watch consent vote at/);
  }
  assert.equal(source.items.find(item => item.item === 'D.8').timestampSeconds, 745);
  assert.equal(source.items.find(item => item.item === 'F.1').timestampSeconds, 815);
  assert.equal(source.items.find(item => item.item === 'G.1').timestampSeconds, 1701);
  assert.equal(source.items.find(item => item.item === 'H.1').timestampSeconds, 8233);
});

test('April 18 regular meeting uses the matching video and transcript for its agenda items', () => {
  const day = '2023-04-18';
  const source = JSON.parse(fs.readFileSync(`data/council/${day}-packet-inventory.json`, 'utf8'));
  const card = ctx.window.BI_COUNCIL_MEETING_SOURCES.find(row => row.date === day);
  assert.equal(card.video, 'https://www.youtube.com/watch?v=IbAGXHLKf4A');
  assert.equal(card.transcript, 'transcripts/reader.html?date=2023-04-18');
  assert.ok(card.documents.some(doc => /workshop minutes/i.test(doc.title)));
  assert.match(fs.readFileSync('docs/transcripts/2023-04-18-city-council-transcript.txt', 'utf8'), /IbAGXHLKf4A/);
  for (const suffix of ['', '-sources']) {
    const html = fs.readFileSync(`docs/briefings/${day}${suffix}.html`, 'utf8');
    for (const item of source.items) {
      const id = `item-${item.item.toLowerCase().replaceAll('.', '-')}`;
      const section = html.slice(html.indexOf(`id="${id}"`));
      const next = section.slice(id.length + 5).search(/id="item-[a-z0-9-]+"/);
      const entry = next < 0 ? section : section.slice(0, next + id.length + 5);
      assert.ok(entry.includes(`IbAGXHLKf4A&amp;t=${item.timestampSeconds}s`), `${suffix} ${item.item}`);
    }
    assert.match(html, /Watch consent vote at/);
  }
});

test('April 4 links the supplied recording to the correct agenda items', () => {
  const day = '2023-04-04';
  const source = JSON.parse(fs.readFileSync(`data/council/${day}-packet-inventory.json`, 'utf8'));
  const card = ctx.window.BI_COUNCIL_MEETING_SOURCES.find(row => row.date === day);
  assert.equal(card.video, 'https://www.youtube.com/watch?v=OC3X1C86kGg');
  assert.equal(card.transcript, 'transcripts/reader.html?date=2023-04-04');
  assert.match(fs.readFileSync('docs/transcripts/2023-04-04-city-council-transcript.txt', 'utf8'), /OC3X1C86kGg/);
  for (const suffix of ['', '-sources']) {
    const html = fs.readFileSync(`docs/briefings/${day}${suffix}.html`, 'utf8');
    for (const item of source.items) {
      const id = `item-${item.item.toLowerCase().replaceAll('.', '-')}`;
      const section = html.slice(html.indexOf(`id="${id}"`));
      const next = section.slice(id.length + 5).search(/id="item-[a-z0-9-]+"/);
      const entry = next < 0 ? section : section.slice(0, next + id.length + 5);
      assert.ok(entry.includes(`OC3X1C86kGg&amp;t=${item.timestampSeconds}s`), `${suffix} ${item.item}`);
    }
    assert.match(html, /Watch public report at/);
    assert.match(html, /Watch consent vote at/);
  }
});

test('March 7 uses the supplied recording for item timestamps and public closed-session report', () => {
  const day='2023-03-07';
  const source=JSON.parse(fs.readFileSync(`data/council/${day}-packet-inventory.json`,'utf8'));
  const card=ctx.window.BI_COUNCIL_MEETING_SOURCES.find(row=>row.date===day);
  assert.equal(card.video,'https://www.youtube.com/watch?v=0x9M1m2wjQU');
  assert.equal(card.transcript,'transcripts/reader.html?date=2023-03-07');
  assert.match(fs.readFileSync('docs/transcripts/2023-03-07-city-council-transcript.txt','utf8'),/0x9M1m2wjQU/);
  for(const suffix of ['','-sources']) {
    const html=fs.readFileSync(`docs/briefings/${day}${suffix}.html`,'utf8');
    for(const item of source.items) {
      const id=`item-${item.item.toLowerCase().replaceAll('.','-')}`;
      const section=html.slice(html.indexOf(`id="${id}"`));
      const next=section.slice(id.length+5).search(/id="item-[a-z0-9-]+"/);
      const entry=next<0?section:section.slice(0,next+id.length+5);
      assert.ok(entry.includes(`0x9M1m2wjQU&amp;t=${item.timestampSeconds}s`),`${suffix} ${item.item}`);
    }
    assert.match(html,/Watch public report at/);
    assert.match(html,/Watch consent vote at/);
  }
});

test('February 21 links supported agenda discussions and identifies the transcript gap', () => {
  const day='2023-02-21';
  const source=JSON.parse(fs.readFileSync(`data/council/${day}-packet-inventory.json`,'utf8'));
  const card=ctx.window.BI_COUNCIL_MEETING_SOURCES.find(row=>row.date===day);
  assert.equal(card.video,'https://www.youtube.com/watch?v=ieVexc68kas');
  assert.equal(card.transcript,'transcripts/reader.html?date=2023-02-21');
  const transcript=fs.readFileSync('docs/transcripts/2023-02-21-city-council-transcript.txt','utf8');
  assert.match(transcript,/Automatic transcription could not reliably recognize this segment/);
  for(const suffix of ['','-sources']) {
    const html=fs.readFileSync(`docs/briefings/${day}${suffix}.html`,'utf8');
    assert.match(html,/One brief transcript segment could not be reliably recognized/);
    for(const item of source.items.filter(x=>x.timestampSeconds!=null)) {
      const id=`item-${item.item.toLowerCase().replaceAll('.','-')}`;
      const section=html.slice(html.indexOf(`id="${id}"`));
      const next=section.slice(id.length+5).search(/id="item-[a-z0-9-]+"/);
      const entry=next<0?section:section.slice(0,next+id.length+5);
      assert.ok(entry.includes(`ieVexc68kas&amp;t=${item.timestampSeconds}s`),`${suffix} ${item.item}`);
    }
  }
  for(const id of ['L.1','L.2','L.4']) assert.equal(source.items.find(x=>x.item===id).timestampSeconds,undefined,id);
});
