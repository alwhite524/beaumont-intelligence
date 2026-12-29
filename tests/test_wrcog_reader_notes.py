"""Keep the evidence register's display notes aligned with its source data."""
import ast
import html
import json
import re
import unittest
from pathlib import Path


ROOT = Path(__file__).resolve().parents[1]


class WrcogReaderNotesTest(unittest.TestCase):
    def test_notes_match_source_data_and_retain_limits(self):
        script = ROOT / "scripts/build_wrcog_center.py"
        tree = ast.parse(script.read_text(encoding="utf-8"))
        function = next(node for node in tree.body if isinstance(node, ast.FunctionDef) and node.name == "reader_notes")
        namespace = {}
        exec(compile(ast.Module(body=[function], type_ignores=[]), str(script), "exec"), namespace)
        simplify = namespace["reader_notes"]
        register = json.loads((ROOT / "data/budget/source-register.json").read_text(encoding="utf-8"))
        expected = {
            record["sourceId"]: simplify(record["notes"])
            for record in register["sources"]
            if "wrcog-restitution" in record.get("relatedCenters", []) and record.get("notes")
        }
        page = (ROOT / "docs/wrcog-restitution-evidence.html").read_text(encoding="utf-8")
        actual = {
            key: html.unescape(note)
            for key, note in re.findall(
                r'<article class="story-card" id="(SRC-[^"]+)">.*?'
                r'<strong>Review notes:</strong> ([^<]*)</p>',
                page,
                re.S,
            )
        }
        self.assertEqual(actual, expected)
        self.assertTrue(any("Signature lines are blank" in note for note in actual.values()))
        self.assertTrue(any("adoption dates" in note for note in actual.values()))


if __name__ == "__main__":
    unittest.main()
