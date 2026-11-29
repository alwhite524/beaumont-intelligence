#!/usr/bin/env python3
"""Build the searchable warrant index from the archived City check reports.

Requires Poppler and Tesseract. Pass a cache directory outside docs. Reports
are selected from the document storage manifest and can be rebuilt as it grows.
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
    rf"\b(?:Invoice|Credit Memo|Debit Memo)\s+{DATE}\s+(.+?)\s+{MONEY}\s+{MONEY}(?:\s|$)", re.I
)
DISTRIBUTION = re.compile(rf"^[| ]*({ACCOUNT})\s+(.+?)\s+({MONEY})\s*[|:]*$", re.I)
WIRE = re.compile(rf"^Wire Transfer\s+(.+?)\s+\$\s*({MONEY})\s+(.+)$", re.I)
OCR_ENV = dict(os.environ, OMP_THREAD_LIMIT="1")


def cents(value):
    return int(Decimal(value.replace(",", "")) * 100)


def run(*args, **kwargs):
    return subprocess.check_output(args, env=OCR_ENV, stderr=subprocess.DEVNULL, **kwargs)


def page_text(pdf, number, embedded, cache):
    parsed = cache / "text" / f"{pdf.stem}__{number}.txt"
    if not parsed.exists():
        if not re.search(ACCOUNT, embedded, re.I):
            image = run("pdftoppm", "-f", str(number), "-l", str(number),
                        "-scale-to", "2550", "-singlefile", "-gray", str(pdf))
            embedded = run("tesseract", "stdin", "stdout", "--psm", "6", input=image).decode(errors="replace")
        parsed.write_text(embedded, encoding="utf-8")
    return parsed.read_text(encoding="utf-8")


def extract(pages):
    vendor = check = payment_date = invoice = ""
    wires = set()
    rows = []
    for page, text in enumerate(pages, 1):
        for line in text.splitlines():
            payment = PAYMENT.match(line)
            if payment:
                vendor, raw_date, check = payment.groups()
                try:
                    payment_date = datetime.strptime(raw_date, "%m/%d/%Y").date().isoformat()
                except ValueError:
                    vendor = check = payment_date = ""
                invoice = ""
                continue
            payable = PAYABLE.search(line)
            if payable:
                invoice = payable[1].strip()
                continue
            if re.match(r"^\s*\|?\s*\d{2,8}\s+[A-Z].*\s" + DATE, line):
                vendor = check = payment_date = invoice = ""
            distribution = DISTRIBUTION.match(line)
            if distribution:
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
    return rows


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("cache", type=Path)
    args = parser.parse_args()
    cache = args.cache
    (cache / "text").mkdir(parents=True, exist_ok=True)
    manifest = json.loads((ROOT / "data/document-storage-manifest.json").read_text())
    sources = []
    all_rows = []
    documents = sorted(manifest["documents"], key=lambda doc: doc["path"], reverse=True)
    with ThreadPoolExecutor(8) as pool:
        for doc in documents:
            match = re.fullmatch(r"official-documents/(\d{4}-\d{2}-\d{2})/([^/]*warrants?[^/]*)\.pdf", doc["path"], re.I)
            if not match:
                continue
            meeting, name = match.groups()
            pdf = cache / f"{meeting}__{name}.pdf"
            if not pdf.exists():
                with urllib.request.urlopen(doc["url"], timeout=60) as response:
                    pdf.write_bytes(response.read())
            embedded = run("pdftotext", "-layout", str(pdf), "-").decode(errors="replace").split("\f")[:-1]
            pages = list(pool.map(lambda pair: page_text(pdf, *pair, cache), enumerate(embedded, 1)))
            rows = extract(pages)
            sources.append({"meeting": meeting, "url": doc["url"], "name": name, "pages": len(pages), "rows": len(rows)})
            all_rows.extend([len(sources) - 1, *row] for row in rows)
            print(f"{meeting} {name}: {len(rows)} rows", flush=True)

    table = json.loads((ROOT / "docs/budget-details/2027-table.json").read_text())
    departments = {row["department"].split(" - ", 1)[0]: row["department"] for row in table["rows"]}
    # Supplied December 1 packet lists D.1–D.5 for consent, without a warrants item.
    data = {"sources": sources, "departments": departments, "withoutWarrants": ["2026-12-01"], "rows": all_rows}
    (ROOT / "docs/warrants-data.json").write_text(json.dumps(data, ensure_ascii=False, separators=(",", ":")) + "\n")


if __name__ == "__main__":
    main()
