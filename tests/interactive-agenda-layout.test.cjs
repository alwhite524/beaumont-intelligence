const assert = require('node:assert/strict');
const fs = require('node:fs');
const test = require('node:test');
const vm = require('node:vm');

const directory = 'docs/briefings/';
const read = name => fs.readFileSync(directory + name, 'utf8');

test('each dated agenda uses the shared December 1 layout', () => {
  const names = fs.readdirSync(directory).filter(name => /^\d{4}-\d\d-\d\d-sources\.html$/.test(name));
  for (const name of names) {
    const page = read(name);
    assert.match(page, /href="archived-agenda\.css\?v=\d+"/, name);
    assert.match(page, /class="preview-banner"/, name);
    assert.match(page, /<h1>Interactive council (?:workshop )?agenda<\/h1>/i, name);
    assert.match(page, /class="agenda-toolbar"/, name);
    assert.match(page, /<dialog[^>]*class="viewer-dialog"/, name);
  }
});

for (const date of ['2025-09-02', '2024-01-16', '2024-11-05']) test(`${date}: matching an attachment keeps the rest of its agenda item available`, () => {
  const elements = new Map();
  const document = {
    querySelector(id) {
      if (!elements.has(id)) elements.set(id, {
        value: '', listeners: {},
        addEventListener(name, handler) { this.listeners[name] = handler; },
      });
      return elements.get(id);
    },
  };
  document.querySelector('#source-section').value = 'all';
  const context = vm.createContext({ window: {}, document, location: {pathname: `/briefings/${date}-sources.html`, href: `https://example.test/briefings/${date}-sources.html`} });
  vm.runInContext(read(date + '-sources.js'), context);
  const records = Object.values(context.window).find(Array.isArray);
  const report = records.find(record => records.some(other => other.item === record.item && other.title !== record.title));
  assert.ok(report);
  const related = records.filter(record => record.item === report.item);
  const page = read(date + '-sources.html');
  const script = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].find(match => match[1].includes('source-results'));
  vm.runInContext(script ? script[1] : read('backfilled-agendas.js'), context);

  const search = document.querySelector('#source-search');
  search.value = report.title;
  search.listeners.input();
  const result = document.querySelector('#source-results').innerHTML;
  for (const record of related) {
    if (page.includes('backfilled-agendas.js')) {
      assert.ok(result.includes(`data-document="${records.indexOf(record)}"`), record.title);
    } else {
      assert.ok(result.includes(record.archiveUrl), record.title);
    }
  }
});
