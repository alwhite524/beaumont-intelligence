const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

const script = fs.readFileSync('docs/documents/viewer.js', 'utf8');
const extract = script.slice(script.indexOf('  const agendaMarkupSources ='), script.indexOf('  const agendaSources ='));
function makeElement(url, title, kind = 'documentUrl') {
  return { dataset: { [kind]: url, title }, hasAttribute: () => false, closest: () => null, textContent: title };
}
function makeRow(id, docs) { return { id, querySelectorAll: () => docs }; }
function setup(rows, back, agendaUrl) {
  const page = { querySelectorAll: () => rows };
  const parent = { location: { pathname: new URL(agendaUrl || back).pathname }, document: page };
  const params = new URLSearchParams({ returnUrl: back });
  if (agendaUrl) params.set('agendaUrl', agendaUrl);
  const context = { URL, URLSearchParams, params, window: { location: { href: 'https://example.test/documents/viewer.html', origin: 'https://example.test' }, parent }, agendaDocumentUrl: item => item.archiveUrl || item.officialUrl };
  return vm.runInNewContext(`${extract}\nagendaMarkupSources`, context);
}

test('viewer finds attachments in the selected item across archived document button formats', async () => {
  const rows = [makeRow('item-h-1', [makeElement('https://example.test/a.pdf#page=1','Staff report'), makeElement('https://example.test/a.pdf#page=5','Attachment A','document')]), makeRow('item-h-2', [makeElement('https://example.test/a.pdf#page=20','Different item')])];
  const lookup = setup(rows, 'https://example.test/briefings/2023-01-17-sources.html#item-h-1');
  const result = await lookup('https://example.test/a.pdf#page=1');
  assert.equal(result.length, 2);
  assert.deepEqual(Array.from(result, x => x.title), ['Staff report', 'Attachment A']);
  assert.equal(result[1].archiveUrl, 'https://example.test/a.pdf#page=5');
  assert.equal((await lookup('https://example.test/a.pdf#page=5')).length, 2);
});

test('viewer uses only valid audited end pages from agenda documents', async () => {
  const first = makeElement('https://example.test/packet.pdf#page=336', 'Quote');
  first.dataset.endPage = '337';
  const second = makeElement('https://example.test/packet.pdf#page=338', 'Next quote');
  second.dataset.endPage = '337';
  const lookup = setup([makeRow('item-12', [first, second])], 'https://example.test/briefings/2021-03-16-sources.html#item-12');
  const found = await lookup(first.dataset.documentUrl);
  assert.equal(found[0].packet_page_end, 337);
  assert.equal(found[1].packet_page_end, undefined);
});

test('briefing return uses the separate same-item agenda for attachments', async () => {
  const rows = [makeRow('item-8', [makeElement('https://example.test/packet.pdf#page=10','Staff report'), makeElement('https://example.test/packet.pdf#page=12','Agreement')]), makeRow('item-9', [makeElement('https://example.test/packet.pdf#page=20','Other item')])];
  const lookup = setup(rows, 'https://example.test/briefings/2021-02-16.html#item-8', 'https://example.test/briefings/2021-02-16-sources.html#item-8');
  assert.deepEqual(Array.from(await lookup('https://example.test/packet.pdf#page=10'), x => x.title), ['Staff report', 'Agreement']);
  assert.equal((await setup(rows, 'https://example.test/briefings/2021-02-16.html#item-8', 'https://untrusted.test/briefings/2021-02-16-sources.html#item-8')('https://example.test/packet.pdf#page=10')).length, 0);
});

test('viewer refuses to combine ambiguous items and uses an explicit return anchor', async () => {
  const same = 'https://example.test/shared.pdf';
  const rows = [makeRow('item-a', [makeElement(same,'A'), makeElement('https://example.test/a.pdf','A attachment')]), makeRow('item-b', [makeElement(same,'B'), makeElement('https://example.test/b.pdf','B attachment')])];
  assert.equal((await setup(rows, 'https://example.test/briefings/2023-01-17-sources.html')(same)).length, 0);
  const found = await setup(rows, 'https://example.test/briefings/2023-01-17-sources.html#item-b')(same);
  assert.equal(found[1].title, 'B attachment');
});

test('viewer does not load an unrelated or external return page as an agenda', async () => {
  const lookup = setup([], 'https://untrusted.test/briefings/2023-01-17-sources.html');
  assert.equal((await lookup('https://example.test/a.pdf')).length, 0);
});


test('all static agenda rows group their document links by their own item', async () => {
  const files = fs.readdirSync('docs/briefings').filter(name => /^\d{4}-\d{2}-\d{2}-sources\.html$/.test(name) && !fs.existsSync('docs/briefings/' + name.replace(/\.html$/, '.js')));
  let checked = 0, meetings = 0;
  const decode = value => value.replaceAll('&amp;', '&').replaceAll('&quot;', '"').replaceAll('&#39;', "'").replaceAll('&lt;', '<').replaceAll('&gt;', '>');
  for (const file of files) {
    const html = fs.readFileSync('docs/briefings/' + file, 'utf8');
    const rows = [];
    for (const match of html.matchAll(/<details\b([^>]*class="[^"]*agenda-record[^"]*"[^>]*)>([\s\S]*?)<\/details>/g)) {
      const id = /\bid="([^"]+)"/.exec(match[1])?.[1];
      if (!id) continue;
      const docs = [];
      for (const tag of match[2].match(/<(?:button|a)\b[^>]+>/g) || []) {
        const attr = name => new RegExp('\\b' + name + '="([^"]*)"').exec(tag)?.[1];
        const url = attr('data-document-url') || attr('data-document') || attr('data-url');
        if (!url || !/^https?:/.test(decode(url))) continue;
        const title = decode(attr('data-title') || attr('data-document-title') || 'View document');
        docs.push(makeElement(decode(url), title));
      }
      if (docs.length) rows.push(makeRow(id, docs));
    }
    if (!rows.length) continue;
    meetings++;
    for (const row of rows) for (const doc of row.querySelectorAll()) {
      const back = 'https://example.test/briefings/' + file + '#' + row.id;
      const found = await setup(rows, back)(doc.dataset.documentUrl);
      assert.deepEqual(Array.from(found, item => item.archiveUrl), row.querySelectorAll().map(item => item.dataset.documentUrl), file + ' ' + row.id);
      checked++;
    }
  }
  assert.ok(meetings >= 20, 'Expected coverage of static historical agendas');
  assert.ok(checked >= 500, 'Expected coverage of historical agenda documents');
});
