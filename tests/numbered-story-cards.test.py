"""Prevent decorative number-only story-card badges from returning."""
from pathlib import Path
import re

ROOT = Path(__file__).resolve().parents[1]
BADGE = re.compile(
    r'<(?:article|div)\b[^>]*class=["\'][^"\']*\bstory-card\b[^"\']*["\'][^>]*>'
    r'\s*<span(?:\s[^>]*)?>\s*\d{1,2}\s*</span>',
    re.IGNORECASE,
)
files = list((ROOT / "docs").rglob("*.html"))
files += list((ROOT / "scripts").glob("build_*.py"))
violations = [str(p.relative_to(ROOT)) for p in files if BADGE.search(p.read_text(encoding="utf-8"))]
assert not violations, f"Decorative numbered story-card badges: {violations}"
print(f"Checked {len(files)} pages and generators for numbered story-card badges.")
