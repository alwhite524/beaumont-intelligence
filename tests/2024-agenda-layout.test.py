"""Verify the 2024 agenda cards against their existing attachment inventories."""
import json
import re
import unittest
from html import unescape
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

BRIEFINGS = Path(__file__).resolve().parents[1] / 'docs' / 'briefings'
ROW = re.compile(r'<details class="agenda-record"[^>]*>.*?</details>', re.S)


class AgendaLayout(unittest.TestCase):
    def test_attachment_links_and_labels(self):
        checked = 0
        for page in sorted(BRIEFINGS.glob('2024-*-sources.html')):
            with self.subTest(page=page.name):
                html = page.read_text(encoding='utf-8')
                self.assertNotRegex(html, r'<p class="source-note">Packet pages')
                source = page.with_suffix('.js')
                if not source.exists():
                    continue
                catalog = json.loads(source.read_text(encoding='utf-8').partition('=')[2].strip().rstrip(';'))
                if 'const DATA=' in html:
                    # The December-model renderer creates the rows at runtime.
                    # Its actual rendered output is exercised in the Node layout test.
                    self.assertTrue(catalog)
                    self.assertIn('files.map(d=>', html)
                    self.assertIn('data-url=', html)
                    self.assertIn('agendaDate=', html)
                    checked += len(catalog)
                    continue
                if 'backfilled-agendas.js' in html:
                    self.assertTrue(catalog)
                    self.assertIn('agendaDate: date', (BRIEFINGS / 'backfilled-agendas.js').read_text())
                    checked += len(catalog)
                    continue
                expected = {(str(d['item']), d.get('archiveUrl') or d.get('officialUrl')) for d in catalog}
                found = set()
                for row in ROW.findall(html):
                    item = unescape(re.search(r'class="agenda-number">([^<]+)', row)[1])
                    urls = [unescape(x) for x in re.findall(r'data-document-url="([^"]+)"', row)]
                    for href in re.findall(r'<a class="btn small" href="([^"]+)"[^>]*>View document</a>', row):
                        urls.extend(parse_qs(urlsplit(unescape(href)).query).get('url', []))
                    found.update((item, url) for url in urls)
                self.assertEqual(expected, found)
                checked += len(catalog)
        self.assertGreaterEqual(checked, 706)

    def test_february_20_fire_squad(self):
        page = (BRIEFINGS / '2024-02-20-sources.html').read_text(encoding='utf-8')
        row = next(r for r in ROW.findall(page) if 'id="item-j-2"' in r)
        self.assertIn('Fire squad replacement staff report', row)
        self.assertIn('Vehicle quote and procurement records', row)
        self.assertEqual(row.count('>View document</a>'), 2)
        self.assertIn('View official minutes', row)
        self.assertIn('4–0', row)

if __name__ == '__main__':
    unittest.main()
