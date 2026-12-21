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
EXCEPTIONS = {"2024-03-20", "2024-06-04", "2024-12-09"}


class BriefingLinks(unittest.TestCase):
    def test_2024_briefing_highlights(self):
        self.assertEqual(len(BRIEFINGS), 23)
        for path in BRIEFINGS:
            with self.subTest(date=path.stem):
                date = path.stem
                source = path.read_text(encoding="utf-8")
                self.assertIn('id="meeting-summary"', source)
                self.assertIn(f'href="{date}-sources.html"', source)
                self.assertNotRegex(source, r'href="[^"]*(?:council-minutes\.pdf|special-meeting-minutes\.pdf)')
                self.assertNotRegex(source, r'href="[^"]*-sources\.html#')
                ids = re.findall(r'\bid="([^"]+)"', source)
                self.assertEqual(len(ids), len(set(ids)))
                cards = re.findall(
                    r'<(article|div) class="(?:card briefing-item|consent-item)" id="([^"]+)"[^>]*>(.*?)</\1>',
                    source, re.S,
                )
                self.assertGreater(len(cards), 0)
                self.assertLessEqual(len(cards), 11)
                catalog = ROOT / f"{date}-sources.js"
                records = []
                if catalog.exists():
                    text = catalog.read_text(encoding="utf-8")
                    records = json.loads(text[text.index("["):text.rindex("]")+1])
                for _, key, body in cards:
                    self.assertRegex(body, r'<h3>.+?</h3><p>.+?</p>')
                    urls = re.findall(r'href="(\.\./documents/viewer\.html\?[^"]+)"', body)
                    if date == "2024-12-09":
                        self.assertIn("staff report not archived", body)
                        self.assertEqual(urls, [])
                        continue
                    if date in EXCEPTIONS:
                        self.assertEqual(urls, [])
                        self.assertIn("staff report" if date == "2024-03-20" else "Staff-report", body)
                        continue
                    self.assertEqual(len(urls), 1, (date, key))
                    params = parse_qs(urlsplit(html.unescape(urls[0])).query)
                    self.assertEqual(params["agendaDate"], [date])
                    self.assertEqual(params["returnUrl"], [f"../briefings/{date}.html#{key}"])
                    item_records = [r for r in records if r["item"].lower().replace(".", "-") == key]
                    self.assertTrue(item_records, (date, key))
                    staff = next((r for r in item_records if re.search(r"staff.report", r["title"], re.I)), item_records[0])
                    self.assertEqual(params["url"], [staff.get("archiveUrl") or staff.get("officialUrl")])
                    self.assertEqual(params["title"], [staff["title"]])


if __name__ == "__main__":
    unittest.main()
