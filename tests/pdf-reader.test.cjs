const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');

class Element {
  constructor(tag) { this.tag = tag; this.children = []; this.style = {}; this.dataset = {}; this.attrs = {}; this.events = {}; this.clientWidth = 360; this.isConnected = true; this.classList = { toggle() {} }; }
  append(...children) { for (const child of children) { child.parent = this; this.children.push(child); } }
  appendChild(child) { this.append(child); return child; }
  replaceChildren(...children) { this.children = children; }
  setAttribute(k, v) { this.attrs[k] = v; }
  removeAttribute(k) { delete this.attrs[k]; }
  removeEventListener(k) { delete this.events[k]; }
  addEventListener(k, v) { this.events[k] = v; }
  before(marker) { this.marker = marker; }
  replaceWith(element) { this.replacement = element; }
  remove() { this.removed = true; if (this.parent) this.parent.children = this.parent.children.filter(child => child !== this); }
  showModal() { this.open = true; }
  close() { this.open = false; this.events.close?.(); }
  focus() {}
  getContext() { return {}; }
  querySelector(tag) { return this.querySelectorAll(tag)[0] || null; }
  querySelectorAll(tag) { return this.children.flatMap(c => [...(c.tag === tag ? [c] : []), ...c.querySelectorAll(tag)]); }
}
function setup(fail = false) {
  let destroyed = 0;
  const requested = [];
  const sources = [];
  const pageEvents = [];
  const lib = {
    GlobalWorkerOptions: {},
    getDocument(options) {
      sources.push(options);
      return { destroy: async () => { destroyed++; }, promise: fail ? Promise.reject(new Error('blocked host')) : Promise.resolve({
      numPages: 1000,
      getPage: async number => {
        requested.push(number);
        return { getViewport: ({ scale }) => ({ width: 600 * scale, height: 800 * scale }), render: () => { pageEvents.push('render'); return { promise: Promise.resolve(), cancel() {} }; }, cleanup() { pageEvents.push('cleanup'); } };
      }
      }) };
    },
  };
  const source = fs.readFileSync('docs/documents/pdf-reader.js', 'utf8').replace(/import\('https:[^']+'\)/, 'Promise.resolve(mockLibrary)');
  const document = { body: new Element('body'), createElement: tag => new Element(tag), addEventListener() {}, removeEventListener() {} };
  class IntersectionObserver { observe() {} disconnect() {} }
  const context = { IntersectionObserver, window: { devicePixelRatio: 3 }, document, mockLibrary: lib, console: { error() {} } };
  vm.runInNewContext(source, context);
  return { reader: context.window.BIPdfReader, container: new Element('div'), requested, sources, pageEvents, document, destroyed: () => destroyed };
}
test('renders the first page before cleaning up its image resources', async () => {
  const { reader, container, pageEvents } = setup();
  await reader.open(container, '/minutes.pdf', 'Minutes');
  assert.deepEqual(pageEvents, ['render', 'cleanup']);
});
test('annual minutes render the requested page with on-demand byte ranges', async () => {
  const { reader, container, requested, sources } = setup();
  await reader.open(container, 'https://documents.beaumontintelligence.com/official-documents/2015/2015-council-minutes.pdf', '2015 minutes', { startPage: 187 });
  assert.equal(sources[0].disableStream, true);
  assert.equal(sources[0].disableAutoFetch, true);
  assert.equal(sources[0].wasmUrl, 'https://cdn.jsdelivr.net/npm/pdfjs-dist@6.2.108/wasm/');
  assert.deepEqual(requested, [187]);
});
test('August 17 packet maps original appendix pages to archived viewer segments', async () => {
  const { reader, container, requested, sources } = setup();
  await reader.open(container, 'https://documents.beaumontintelligence.com/records/agenda-packets/2021-intake/2021-08-17-agenda-packet.pdf?v=20261229', 'Appendix A', { startPage: 342, endPage: 349 });
  assert.match(sources[0].url, /2021-08-17\/viewer-segments\/pages-0301-0400\.pdf$/);
  assert.deepEqual(requested, [42]);
  const slots = container.querySelectorAll('div').filter(element => element.className === 'pdf-reader-page');
  assert.equal(slots.length, 8);
  assert.equal(slots[0].dataset.page, 342);
  assert.equal(slots[7].dataset.page, 349);
});
test('creates continuous page slots within the requested policy range', async () => {
  const { reader, container, requested } = setup();
  await reader.open(container, '/policy.pdf', 'Policy', { startPage: 400, endPage: 410 });
  assert.deepEqual(requested, [400]);
  const slots = container.querySelectorAll('div').filter(element => element.className === 'pdf-reader-page');
  assert.equal(slots.length, 11);
  assert.equal(slots[0].dataset.page, 400);
  assert.equal(slots[10].dataset.page, 410);
  assert.equal(container.querySelectorAll('button').length, 0);
  assert.equal(container.querySelectorAll('a').length, 0);
});

test('viewer zoom enlarges pages and fit restores the original width', async () => {
  const { reader, container } = setup();
  await reader.open(container, '/plan.pdf', 'Plan', { startPage: 47, endPage: 47, zoom: true });
  const buttons = container.querySelectorAll('button');
  const slot = container.querySelectorAll('div').find(element => element.className === 'pdf-reader-page');
  assert.equal(buttons[0].attrs['aria-label'], 'Zoom out');
  assert.equal(buttons[0].disabled, true);
  buttons[1].events.click();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(slot.style.width, '504px');
  assert.equal(buttons[0].disabled, false);
  assert.equal(slot.querySelector('canvas').attrs['aria-label'], 'Plan, page 47 of 1000');
  buttons[2].events.click();
  await new Promise(resolve => setImmediate(resolve));
  assert.equal(slot.style.width, '');
  assert.equal(buttons[0].disabled, true);
});

test('blocked PDF retains an actionable original link and clears busy state', async () => {
  const { reader, container } = setup(true);
  await reader.open(container, 'https://example.org/report.pdf', 'Report');
  assert.equal(container.querySelectorAll('a')[0].href, 'https://example.org/report.pdf');
  assert.equal(container.querySelectorAll('a')[0].hidden, false);
  assert.match(container.querySelectorAll('p')[0].textContent, /Inline viewing is unavailable/);
  assert.equal(container.attrs['aria-busy'], undefined);
});
test('close releases the PDF session', async () => {
  const { reader, container, destroyed } = setup();
  await reader.open(container, '/report.pdf', 'Report');
  reader.clear(container);
  assert.equal(destroyed(), 1);
  assert.equal(container.children.length, 0);
});

test('switching documents reuses the reader without creating nested dialogs', async () => {
  const { reader, container, document, destroyed } = setup();
  await reader.open(container, '/minutes.pdf', 'Minutes');
  await reader.open(container, '/report.pdf', 'Report');
  assert.equal(destroyed(), 1);
  assert.equal(document.body.children.length, 0);
  assert.equal(container.querySelectorAll('a').length, 0);
  assert.equal(container.querySelectorAll('button').length, 0);
});

test('blocked archive PDFs do not expose a download route', async () => {
  const { reader, container } = setup(true);
  await reader.open(container, 'https://documents.beaumontintelligence.com/minutes.pdf', 'Minutes');
  assert.equal(container.querySelectorAll('a').length, 0);
  assert.match(container.querySelectorAll('p')[0].textContent, /Reload this page/);
});

test('archived Word minutes render as readable text in the document viewer', async () => {
  const records = JSON.parse(fs.readFileSync('docs/documents/word-minutes.json', 'utf8'));
  const source = '../official-documents/2026-10-20/council-minutes.docx';
  const location = new URL('https://beaumontintelligence.com/documents/viewer.html?url=' + encodeURIComponent(source));
  const elements = new Map();
  const document = {
    querySelector(selector) {
      if (!elements.has(selector)) elements.set(selector, new Element('div'));
      return elements.get(selector);
    },
    createElement: tag => new Element(tag),
    addEventListener() {},
  };
  const panel = document.querySelector('#pdf-viewer');
  vm.runInNewContext(fs.readFileSync('docs/documents/viewer.js', 'utf8'), {
    document, URL, URLSearchParams,
    window: { location, addEventListener() {}, BIPdfReader: { clear: el => el.replaceChildren(), open: () => assert.fail('Word was sent to PDF.js') } },
    MutationObserver: class { observe() {} },
    fetch: async url => {
      assert.equal(url, 'word-minutes.json');
      return { ok: true, json: async () => records };
    },
  });
  await new Promise(resolve => setImmediate(resolve));
  const article = panel.children[0];
  assert.equal(article.className, 'word-minutes');
  assert.match(article.children[1].textContent, /October 20, 2026/);
  assert.equal(panel.querySelectorAll('a').length, 0);
});

for (const [date, item, expectedRange, explicitAgendaDate, pageSuffix] of [
  ['2015-08-26', '2.a', [2, 102], true, ''],
  ['2015-10-06', '4.b', [28, 31], true, '-sources'],
  ['2021-06-01', '1', [9, 25], true],
  ['2024-11-05', 'G.1', [1, undefined], true],
  ['2025-08-26', 'C.1', [3, 8], true],
  ['2022-01-04', '5', [1, undefined]],
  ['2023-06-06', 'J.3', [314, 316]],
  ['2025-02-18', 'G.1', [9, 26]],
  ['2025-04-01', 'G.1', [1, undefined]],
  ['2026-11-17', 'J.2', [1, undefined]],
  ['2026-12-01', 'G.2', [157, 162]],
  ['2026-12-15', 'I.3', [968, 970]],
]) {
  test(`${date} viewer opens the selected document and switches to another attachment`, async () => {
    const scriptPath = `../briefings/${date}-sources.js`;
    const agendaScript = fs.readFileSync(`docs/${scriptPath.slice(3)}`, 'utf8');
    const catalog = { window: {} };
    vm.runInNewContext(agendaScript, catalog);
    const documents = Array.from(Object.values(catalog.window)[0]).filter(source => source.item === item);
    const [selected, ...related] = pageSuffix === '-sources' ? documents.slice().reverse() : documents;
    let location = new URL('https://beaumontintelligence.com/documents/viewer.html');
    location.searchParams.set('url', selected.archiveUrl);
    location.searchParams.set('title', selected.title);
    if (explicitAgendaDate) location.searchParams.set('agendaDate', date);
    if (pageSuffix !== undefined) {
      const markup = fs.readFileSync(`docs/briefings/${date}${pageSuffix}.html`, 'utf8');
      const links = Array.from(markup.matchAll(/href="([^"]*viewer\.html\?[^"]+)"/g),
        ([, href]) => new URL(href.replaceAll('&amp;', '&'), `https://beaumontintelligence.com/briefings/${date}${pageSuffix}.html`));
      location = links.find(link => link.searchParams.get('url') === selected.archiveUrl);
      assert.ok(location, 'The page links to the selected archive document');
      assert.equal(location.searchParams.get('agendaDate'), date);
    }
    const elements = new Map();
    const opened = [];
    const document = {
      querySelector(selector) {
        if (!elements.has(selector)) elements.set(selector, new Element('div'));
        return elements.get(selector);
      },
      createElement: tag => new Element(tag),
      addEventListener() {},
      head: { append(script) {
        assert.equal(script.src, scriptPath);
        vm.runInContext(agendaScript, context);
        script.onload();
      } },
    };
    const footer = document.querySelector('#viewer-attachments');
    footer.querySelector = tag => footer.querySelectorAll(tag)[0];
    document.querySelector('.inline-pdf-panel').scrollIntoView = () => {};
    const context = vm.createContext({
      document, URL, URLSearchParams,
      window: {
        location,
        addEventListener() {},
        history: { pushState(_state, _title, url) { this.lastUrl = url; } },
        BIPdfReader: {
          clear: element => element.replaceChildren(),
          open(_container, url, title, options) {
            opened.push([url, title, options.startPage, options.endPage]);
          },
        },
      },
      MutationObserver: class { observe() {} },
    });
    vm.runInContext(fs.readFileSync('docs/documents/viewer.js', 'utf8'), context);
    await new Promise(resolve => setImmediate(resolve));
    assert.deepEqual(opened[0], [selected.archiveUrl.split('#')[0], selected.title, ...expectedRange]);
    const links = footer.querySelectorAll('a');
    assert.deepEqual(links.map(link => link.textContent), related.map(source => source.title));
    const target = links.at(-1);
    footer.events.click({ target: { closest: () => target }, preventDefault() {} });
    await new Promise(resolve => setImmediate(resolve));
    const switched = related.at(-1);
    const range = switched.archiveUrl.includes('#page=') ? [switched.packet_page_start, switched.packet_page_end] : [1, undefined];
    assert.deepEqual(opened[1], [switched.archiveUrl.split('#')[0], switched.title, ...range]);
    assert.equal(context.window.history.lastUrl.searchParams.get('url'), switched.archiveUrl);
    assert.ok(footer.querySelectorAll('a').some(link => link.textContent === selected.title));
  });
}
test('large October packet maps original pages to bounded archive segments', async () => {
  const { reader, container, requested, sources, destroyed } = setup();
  const source = 'https://documents.beaumontintelligence.com/records/agenda-packets/2022-10-18/2022-10-18-city-council-agenda-packet.pdf';
  await reader.open(container, source, 'October packet', { startPage: 1150, endPage: 1151 });
  assert.match(sources[0].url, /viewer-segments\/pages-1101-1200\.pdf$/);
  assert.equal(sources[0].disableStream, true);
  assert.deepEqual(requested, [50]);
  const slots = container.querySelectorAll('div').filter(x => x.className === 'pdf-reader-page');
  assert.equal(slots[0].dataset.page, 1150);
  assert.match(slots[0].attrs['aria-label'], /1150 of 3795/);
  reader.clear(container);
  assert.equal(destroyed(), 1);
});
test('October 4 packet maps original pages to its own archive segments', async () => {
  const { reader, container, requested, sources, destroyed } = setup();
  const source = 'https://documents.beaumontintelligence.com/records/agenda-packets/2022-10-04/2022-10-04-city-council-agenda-packet.pdf';
  await reader.open(container, source, 'October 4 packet', { startPage: 853, endPage: 853 });
  assert.match(sources[0].url, /2022-10-04\/viewer-segments\/pages-0801-0853\.pdf$/);
  assert.deepEqual(requested, [53]);
  const slots = container.querySelectorAll('div').filter(x => x.className === 'pdf-reader-page');
  assert.match(slots[0].attrs['aria-label'], /853 of 853/);
  reader.clear(container);
  assert.equal(destroyed(), 1);
});
