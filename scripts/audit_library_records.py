"""Index supplemental documents from the Finance Center audit cards."""

import re
from html import unescape
from urllib.parse import parse_qs, urlsplit


def index_audit_attachments(records, audits_page):
    archive = audits_page.split('id="audit-archive"', 1)[1].split('</details>', 1)[0]
    by_url = {record["url"]: record for record in records}
    for card in re.findall(r"<article>(.*?)</article>", archive, re.S):
        fiscal_year = re.search(r"<h3>FY ([\d–]+)</h3>", card)[1]
        for href, label in re.findall(r'<a class="btn small secondary" href="([^"]+)">([^<]+)</a>', card):
            params = parse_qs(urlsplit(unescape(href)).query)
            url = params["url"][0]
            if "page" in params:
                url += "#page=" + params["page"][0]
            title = f"FY {fiscal_year} {label}"
            terms = f"{title} fiscal year {fiscal_year.replace('–', '-')} financial audit"
            if label == "Auditor communication":
                terms += " SAS 114 SAS114"
            if url in by_url:
                record = by_url[url]
                record["body"] = f"{record['body']} {terms}"
            else:
                record = {"title": title, "url": url, "date": "", "item": "",
                          "topic": "money", "type": "Financial audit", "body": terms}
                records.append(record)
                by_url[url] = record
