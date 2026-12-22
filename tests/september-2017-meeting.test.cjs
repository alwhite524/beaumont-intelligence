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
  assert.match(agenda, /\.agenda-record summary\{display:grid;grid-template-columns:70px minmax\(0,1fr\) auto/);
  assert.match(agenda, /@media\(max-width:650px\)\{\.agenda-record summary\{grid-template-columns:50px minmax\(0,1fr\) auto/);
  assert.match(agenda, /class="agenda-document"/);
  for (const item of data.items) {
    assert.ok(agenda.includes(`id="item-${item.item}"`));
    assert.ok(agenda.includes(`<summary><span class="agenda-number">${item.item}</span><span class="agenda-title">`), `separate number and title for item ${item.item}`);
    assert.ok(item.packet_page_start >= 1 && item.packet_page_end <= data.packetPages);
    const body = briefing.match(new RegExp(`<(?:(?:article class="card briefing-item")|(?:div class="consent-item")) id="item-${item.item}">([\\s\\S]*?)<\\/(?:article|div)>`))?.[1];
    assert.ok(body, `briefing item ${item.item}`);
    if (!['3', '4'].includes(item.item)) {
      const href = body.match(/<p class="briefing-source"><a href="([^"]+)"/)?.[1];
      assert.ok(href, `item ${item.item} links directly to its packet`);
      const viewer = new URL(href.replaceAll('&amp;', '&'), 'https://example.com/briefings/2017-09-19.html');
      assert.equal(viewer.pathname, '/documents/viewer.html');
      assert.equal(viewer.searchParams.get('url'), `${data.packetArchiveUrl}#page=${item.packet_page_start}`);
      assert.equal(viewer.searchParams.get('returnUrl'), `../briefings/2017-09-19.html#item-${item.item}`);
    }
    if (item.timestampSeconds != null) {
      assert.ok(body.includes(`&amp;t=${item.timestampSeconds}s`), `item ${item.item} video`);
      assert.match(body, /Watch discussion \(\d+:\d{2}:\d{2}\)/);
    }
  }
  assert.match(data.items.find(item => item.item === '6').limit, /do not state the motion result/);
  assert.match(data.items.find(item => item.item === '8').limit, /do not state a separate action/);
  assert.match(read('docs/transcripts/2017-09-19-city-council-transcript.txt'), /automatically generated English captions/);
});

test('September agenda opens an item packet in its own viewer', () => {
  const page = read('docs/briefings/2017-09-19-sources.html');
  const script = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1];
  const elements = {};
  for (const name of ['#agenda-search', '#agenda-section', '#agenda-count', '#agenda-empty', '#viewer-dialog', '#viewer-frame', '#viewer-title', '#viewer-close']) {
    elements[name] = {value: '', addEventListener(name, callback) { this[name] = callback; }};
  }
  elements['#agenda-section'].value = 'all';
  elements['#viewer-dialog'].showModal = function() { this.open = true; };
  const events = {};
  const document = {
    querySelector: name => elements[name], querySelectorAll: () => [],
    addEventListener: (name, callback) => { events[name] = callback; },
    getElementById: () => null,
  };
  vm.runInNewContext(script, {document, URL, URLSearchParams, location: {href: 'https://example.com/briefings/2017-09-19-sources.html', hash: ''}});
  const source = 'https://documents.beaumontintelligence.com/records/agenda-packets/2017-09-19/2017-09-19-city-council-agenda-package.pdf#page=151';
  events.click({target: {closest: () => ({dataset: {url: source, title: 'Agenda packet · Item 12'}, closest: () => ({id: 'item-12'})})}});
  assert.equal(elements['#viewer-dialog'].open, true);
  const viewer = new URL(elements['#viewer-frame'].src, 'https://example.com/briefings/');
  assert.equal(viewer.searchParams.get('url'), source);
  assert.equal(viewer.searchParams.get('returnUrl'), 'https://example.com/briefings/2017-09-19-sources.html#item-12');
});
