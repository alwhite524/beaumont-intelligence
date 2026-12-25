"""Check archived briefing highlights and their exact item-level viewer destinations."""
import html
import json
import re
import unittest
from pathlib import Path
from urllib.parse import parse_qs, urlsplit

ROOT = Path(__file__).resolve().parents[1] / "docs" / "briefings"
BRIEFINGS = sorted(ROOT.glob("2024-??-??.html"))
# These dates do not have a staff-report-level attachment catalog.
EXCEPTIONS = {"2024-03-20", "2024-06-04"}


class BriefingLinks(unittest.TestCase):
    def test_2024_briefing_highlights(self):
        self.assertGreaterEqual(len(BRIEFINGS), 24)
        for path in BRIEFINGS:
            with self.subTest(date=path.stem):
                date = path.stem
                source = path.read_text(encoding="utf-8")
                self.assertIn('id="meeting-summary"', source)
                self.assertIn(f'href="{date}-sources.html"', source)
                self.assertNotRegex(source, r'href="[^"]*-sources\.html#')
                ids = re.findall(r'\bid="([^"]+)"', source)
                self.assertEqual(len(ids), len(set(ids)))
                cards = re.findall(
                    r'<(article|div) class="(?:card briefing-item|consent-item)" id="([^"]+)"[^>]*>(.*?)</\1>',
                    source, re.S,
                )
                self.assertGreater(len(cards), 0)
                catalog = ROOT / f"{date}-sources.js"
                records = []
                if catalog.exists():
                    text = catalog.read_text(encoding="utf-8")
                    records = json.loads(text[text.index("["):text.rindex("]")+1])
                for _, key, body in cards:
                    self.assertRegex(body, r'<h3>.+?</h3>\s*<p(?:\s[^>]*)?>.+?</p>')
                    urls = re.findall(r'href="(\.\./documents/viewer\.html\?[^"]+)"', body)
                    if date in EXCEPTIONS:
                        self.assertEqual(urls, [])
                        self.assertIn("staff report" if date == "2024-03-20" else "Staff-report", body)
                        continue
                    self.assertGreaterEqual(len(urls), 1, (date, key))
                    item_records = [r for r in records if r["item"].lower().replace(".", "-") == key]
                    linked = []
                    for url in urls:
                        params = parse_qs(urlsplit(html.unescape(url)).query)
                        self.assertEqual(params["returnUrl"], [f"../briefings/{date}.html#{key}"])
                        source_url = params["url"][0]
                        if "council-minutes.pdf" not in source_url:
                            self.assertEqual(params.get("agendaDate"), [date], (date, key, source_url))
                        if params.get("page") and "#page=" not in source_url:
                            source_url += "#page=" + params["page"][0]
                        record = next((r for r in item_records if (r.get("archiveUrl") or r.get("officialUrl")) == source_url), None)
                        if record:
                            self.assertEqual(params.get("title"), [record["title"]], (date, key, source_url))
                        elif date != "2024-12-09" and "council-minutes.pdf" not in source_url:
                            self.fail(f"{date} {key}: document does not belong to this item: {source_url}")
                        linked.append(source_url)
                    if date == "2024-12-09":
                        starts = {"d-1": (4, 6, 9), "d-2": (39, 42)}[key]
                        for start in starts:
                            self.assertTrue(any(url.endswith(f"#page={start}") for url in linked), (date, key, start))
                    else:
                        self.assertTrue(item_records, (date, key))
                        self.assertTrue(any((r.get("archiveUrl") or r.get("officialUrl")) in linked for r in item_records), (date, key))


if __name__ == "__main__":
    unittest.main()
