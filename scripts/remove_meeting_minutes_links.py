"""Keep direct minutes links on the Council Minutes archive, outside meeting views."""

import argparse
import json
import re
from html import unescape
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import parse_qs, unquote, urlsplit


DOCS = Path(__file__).resolve().parents[1] / "docs"
CONTROL = re.compile(r"<(a|button)\b[^>]*>.*?</\1\s*>", re.I | re.S)
MINUTES = re.compile(r"(?<![a-z])minutes(?![a-z])", re.I)


class ControlAttributes(HTMLParser):
    def __init__(self, markup):
        super().__init__()
        self.attrs = {}
        self.feed(markup)

    def handle_starttag(self, tag, attrs):
        if tag in {"a", "button"}:
            self.attrs = dict(attrs)


def points_to_minutes(markup):
    attrs = ControlAttributes(markup).attrs
    if "data-minutes-page" in attrs:
        return True
    destination = next((attrs.get(key) for key in
                        ("href", "data-document", "data-document-url", "data-url", "data-pdf")
                        if attrs.get(key)), "")
    if not destination or destination.startswith("#"):
        return False
    target = urlsplit(destination)
    if target.hostname in {"youtube.com", "www.youtube.com", "youtu.be", "www.youtube-nocookie.com"}:
        return False
    if target.path.endswith(("council-minutes.html", "council-minutes")):
        return False
    query = parse_qs(target.query)
    document = urlsplit(query.get("url", [destination])[0])
    if "url" not in query and target.path.endswith((".html", ".htm")):
        return False
    title = " ".join(str(value) for value in [
        attrs.get("aria-label", ""), attrs.get("data-title", ""), *query.get("title", []),
        unescape(re.sub(r"<[^>]+>", " ", markup)),
    ])
    return bool(MINUTES.search(unquote(document.path)) or MINUTES.search(title))


def without_minutes_links(html):
    def remove_control(match):
        if not points_to_minutes(match[0]):
            return match[0]
        # Leave neutral document names as text when they are part of a sentence.
        if match[1].lower() == "a":
            text = re.sub(r"^<a\b[^>]*>|</a\s*>$", "", match[0], flags=re.I)
            if not re.match(r"\s*(?:view|open|download|read)\b", text, re.I):
                return text
        return ""

    cleaned = CONTROL.sub(remove_control, html)
    if cleaned != html:
        cleaned = re.sub(r'<(?:p|li)>\s*</(?:p|li)>', '', cleaned)
        cleaned = re.sub(r'<div class="record-actions">\s*</div>', '', cleaned)
        cleaned = cleaned.replace(" or the exact minutes page", "")
        cleaned = cleaned.replace("open its official minutes page or the meeting recording",
                                  "open the meeting recording")
    return cleaned


def meeting_pages():
    catalog = (DOCS / "council-meeting-sources.js").read_text(encoding="utf-8")
    meetings = json.loads(catalog.splitlines()[0].removeprefix("window.BI_COUNCIL_MEETING_SOURCES=").rstrip(";"))
    pages = {DOCS / meeting[key] for meeting in meetings
             for key in ("interactiveAgenda", "briefing") if meeting.get(key)}
    pages.update(path for path in (DOCS / "briefings").glob("????-??-??*.html")
                 if re.fullmatch(r"\d{4}-\d{2}-\d{2}(?:-[\w-]+)?", path.stem))
    return sorted(pages)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="Fail if a meeting view contains minutes links.")
    args = parser.parse_args()
    changed = []
    pages = meeting_pages()
    for path in pages:
        html = path.read_bytes().decode("utf-8")
        cleaned = without_minutes_links(html)
        if cleaned != html:
            changed.append(path.relative_to(DOCS).as_posix())
            if not args.check:
                path.write_bytes(cleaned.encode("utf-8"))
    if args.check and changed:
        raise SystemExit("Direct minutes links in: " + ", ".join(changed))
    print(f"Checked {len(pages)} meeting pages. Updated {len(changed)}.")


if __name__ == "__main__":
    main()
