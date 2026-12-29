"""Create page-preserving viewer segments from the supplied August 17 packet."""
from pathlib import Path
import pypdfium2 as pdfium

root = Path(__file__).resolve().parents[1]
source = root / 'docs/records/agenda-packets/2021-intake/2021-08-17-agenda-packet.pdf'
target = root / 'docs/records/agenda-packets/2021-08-17/viewer-segments'
target.mkdir(parents=True, exist_ok=True)
packet = pdfium.PdfDocument(source)
assert len(packet) == 1534
for first in range(0, len(packet), 100):
    last = min(first + 100, len(packet))
    part = pdfium.PdfDocument.new()
    part.import_pages(packet, pages=list(range(first, last)))
    path = target / f'pages-{first + 1:04d}-{last:04d}.pdf'
    part.save(path)
    part.close()
    check = pdfium.PdfDocument(path)
    assert len(check) == last - first
    check.close()
    print(path.name, flush=True)
