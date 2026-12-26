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
function setup(rows, back) {
  const page = { querySelectorAll: () => rows };
  const parent = { location: { pathname: '/briefings/2023-01-17-sources.html' }, document: page };
  const context = { URL, URLSearchParams, params: new URLSearchParams({ returnUrl: back }), window: { location: { href: 'https://example.test/documents/viewer.html', origin: 'https://example.test' }, parent }, agendaDocumentUrl: item => item.archiveUrl || item.officialUrl };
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
