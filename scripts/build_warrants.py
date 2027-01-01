#!/usr/bin/env python3
"""Build the searchable warrant index from the archived City check reports.

Requires Poppler and Tesseract. Pass a cache directory outside docs. Reports
are selected from the document storage manifest and can be rebuilt as it grows.
Use --extend-packets (requires pypdf) to add bookmarked warrant reports from
local agenda packets and recover empty standalone reports in the existing index.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime
from decimal import Decimal
import json
import os
from pathlib import Path
import re
import subprocess
import urllib.request

ROOT = Path(__file__).resolve().parents[1]
ACCOUNT = r"\d{3}-\d{4}-\d{4}-[A-Z0-9]{4}"
MONEY = r"-?(?:\d{1,3}(?:,\d{3})+|\d+)\.\d{2}"
DATE = r"\d{2}/\d{2}/\d{4}"
PAYMENT = re.compile(
    rf"^[| ]*\d{{2,8}}\s+(?P<vendor>.+?)\s+({DATE})\s+"
    rf"(?:Regular|Virtual Payment|EFT|Electronic(?: Payment)?|ACH|Manual|Void|Wire|Bank Draft)\s+"
    rf"{MONEY}\s+{MONEY}\s+(?P<check>[A-Z0-9-]+)\b", re.I
)
PAYABLE = re.compile(
    rf"\b(?:Invoice|Credit Memo|Debit Memo)\s+{DATE}\s+(.+?)\s+{MONEY}\s+({MONEY})(?:\s|$)", re.I
)
DISTRIBUTION = re.compile(rf"^[| ]*({ACCOUNT})\s+(.+?)\s+({MONEY})\s*[|:]*$", re.I)
WIRE = re.compile(rf"^Wire Transfer\s+(.+?)\s+\$\s*({MONEY})\s+(.+)$", re.I)
LEGACY_HEADER = re.compile(r"Check\s+Number\s+Check\s+Date\s+Vendor\s+Check\s+Name", re.I)
LEGACY_CHECK = re.compile(
    r"^\s*((?:EFT[A-Z0-9]+|\d{6}))\s+(\d{2}\s*/\s*\d{2}\s*/?\s*\d{4})\s+"
    r"(.+?)\s{2,}(-?\d+(?:,\s*\d{3})*\.\s*\d{2})(?:\s+(.*?))?\s*$"
)
# These packet tables of contents give printed page ranges matching the PDF pages.
UNBOOKMARKED_SECTIONS = {
    "2017-03-07": [("February 23 warrants", 7, 19)],
    "2017-04-04": [("March 23 warrants", 49, 69)],
    "2017-05-16": [("April 27 warrants", 175, 196), ("May 4 warrants", 197, 218),
                   ("May 11 warrants", 219, 238)],
}
# The agendas identify G.1 as warrants, but the attachment titles contain only dates.
# The February 17 meeting was adjourned to February 23 with the same reports.
DATE_ONLY_BOOKMARK_MEETINGS = {
    "2024-10-01", "2025-02-04", "2026-02-23", "2026-03-03", "2026-04-07", "2026-05-05",
}
# The March 18 packet labels page 29 as March 14, but its report cover says March 7.
PACKET_TITLE_CORRECTIONS = {("2025-03-18", 29): "March 7, 2025 warrants"}
# Verified against the first check-register page of the March 3, 2015 report.
MARCH_2015_CORRECTIONS = {
    ("087983", "AECOM TECHNICAL SERVICES INC"): (4, "2015-02-09"),
    ("087992", "BEAUMONT CHAMBER"): (3, 174500),
    ("088009", "CITY OF MORENO VALLEY"): (5, "088001"),
    ("088021", "HDL SOFTWARE LLC"): (4, "2015-02-09"),
    ("086025", "KONICA MINOLTA PREMIER FINANCE"): (5, "088025"),
    ("088039", "NAPA AUTO PARTS"): (5, "088031"),
}
OCR_ENV = dict(os.environ, OMP_THREAD_LIMIT="1")


def cents(value):
    return int(Decimal(value.replace(",", "")) * 100)


def run(*args, **kwargs):
    return subprocess.check_output(args, env=OCR_ENV, stderr=subprocess.DEVNULL, **kwargs)


def cached_page(cache, source_name, number):
    return cache / "text" / f"{source_name}__{number}.txt"


def page_text(pdf, number, embedded, cache, source_name):
    parsed = cached_page(cache, source_name, number)
    if not parsed.exists():
        if not (re.search(ACCOUNT, embedded, re.I) or LEGACY_HEADER.search(embedded)
                or any(LEGACY_CHECK.match(line) for line in embedded.splitlines())):
            image = run("pdftoppm", "-f", str(number), "-l", str(number),
                        "-scale-to", "2550", "-singlefile", "-gray", str(pdf))
            embedded = run("tesseract", "stdin", "stdout", "--psm", "6", input=image).decode(errors="replace")
        parsed.write_text(embedded, encoding="utf-8")
    return parsed.read_text(encoding="utf-8")


def extract(pages, meeting=None):
    vendor = check = payment_date = invoice = ""
    wires = set()
    rows = []
    legacy_register = False
    payable_row = None
    use_payable_amount = bool(meeting and meeting.startswith("2017-"))
    for page, text in enumerate(pages, 1):
        legacy_register = legacy_register or bool(LEGACY_HEADER.search(text))
        if legacy_register:
            for line in text.splitlines():
                legacy = LEGACY_CHECK.match(line)
                if not legacy:
                    continue
                check_number, raw_date, payee, amount, description = legacy.groups()
                digits = re.sub(r"\D", "", raw_date)
                try:
                    date = datetime.strptime(digits, "%m%d%Y").date()
                    check_date = date.isoformat()
                    if meeting and abs(date.year - int(meeting[:4])) > 1:
                        check_date = ""
                except ValueError:
                    check_date = ""
                rows.append([" ".join((description or "").split()), " ".join(payee.split()),
                             "", cents(re.sub(r"\s", "", amount)), check_date, check_number,
                             page, "Check register"])
            continue
        for line in text.splitlines():
            payment = PAYMENT.match(line)
            if payment:
                if payable_row:
                    rows.append(payable_row)
                    payable_row = None
                vendor, raw_date, check = payment.groups()
                try:
                    date = datetime.strptime(raw_date, "%m/%d/%Y").date()
                    payment_date = date.isoformat() if not meeting or abs(date.year - int(meeting[:4])) <= 1 else ""
                except ValueError:
                    vendor = check = payment_date = ""
                invoice = ""
                continue
            payable = PAYABLE.search(line)
            if payable:
                if payable_row:
                    rows.append(payable_row)
                    payable_row = None
                invoice = payable[1].strip()
                if use_payable_amount and vendor:
                    payable_row = [invoice, vendor, "", cents(payable[2]), payment_date, check,
                                   page, "Payable amount"]
                continue
            if re.match(r"^\s*\|?\s*\d{2,8}\s+[A-Z].*\s" + DATE, line):
                if payable_row:
                    rows.append(payable_row)
                    payable_row = None
                vendor = check = payment_date = invoice = ""
            distribution = DISTRIBUTION.match(line)
            if distribution:
                payable_row = None
                account, detail, amount = distribution.groups()
                columns = re.split(r"\s{2,}", detail)
                description = columns[-1] if len(columns) > 1 else invoice or detail
                if invoice and "…" in description and invoice.lower().startswith(description.rstrip("…").lower()):
                    description = invoice
                rows.append([description, vendor, account.upper(), cents(amount), payment_date, check, page, detail])
                continue
            wire = WIRE.match(line.strip())
            if wire:
                key = (cents(wire[2]), re.sub(r"[^a-z0-9]", "", wire[3].lower()))
                if key not in wires:
                    wires.add(key)
                    rows.append([wire[3], wire[1], "", key[0], "", "", page, "Wire transfer"])
    if payable_row:
        rows.append(payable_row)
    if meeting == "2015-03-03":
        for row in rows:
            correction = MARCH_2015_CORRECTIONS.get((row[5], row[1]))
            if correction and row[6] == 2:
                column, value = correction
                row[column] = value
    return rows


def extend_packets(data, documents, cache, pool):
    from pypdf import PdfReader

    sources = data["sources"]
    covered_meetings = {source["meeting"] for source in sources
                        if source["rows"] and "startPage" not in source}
    indexed_sections = {(source["url"], source.get("startPage")) for source in sources}
    empty_sources = {source["url"]: i for i, source in enumerate(sources) if not source["rows"]}
    for doc in documents:
        path = doc["path"]
        packet = path.startswith("records/agenda-packets/") and re.match(
            r"\d{4}-\d{2}-\d{2}.*\.pdf$", Path(path).name, re.I
        )
        empty_index = empty_sources.get(doc["url"])
        pdf = ROOT / "docs" / path
        if not pdf.is_file() or (not packet and empty_index is None):
            continue
        meeting = pdf.name[:10] if packet else sources[empty_index]["meeting"]
        if packet and meeting in covered_meetings:
            continue
        reader = PdfReader(pdf)
        if packet:
            bookmarks = [(entry.title, reader.get_destination_page_number(entry))
                         for entry in reader.outline if not isinstance(entry, list)]
            sections = [
                (title.strip().removesuffix(".pdf"), start,
                 next((page for _, page in bookmarks[i + 1:] if page is not None and page > start),
                      len(reader.pages)))
                for i, (title, start) in enumerate(bookmarks)
                if start is not None and (
                    re.search(r"\bwarrants?\b|check register", title, re.I)
                    or (meeting in DATE_ONLY_BOOKMARK_MEETINGS and re.match(r"^G\.1\.\s", title))
                )
            ]
            sections.extend((title, start - 1, end)
                            for title, start, end in UNBOOKMARKED_SECTIONS.get(meeting, ()))
        else:
            sections = [(sources[empty_index]["name"], 0, len(reader.pages))]
        for name, start, end in sections:
            if (doc["url"], start + 1) in indexed_sections:
                continue
            embedded = [
                "" if cached_page(cache, pdf.stem, i + 1).exists()
                else reader.pages[i].extract_text(extraction_mode="layout")
                for i in range(start, end)
            ]
            pages = list(pool.map(lambda pair: page_text(pdf, *pair, cache, pdf.stem),
                                  enumerate(embedded, start + 1)))
            rows = extract(pages, meeting)
            print(f"{meeting} {name} (pages {start + 1}–{end}): {len(rows)} rows", flush=True)
            if not rows:
                continue
            source = {"meeting": meeting, "url": doc["url"], "name": name,
                      "pages": end - start, "rows": len(rows)}
            if packet:
                source["name"] = PACKET_TITLE_CORRECTIONS.get((meeting, start + 1), name)
                source["startPage"] = start + 1
                index = len(sources)
                sources.append(source)
            else:
                index = empty_index
                sources[index] = source
            for item, vendor, account, amount, date, check, page, detail in rows:
                data["rows"].append([index, item, vendor, account, amount, date, check,
                                     page + start, detail])
    return data


def correct_mesa_packet_rows(data):
    # Verified against the check-report vendor headers and payment numbers.
    corrections = {
        ('2025-04-01', 32, 96592500): ('BORDEN EXCAVATING INC', 'APA010806'),
        ('2025-04-01', 32, -4829625): ('BORDEN EXCAVATING INC', 'APA010806'),
        ('2025-08-19', 69, 78529000): ('BORDEN EXCAVATING INC', 'APA011895'),
        ('2025-08-19', 69, -3926450): ('BORDEN EXCAVATING INC', 'APA011895'),
    }
    for row in data['rows']:
        source = data['sources'][row[0]]
        if (source['meeting'], row[7], row[4], row[6]) in {
            ('2026-03-03', 22, 48939739, 'APA013729'),
            ('2026-06-02', 20, 92529660, 'APA014497'),
        }:
            row[1] = 'WW-11 MESA LIFT STATION UPGRADE'
        if (source['meeting'], row[7], row[4], row[6]) == (
            '2026-03-03', 22, 35718800, 'APA013729'
        ):
            row[2], row[6] = 'CALIFORNIA SCHOOLS VOLUNTARY EMPLOYEES', 'APA013730'
        if (source['meeting'], source['name'], row[7], row[4], row[6]) == (
            '2026-01-20', 'g-1-12-05-2025-warrants', 3, 35150720, 'APA013171'
        ):
            row[1] = 'WW-11 MESA LIFT STATION UPGRADE'
        key = (source['meeting'], row[7], row[4])
        if key in corrections and (row[1].upper().startswith('WW-11 MESA LIFT STATION') or row[3] in (-4829625, -3926450)):
            row[2], row[6] = corrections[key]


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cache", type=Path)
    parser.add_argument("--extend-packets", action="store_true", help=(
        "Add bookmarked warrant reports from local agenda packets to the existing index."
    ))
    args = parser.parse_args()
    cache = args.cache
    (cache / "text").mkdir(parents=True, exist_ok=True)
    manifest = json.loads((ROOT / "data/document-storage-manifest.json").read_text())
    sources = []
    all_rows = []
    documents = sorted(manifest["documents"], key=lambda doc: doc["path"], reverse=True)
    output = ROOT / "docs/warrants-data.json"
    if args.extend_packets:
        data = json.loads(output.read_text(encoding="utf-8"))
        with ThreadPoolExecutor(8) as pool:
            extend_packets(data, documents, cache, pool)
        correct_mesa_packet_rows(data)
        output.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n",
                          encoding="utf-8")
        return
    with ThreadPoolExecutor(8) as pool:
        for doc in documents:
            match = re.fullmatch(r"official-documents/(\d{4}-\d{2}-\d{2})/([^/]*warrants?[^/]*)\.pdf", doc["path"], re.I)
            if not match:
                continue
            meeting, name = match.groups()
            pdf = cache / f"{meeting}__{name}.pdf"
            local_pdf = ROOT / "docs" / doc["path"]
            if local_pdf.is_file():
                pdf = local_pdf
            if not pdf.exists():
                with urllib.request.urlopen(doc["url"], timeout=60) as response:
                    pdf.write_bytes(response.read())
            embedded = run("pdftotext", "-layout", str(pdf), "-").decode(errors="replace").split("\f")[:-1]
            pages = list(pool.map(lambda pair: page_text(pdf, *pair, cache, f"{meeting}__{name}"),
                                  enumerate(embedded, 1)))
            rows = extract(pages, meeting)
            sources.append({"meeting": meeting, "url": doc["url"], "name": name, "pages": len(pages), "rows": len(rows)})
            all_rows.extend([len(sources) - 1, *row] for row in rows)
            print(f"{meeting} {name}: {len(rows)} rows", flush=True)

    table = json.loads((ROOT / "docs/budget-details/2027-table.json").read_text())
    departments = {row["department"].split(" - ", 1)[0]: row["department"] for row in table["rows"]}
    # Supplied December 1 packet lists D.1–D.5 for consent, without a warrants item.
    data = {"sources": sources, "departments": departments, "withoutWarrants": ["2026-12-01"], "rows": all_rows}
    correct_mesa_packet_rows(data)
    output.write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n",
                      encoding="utf-8")


if __name__ == "__main__":
    main()
