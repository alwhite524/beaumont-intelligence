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

    def test_oak_valley_status_latest_first_and_before_topic_navigation(self):
        html = (DOCS / 'oak-valley-village.html').read_text(encoding='utf-8')
        self.assertLess(html.index('Where things stand'), html.index('Explore the project'))
        self.assertLess(html.index('November 24, 2026 · Developer update'),
                        html.index('September 30, 2026 · Developer’s progress snapshot'))
        self.assertLess(html.index('September 30, 2026 · Developer’s progress snapshot'),
                        html.index('August 4, 2026 · Construction milestone'))

    def test_topic_specific_content_precedes_repeated_updates(self):
        pages = [
            ('police-history.html', 'Police history', 'id="station-status"'),
            ('police-operations.html', 'Major technology actions', 'id="station-status"'),
            ('police-staffing.html', 'Police positions expanded', 'id="station-status"'),
            ('police-evidence.html', 'Axon technology agreement action', 'id="station-status"'),
            ('budget-funding.html', 'Funding records by purpose', 'id="recent-authorizations"'),
            ('budget-questions.html', 'Does an adopted budget show what was spent?', 'id="recent-authorizations"'),
            ('budget-evidence.html', 'Budgets and audited results', 'id="recent-authorizations"'),
            ('downtown-revitalization-history.html', 'Downtown history', 'id="current-actions"'),
            ('downtown-revitalization-plan.html', 'Gateways and identity', 'id="current-actions"'),
            ('downtown-revitalization-questions.html', 'Has the downtown project been approved?', 'id="current-actions"'),
            ('downtown-revitalization-evidence.html', 'plan adoption', 'id="current-actions"'),
        ]
        for page, subject, update in pages:
            html = (DOCS / page).read_text(encoding='utf-8')
            with self.subTest(page=page):
                self.assertLess(html.index(subject), html.index(update))

    def test_project_key_records_are_newest_first(self):
        pages = {
            'short-term-rentals.html': ['November 17, 2026', 'October 20, 2026'],
            'beaumont-pointe.html': ['September 2025 · Annexation finalized', 'June 4, 2024', 'Planning record'],
            'beaumont-transit-yard.html': ['August 18, 2026', 'July 21, 2026', 'July 2024 to June 2025'],
            'mesa-lift-station.html': ['October 6, 2026', 'October 15, 2024', 'October 17, 2023', 'January 17, 2023', 'February 15, 2022'],
            'fire-station-106.html': ['June 17, 2025', 'April 2024', 'March 1, 2022'],
        }
        for page, labels in pages.items():
            text = (DOCS / page).read_text(encoding='utf-8')
            section = re.search(r'<section\b[^>]*aria-labelledby="record-heading"[^>]*>.*?</section>', text, re.S)[0]
            with self.subTest(page=page):
                positions = [section.index(label) for label in labels]
                self.assertEqual(positions, sorted(positions))
                self.assertIn('newest first', section)

    def test_center_breadcrumb_labels_match_directory(self):
        directory = (DOCS / 'intelligence-centers.html').read_text(encoding='utf-8')
        for page, name in [('beaumont-pointe.html', 'Growth &amp; Development'),
                           ('cherry-festival.html', 'Parks &amp; Recreation'),
                           ('beaumont-transit-yard.html', 'Streets &amp; Transportation')]:
            with self.subTest(page=page):
                self.assertIn(name, directory)
                self.assertIn(name, (DOCS / page).read_text(encoding='utf-8'))

    def test_finance_records_start_with_core_sources(self):
        html = (DOCS / 'budget-records.html').read_text(encoding='utf-8')
        self.assertLess(html.index('id="core-documents"'), html.index('id="recent-authorizations"'))
        section = re.search(r'<section\b[^>]*id="recent-actions"[^>]*>.*?</section>', html, re.S)[0]
        labels = ['August 4 · G.13', 'July 21 · I.3', 'July 21 · J.1', 'June 16 · I.1']
        positions = [section.index(label) for label in labels]
        self.assertEqual(positions, sorted(positions))

    def test_center_topic_navigation_shows_direct_links(self):
        expected = {
            'animal-control': ['operations', 'contracts', 'municipal-code', 'sheltering', 'performance'],
            'potrero-interchange': ['design', 'construction', 'impact'],
            'pennsylvania-grade-separation': ['design', 'delivery', 'schedule'],
        }
        checked = 0
        for prefix, topics in expected.items():
            for path in DOCS.glob(prefix + '*.html'):
                html = path.read_text(encoding='utf-8')
                nav = re.search(r'<nav\b[^>]*center-nav-direct[^>]*>.*?</nav>', html, re.S)
                if not nav:
                    continue
                with self.subTest(page=path.name):
                    self.assertNotIn('<select', nav[0])
                    for topic in topics:
                        self.assertIn(f'href="{prefix}-{topic}.html"', nav[0])
                    self.assertIn(f'href="{path.name}"', nav[0])
                    self.assertEqual(nav[0].count('aria-current="page"'), 1)
                checked += 1
        self.assertEqual(checked, 27)

    def test_previous_next_follows_topic_navigation(self):
        sequences = {
            'stewart-park': ['stewart-park', 'stewart-park-history', 'stewart-park-features', 'stewart-park-funding', 'stewart-park-council-actions', 'stewart-park-questions', 'stewart-park-evidence'],
            'animal-control': ['animal-control', 'animal-control-history', 'animal-control-operations', 'animal-control-contracts', 'animal-control-municipal-code', 'animal-control-sheltering', 'animal-control-performance', 'animal-control-budget-staffing', 'animal-control-evidence'],
            'potrero-interchange': ['potrero-interchange', 'potrero-interchange-history', 'potrero-interchange-design', 'potrero-interchange-construction', 'potrero-interchange-impact', 'potrero-interchange-funding', 'potrero-interchange-council-actions', 'potrero-interchange-questions', 'potrero-interchange-evidence'],
            'pennsylvania-grade-separation': ['pennsylvania-grade-separation', 'pennsylvania-grade-separation-history', 'pennsylvania-grade-separation-design', 'pennsylvania-grade-separation-delivery', 'pennsylvania-grade-separation-schedule', 'pennsylvania-grade-separation-funding', 'pennsylvania-grade-separation-council-actions', 'pennsylvania-grade-separation-questions', 'pennsylvania-grade-separation-evidence'],
        }
        for sequence in sequences.values():
            for i, name in enumerate(sequence):
                html = (DOCS / f'{name}.html').read_text(encoding='utf-8')
                nav = re.search(r'<nav\b[^>]*class="page-nav"[^>]*>.*?</nav>', html, re.S)[0]
                links = re.findall(r'href="([^"]+)"', nav)
                before = f'{sequence[i - 1]}.html' if i else 'intelligence-centers.html'
                after = f'{sequence[i + 1]}.html' if i + 1 < len(sequence) else 'intelligence-centers.html'
                with self.subTest(page=name):
                    self.assertEqual(links, [before, after])

    def test_utilities_historical_records_follow_current_and_run_newest_first(self):
        pages = {
            'wastewater-treatment-plant-improvements.html': [
                'id="record-heading"', 'More historical Council records',
                'id="council-2022-12-06-f-3"', 'id="2022-laboratory-contract-extension"',
                'id="2022-council-change-orders"', 'id="july-2021-wastewater-workshop"',
                'id="april-2021-change-order"', 'id="council-2018-04-17"'],
            'mesa-lift-station.html': [
                'id="record-heading"', 'More Council records',
                'id="2025-water-service-agreement"', 'id="2022-mesa-design-amendment"'],
        }
        for page, labels in pages.items():
            html = (DOCS / page).read_text(encoding='utf-8')
            with self.subTest(page=page):
                positions = [html.index(label) for label in labels]
                self.assertEqual(positions, sorted(positions))

    def test_police_question_topics_before_station_detail(self):
        html = (DOCS / 'police-questions.html').read_text(encoding='utf-8')
        self.assertLess(html.index('Questions about Beaumont PD technology?'), html.index('id="station-status"'))
        self.assertLess(html.index('Research still being developed'), html.index('id="station-status"'))

    def test_directory_jump_links_target_topic_areas(self):
        html = (DOCS / 'intelligence-centers.html').read_text(encoding='utf-8')
        nav = re.search(r'<nav class="topic-jumps".*?</nav>', html, re.S)[0]
        expected = ['public-works-mobility', 'public-safety', 'growth-community-development',
                    'economic-development', 'parks-community-services', 'finance-government',
                    'utilities-environment']
        self.assertEqual(re.findall(r'href="#([^"]+)"', nav), expected)
        for target in expected:
            self.assertIn(f'id="{target}"', html)

    def test_center_breadcrumbs_link_to_the_relevant_topic_area(self):
        pages = {
            'animal-control-history.html': 'public-safety',
            'police-staffing.html': 'public-safety',
            'potrero-interchange-design.html': 'public-works-mobility',
            'pennsylvania-grade-separation.html': 'public-works-mobility',
            'stewart-park-features.html': 'parks-community-services',
            'downtown-revitalization-history.html': 'economic-development',
            'budget-records.html': 'finance-government',
        }
        for page, area in pages.items():
            html = (DOCS / page).read_text(encoding='utf-8')
            breadcrumb = re.search(r'<nav\b[^>]*class="breadcrumbs"[^>]*>.*?</nav>', html, re.S)[0]
            with self.subTest(page=page):
                self.assertEqual(breadcrumb.count('intelligence-centers.html#' + area), 1)
                self.assertLess(breadcrumb.index('index.html'), breadcrumb.index('intelligence-centers.html#' + area))

    def test_finance_recent_actions_newest_first(self):
        for page in ['records', 'funding', 'council-actions', 'evidence', 'questions']:
            html = (DOCS / f'budget-{page}.html').read_text(encoding='utf-8')
            block = re.search(r'<!-- recent-authorizations:start -->.*?<!-- recent-authorizations:end -->', html, re.S)[0]
            with self.subTest(page=page):
                self.assertLess(block.index('October 20:'), block.index('October 6:'))
                self.assertLess(block.index('October 6:'), block.index('September 15:'))


if __name__ == '__main__':
    unittest.main()
