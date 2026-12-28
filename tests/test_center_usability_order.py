"""Check navigation and chronology for the published topic pages."""
from pathlib import Path
import re
import unittest

ROOT = Path(__file__).resolve().parents[1]
DOCS = ROOT / 'docs'


class CenterUsabilityOrderTests(unittest.TestCase):
    def test_dated_findings_newest_first(self):
        checked = 0
        for path in DOCS.glob('*.html'):
            html = path.read_text(encoding='utf-8')
            section = re.search(r'<section\b[^>]*id="recent-council-findings"[^>]*>.*?</section>', html, re.S)
            if not section:
                continue
            cards = re.findall(r'<article\b[^>]*>.*?</article>', section[0], re.S)
            dates = [re.search(r'\b20\d\d-\d\d-\d\d\b', card) for card in cards]
            if not cards or not all(dates):
                continue
            found = [date[0] for date in dates]
            with self.subTest(page=path.name):
                self.assertEqual(found, sorted(found, reverse=True))
                self.assertIn('newest first', section[0])
            checked += 1
        self.assertGreaterEqual(checked, 30)

    def test_previous_next_follows_page_sections(self):
        for path in DOCS.glob('*.html'):
            html = path.read_text(encoding='utf-8')
            main = re.search(r'<main\b.*?</main>', html, re.S)
            if not main:
                continue
            nav = re.search(r'<section\b[^>]*class="[^"]*page-nav-section[^"]*"[^>]*>.*?</section>', main[0], re.S)
            if nav:
                with self.subTest(page=path.name):
                    self.assertNotIn('<section', main[0][nav.end():])

    def test_stewart_detail_appears_before_repeated_update(self):
        for page, marker in [('history', 'id="timeline-grid"'), ('features', 'id="features-wrap"'),
                             ('funding', 'Phase estimates and programmed funding'),
                             ('questions', 'id="question-list"'), ('evidence', 'Evidence Inventory')]:
            html = (DOCS / f'stewart-park-{page}.html').read_text(encoding='utf-8')
            with self.subTest(page=page):
                self.assertLess(html.index(marker), html.index('id="current-actions"'))

    def test_publisher_keeps_findings_in_date_order(self):
        import importlib.util
        import sys
        from unittest.mock import patch
        spec = importlib.util.spec_from_file_location(
            'recent_findings', ROOT / 'scripts/build_recent_center_findings.py')
        publisher = importlib.util.module_from_spec(spec)
        with patch.object(sys, 'path', [str(ROOT / 'scripts'), *sys.path]):
            spec.loader.exec_module(publisher)
        output = publisher.render_findings('stewart-park-council-actions.html')
        cards = re.findall(r'<article\b[^>]*>.*?</article>', output, re.S)
        dates = [re.search(r'\b20\d\d-\d\d-\d\d\b', card)[0] for card in cards]
        self.assertGreater(len(dates), 1)
        self.assertEqual(dates, sorted(dates, reverse=True))
        self.assertIn('newest first', output)

    def test_finance_recent_actions_newest_first(self):
        for page in ['records', 'funding', 'council-actions', 'evidence', 'questions']:
            html = (DOCS / f'budget-{page}.html').read_text(encoding='utf-8')
            block = re.search(r'<!-- recent-authorizations:start -->.*?<!-- recent-authorizations:end -->', html, re.S)[0]
            with self.subTest(page=page):
                self.assertLess(block.index('October 20:'), block.index('October 6:'))
                self.assertLess(block.index('October 6:'), block.index('September 15:'))


if __name__ == '__main__':
    unittest.main()
