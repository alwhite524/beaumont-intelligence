"""The meeting builder keeps useful source warnings when rendering clean labels."""
import importlib.util
import shutil
import tempfile
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


class MeetingGeneratorTest(unittest.TestCase):
    def test_source_warnings_survive_clean_rendering(self):
        spec = importlib.util.spec_from_file_location(
            "meeting_builder", ROOT / "scripts/build_2023_packet_pages.py"
        )
        builder = importlib.util.module_from_spec(spec)
        spec.loader.exec_module(builder)
        dates = {
            "2023-08-15": "but contains the staff report",
            "2023-09-19": "page 1 is not present",
        }
        with tempfile.TemporaryDirectory() as temp:
            target = Path(temp)
            paths = [
                "docs/briefings/2025-04-29.html",
                "docs/briefings/2024-12-09-sources.html",
                *(f"data/council/{date}-packet-inventory.json" for date in dates),
            ]
            for name in paths:
                destination = target / name
                destination.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(ROOT / name, destination)
            builder.ROOT = target
            for date, warning in dates.items():
                with self.subTest(date=date):
                    builder.build(date)
                    agenda = (target / f"docs/briefings/{date}-sources.html").read_text(encoding="utf-8")
                    briefing = (target / f"docs/briefings/{date}.html").read_text(encoding="utf-8")
                    self.assertIn(warning, agenda)
                    self.assertIn(warning, briefing)
                    self.assertIn("A meeting recording and transcript are available.", agenda)
                    self.assertNotIn("<strong>Source coverage:</strong>", agenda)
                    self.assertNotIn("Starts on packet page", agenda)
                    self.assertNotIn("View agenda item packet · page", briefing)


if __name__ == "__main__":
    unittest.main()
