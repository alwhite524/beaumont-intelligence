const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const read = path => fs.readFileSync(path, 'utf8');

test('April 2018 meeting card and sources preserve evidence limits', () => {
  const data = JSON.parse(read('data/council/2018-04-17-interactive-agenda.json'));
  const context = {window: {}};
  vm.runInNewContext(read('docs/council-meeting-sources.js'), context);
  const meeting = context.window.BI_COUNCIL_MEETING_SOURCES.find(item => item.date === data.date);
  assert.equal(meeting.video, data.videoUrl);
  assert.equal(meeting.packet, data.packetArchiveUrl);
  assert.equal(meeting.briefing, 'briefings/2018-04-17.html');
  assert.equal(meeting.interactiveAgenda, 'briefings/2018-04-17-sources.html');
  assert.equal(meeting.transcript, undefined);
  assert.equal(data.packetPages, 241);
  assert.equal(data.items.length, 14);
  const agenda = read('docs/' + meeting.interactiveAgenda);
  const briefing = read('docs/' + meeting.briefing);
  assert.match(agenda, /<dialog class="viewer-dialog" id="viewer-dialog"/);
  assert.match(briefing, /id="consent-calendar"/);
  for (const item of data.items) {
    assert.ok(agenda.includes(`id="item-${item.item}"`));
    assert.ok(agenda.includes(`<span class="agenda-number">${item.item}</span><span class="agenda-title">`));
    if (item.packet_page_start != null) {
      assert.ok(item.packet_page_start > 0 && item.packet_page_end <= data.packetPages);
      if (item.item !== '7') {
        const body = briefing.match(new RegExp(`id="item-${item.item}">([\\s\\S]*?)<\\/(?:article|div)>`))?.[1];
        const href = body?.match(/<p class="briefing-source"><a href="([^"]+)"/)?.[1];
        assert.ok(href, `item ${item.item} source`);
        const viewer = new URL(href.replaceAll('&amp;', '&'), 'https://example.com/briefings/2018-04-17.html');
        assert.equal(viewer.searchParams.get('url'), `${data.packetArchiveUrl}#page=${item.packet_page_start}`);
        assert.equal(viewer.searchParams.get('returnUrl'), `../briefings/2018-04-17.html#item-${item.item}`);
      }
    }
    assert.equal(item.timestampSeconds, null);
  }
  assert.match(data.items.find(item => item.item === '5').limit, /do not separately identify an outcome/);
  assert.match(data.items.find(item => item.item === '11').limit, /not an executed purchase/);
  assert.match(data.items.find(item => item.item === '12').limit, /not a final rate adoption/);
});

test('April 2018 agenda opens a packet page in its in-page viewer', () => {
  const page = read('docs/briefings/2018-04-17-sources.html');
  const script = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].at(-1)[1];
  const names = ['#agenda-search', '#agenda-section', '#agenda-count', '#agenda-empty', '#viewer-dialog', '#viewer-frame', '#viewer-title', '#viewer-close'];
  const elements = Object.fromEntries(names.map(name => [name, {value: '', addEventListener(name, callback) { this[name] = callback; }}]));
  elements['#agenda-section'].value = 'all';
  elements['#viewer-dialog'].showModal = function() { this.open = true; };
  const events = {};
  const document = {querySelector: name => elements[name], querySelectorAll: () => [], addEventListener: (name, callback) => { events[name] = callback; }, getElementById: () => null};
  vm.runInNewContext(script, {document, URL, URLSearchParams, location: {href: 'https://example.com/briefings/2018-04-17-sources.html', hash: ''}});
  const source = 'https://documents.beaumontintelligence.com/records/agenda-packets/2018-04-17/2018-04-17-city-council-agenda-package.pdf#page=127';
  events.click({target: {closest: () => ({dataset: {url: source, title: 'Agenda packet · Item 11'}, closest: () => ({id: 'item-11'})})}});
  assert.equal(elements['#viewer-dialog'].open, true);
  const viewer = new URL(elements['#viewer-frame'].src, 'https://example.com/briefings/');
  assert.equal(viewer.searchParams.get('url'), source);
  assert.equal(viewer.searchParams.get('returnUrl'), 'https://example.com/briefings/2018-04-17-sources.html#item-11');
});
