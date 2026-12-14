"""Index documents from the Finance Center audit cards."""

import re
from html import unescape
from urllib.parse import parse_qs, urlsplit


def index_audit_attachments(records, audits_page):
    archive = audits_page.split('id="audit-archive"', 1)[1].split('</details>', 1)[0]
    briefing = re.search(r'<details[^>]+id="fy\d+-audit"[^>]*>(.*?)</details>', audits_page, re.S)[1]
    by_url = {record["url"]: record for record in records}
    for card in [briefing, *re.findall(r"<article>(.*?)</article>", archive, re.S)]:
        fiscal_year = re.search(r"<(?:summary|h3)>FY ([\d–]+)", card)[1]
        item_match = re.search(r"\bItem ([A-Z]\.\d+)\b", card)
        item = item_match[1] if item_match else ""
        for href, label in re.findall(
            r'<a (?:class="btn (?:small )?secondary" )?href="([^"]+)">'
            r'(Auditor communication|Internal control report|FY \d{4} ACFR|Staff report|Auditor’s opinion|View Attachment D as posted)</a>',
            card,
        ):
            params = parse_qs(urlsplit(unescape(href)).query)
            url = params["url"][0]
            if "page" in params:
                url += "#page=" + params["page"][0]
            is_acfr = label.endswith(" ACFR")
            document_name = {
                "Staff report": "Audit staff report",
                "View Attachment D as posted": "Attachment D (Management Representation Letter)",
            }.get(label, "Annual Comprehensive Financial Report" if is_acfr else label)
            title = f"FY {fiscal_year} {document_name}"
            terms = f"{title} fiscal year {fiscal_year.replace('–', '-')} financial audit"
            if is_acfr:
                terms += " ACFR"
            if label == "Auditor communication":
                terms += " SAS 114 SAS114"
            if url in by_url:
                record = by_url[url]
                if terms not in record["body"]:
                    record["body"] = f"{record['body']} {terms}"
            else:
                date_match = re.search(r"/agenda-packets/(\d{4}-\d{2}-\d{2})/", url)
                record = {"title": title, "url": url, "date": date_match[1] if date_match else "", "item": item,
                          "topic": "money", "type": "Financial audit", "body": terms}
                records.append(record)
                by_url[url] = record
