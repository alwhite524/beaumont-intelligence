const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const test = require('node:test');

const days = ['2023-08-01','2023-08-15','2023-09-19','2023-10-03','2023-10-17','2023-11-07','2023-11-21','2023-12-05'];
const context = {window:{}};
vm.runInNewContext(fs.readFileSync('docs/council-meeting-sources.js','utf8'), context);
const catalog = context.window.BI_COUNCIL_MEETING_SOURCES;
const htmlEscape = value => value.replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll("'",'&#x27;');

test('the eight 2023 packets retain their complete bookmarked document inventory', () => {
  for (const day of days) {
    const source = JSON.parse(fs.readFileSync(`data/council/${day}-packet-inventory.json`,'utf8'));
    const card = catalog.find(x => x.date === day);
    const agenda = fs.readFileSync(`docs/briefings/${day}-sources.html`,'utf8');
    const briefing = fs.readFileSync(`docs/briefings/${day}.html`,'utf8');
    assert.equal(card.packet, source.packet, day);
    assert.equal(card.briefing, `briefings/${day}.html`, day);
    assert.equal(card.interactiveAgenda, `briefings/${day}-sources.html`, day);
    assert.equal(card.minutes, source.minutes, day);
    assert.equal(source.items.flatMap(x => x.documents).length, source.documents.length, day);
    assert.match(agenda, /Packet ranges follow the supplied PDF bookmarks/i, day);
    assert.match(agenda, /City’s online attachment list has not been independently audited/i, day);
    assert.equal(source.documents[0].page, source.agendaPages + 1, day);
    source.documents.forEach((doc, index) => {
      const expectedEnd = index + 1 < source.documents.length ? source.documents[index + 1].page - 1 : source.packetPages;
      assert.equal(doc.end, expectedEnd, `${day} page ${doc.page} end`);
      assert.ok(doc.bookmarkTitle, `${day} original bookmark title`);
    });
    for (const item of source.items) {
      const id = `item-${item.item.toLowerCase().replaceAll('.','-')}`;
      assert.ok(agenda.includes(`id="${id}"`), `${day} ${id} agenda`);
      assert.ok(briefing.includes(`id="${id}"`), `${day} ${id} briefing`);
      const escapedId = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      const itemHtml = briefing.match(new RegExp(`<(?:(?:article)|(?:div)) class="(?:card briefing-item|consent-item)" id="${escapedId}">([\\s\\S]*?)</(?:article|div)>`));
      assert.ok(itemHtml, `${day} ${id} briefing item`);
      const packetLinks = [...itemHtml[1].matchAll(/href="([^"]*documents\/viewer\.html[^"]*)"/g)];
      assert.equal(packetLinks.length, item.documents.length ? 1 : 0, `${day} ${id} has one packet link`);
      if (item.documents.length) {
        const link = new URL(packetLinks[0][1].replaceAll('&amp;', '&'), 'https://example.test/briefings/');
        const firstPage = Math.min(...item.documents.map(doc => doc.page));
        assert.equal(link.searchParams.get('url'), `${source.packet}#page=${firstPage}`, `${day} ${id} packet starts at first item document`);
        assert.equal(link.searchParams.get('returnUrl'), `../briefings/${day}.html#${id}`);
      }
      const videoLinks = [...itemHtml[1].matchAll(/class="briefing-video-link"/g)];
      assert.equal(videoLinks.length, item.timestampSeconds == null ? 0 : 1, `${day} ${id} video timestamp`);
      for (const doc of item.documents) {
        const url = `${source.packet}#page=${doc.page}`;
        assert.ok(doc.page > source.agendaPages && doc.page <= source.packetPages, `${day} ${item.item} page ${doc.page}`);
        assert.equal(doc.end, source.documents.find(d => d.page === doc.page).end, `${day} ${item.item} range`);
        assert.ok(agenda.includes(`data-document-url="${htmlEscape(url)}"`), `${day} ${item.item} agenda document`);
      }
    }
  }
});

test('the two 2024 packets appear on their meeting cards with both linked pages', () => {
  for (const day of ['2024-01-16','2024-12-09']) {
    const card = catalog.find(x => x.date === day);
    assert.ok(card.packet.includes(`/agenda-packets/${day}/`));
    assert.equal(card.briefing, `briefings/${day}.html`);
    assert.equal(card.interactiveAgenda, `briefings/${day}-sources.html`);
    assert.ok(card.video);
  }
  const january = {window:{}};
  vm.runInNewContext(fs.readFileSync('docs/briefings/2024-01-16-sources.js','utf8'), january);
  const docs = january.window.BI_JANUARY_16_2024_SOURCES;
  assert.equal(docs.length, 35);
  const briefing = fs.readFileSync('docs/briefings/2024-01-16.html','utf8');
  for (const doc of docs) {
    const page = Number(new URL(doc.archiveUrl).hash.replace('#page=',''));
    assert.ok(page >= 7 && page <= 330, `${doc.item} ${doc.title}`);
    assert.equal(page, doc.packet_page_start);
    assert.ok(doc.packet_page_end >= page && doc.packet_page_end <= 330);
    assert.ok(briefing.includes(`page=${page}&amp;title=`), `${doc.item} page ${page}`);
  }
  const december = fs.readFileSync('docs/briefings/2024-12-09-sources.html','utf8');
  for (const page of [4,6,9,39,42]) {
    assert.ok(december.includes(`2024-12-09-council-special-meeting-agenda-packet.pdf#page=${page}`), `December page ${page}`);
  }
  const boundaries = JSON.parse(fs.readFileSync('data/council/2024-12-09-packet-boundaries.json','utf8'));
  assert.deepEqual(boundaries.sections.map(x => [x.start,x.end]), [[1,3],[4,5],[6,8],[9,38],[39,41],[42,42]]);
});

test('identified source gaps and duplicate pages are disclosed on the affected items', () => {
  for (const [day, phrase] of [
    ['2023-09-19', 'page 2 of 2'],
    ['2023-11-07', 'pages 1–3 of a four-page form'],
    ['2023-10-17', 'repeats the description and pricing page'],
  ]) {
    assert.ok(fs.readFileSync(`docs/briefings/${day}-sources.html`, 'utf8').includes(phrase), `${day} note`);
    assert.ok(fs.readFileSync(`docs/briefings/${day}.html`, 'utf8').includes(phrase), `${day} briefing note`);
  }
});

test('the December 7 workshop transcript is kept separate from December 5', () => {
  const regular = catalog.find(x => x.date === '2023-12-05');
  const workshop = catalog.find(x => x.date === '2023-12-07');
  assert.equal(regular.video, 'https://www.youtube.com/watch?v=-YLkMmozf08');
  assert.equal(regular.transcript, 'transcripts/reader.html?date=2023-12-05');
  assert.equal(workshop.video, 'https://www.youtube.com/watch?v=KsCZYXTeb_A');
  assert.equal(workshop.transcript, 'transcripts/reader.html?date=2023-12-07');
  assert.equal(workshop.interactiveAgenda, 'briefings/2023-12-07-sources.html');
  const transcript = fs.readFileSync('docs/transcripts/2023-12-07-city-council-transcript.txt','utf8');
  assert.match(transcript, /December 7th/);
  assert.match(transcript, /title says December 5/);
  const library = {window:{}};
  vm.runInNewContext(fs.readFileSync('docs/documents/library-index.js','utf8'), library);
  const transcripts = library.window.BI_RESEARCH_LIBRARY.filter(x => x.type === 'Meeting transcript');
  assert.ok(transcripts.some(x => x.date === '2023-12-07'));
  assert.ok(!transcripts.some(x => x.date === '2023-12-05' && x.videoUrl?.includes('KsCZYXTeb_A')));
});


test('new recordings connect meeting cards and item-specific video links', () => {
  for (const [day, id, item, seconds] of [
    ['2023-08-01', 'ONx8CWoHvGU', 'j-1', 2267],
    ['2023-08-15', 'PxQ9jkMtNhU', 'j-1', 8165],
    ['2023-11-07', 'sHi_wX1fiXc', 'j-2', 13513],
    ['2023-11-07', 'sHi_wX1fiXc', 'j-3', 15519],
    ['2023-11-07', 'sHi_wX1fiXc', 'j-7', 13370],
    ['2023-11-07', 'sHi_wX1fiXc', 'j-4', 16486],
    ['2023-09-19', '6Ffcj_mbxlM', 'j-2', 6928],
    ['2023-10-03', 'B8OgtBNnDOk', 'i-3', 3254],
    ['2023-10-17', '4kmb_5kV4SU', 'i-4', 6114],
    ['2023-12-05', '-YLkMmozf08', 'g-4', 7573],
  ]) {
    const meeting = catalog.find(x => x.date === day);
    assert.equal(meeting.video, `https://www.youtube.com/watch?v=${id}`);
    assert.equal(meeting.transcript, `transcripts/reader.html?date=${day}`);
    for (const suffix of ['', '-sources']) {
      const html = fs.readFileSync(`docs/briefings/${day}${suffix}.html`, 'utf8');
      assert.ok(html.includes(`id="item-${item}"`));
      assert.ok(html.includes(`${id}&amp;t=${seconds}s`));
    }
  }
  const special = fs.readFileSync('docs/briefings/2023-12-05-sources.html', 'utf8');
  assert.ok(!special.includes('special-meeting-minutes.pdf'));
  for (const day of [...days, '2023-12-07']) {
    const agenda = fs.readFileSync(`docs/briefings/${day}-sources.html`, 'utf8');
    assert.doesNotMatch(agenda, /data-minutes-page=/, `${day} current-meeting minutes are absent`);
  }
  assert.ok(special.includes('-YLkMmozf08&amp;t=2159s'));
});
