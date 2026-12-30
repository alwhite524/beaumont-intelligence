"""Check source identity and publication safeguards for supplied transcripts."""
import importlib.util
import json
import sys
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]
TRANSCRIPTS = ROOT / "docs/transcripts"


class SuppliedTranscriptsTest(unittest.TestCase):
    def test_corrected_names_preserve_supplied_text(self):
        pairs = [
            ("2021-07-20-workshop-transcript.txt", "2021-07-20-city-council-transcript.txt", "lOAkXg9ruvk"),
            ("2021-09-20-city-council-transcript.txt", "2021-09-21-city-council-transcript.txt", "hWXJxZzdk0k"),
            ("2021-10-05-city-council-transaction.txt", "2021-10-05-city-council-transcript.txt", "WeymU2NcxJo"),
        ]
        for original, dated, video in pairs:
            with self.subTest(file=dated):
                source = (TRANSCRIPTS / original).read_text(encoding="utf-8")
                result = (TRANSCRIPTS / dated).read_text(encoding="utf-8")
                self.assertTrue(result.endswith(source))
                self.assertIn(video, result)
                self.assertIn("Uncorrected", result)

    def test_unreviewed_and_misdated_intake_is_not_listed(self):
        sys.path.insert(0, str(ROOT / "scripts"))
        try:
            spec = importlib.util.spec_from_file_location("council_sources", ROOT / "scripts/build_council_meeting_sources.py")
            module = importlib.util.module_from_spec(spec)
            spec.loader.exec_module(module)
            self.assertFalse(module.transcript_ready(TRANSCRIPTS / "2021-09-20-city-council-transcript.txt"))
            for day in ("2021-09-07", "2021-09-21", "2021-10-05"):
                self.assertFalse(module.transcript_ready(TRANSCRIPTS / f"{day}-city-council-transcript.txt"))
            self.assertTrue(module.transcript_ready(TRANSCRIPTS / "2021-07-20-city-council-transcript.txt"))
        finally:
            sys.path.pop(0)

    def test_july_reader_and_card_use_the_regular_meeting(self):
        catalog = (ROOT / "docs/council-meeting-sources.js").read_text(encoding="utf-8").splitlines()[0]
        records = json.loads(catalog.removeprefix("window.BI_COUNCIL_MEETING_SOURCES=").rstrip(";"))
        july = next(record for record in records if record["date"] == "2021-07-20")
        self.assertEqual(july["transcript"], "transcripts/reader.html?date=2021-07-20")
        self.assertEqual(july["videoScope"], "coverage-unverified")
        for suffix in ("", "-sources"):
            page = (ROOT / f"docs/briefings/2021-07-20{suffix}.html").read_text(encoding="utf-8")
            self.assertIn("Read transcript", page)
            self.assertIn("complete video coverage and item-specific timestamps have not been independently verified", page)

    def test_september_draft_keeps_unverified_details_out_of_outcomes(self):
        data = ROOT / "data/council"
        draft = json.loads((data / "2021-09-07-draft-review.json").read_text(encoding="utf-8"))
        bookmarks = json.loads((data / "2021-09-07-portal-bookmark-leads.json").read_text(encoding="utf-8"))
        self.assertIn("not published", draft["status"])
        self.assertIn("Unverified", bookmarks["status"])
        self.assertEqual(len(bookmarks["items"]), 24)
        items = {item["item"]: item for item in draft["items"]}
        self.assertEqual(items["20"]["portalPacketPage"], 718)
        for number in ("13", "16", "17", "19"):
            self.assertIn("do not state its result", items[number]["minutesSummary"])
        self.assertFalse(any("timestamp" in item for item in draft["items"]))
        police = (ROOT / "docs/police-operations.html").read_text(encoding="utf-8")
        wastewater = (ROOT / "docs/wastewater-treatment-plant-improvements.html").read_text(encoding="utf-8")
        self.assertIn("september-2021-radio-lease", police)
        self.assertIn("$1,092,137.60", police)
        self.assertIn("september-2021-change-order", wastewater)
        self.assertIn("$113,100.05", wastewater)


if __name__ == "__main__":
    unittest.main()
