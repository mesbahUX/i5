from pathlib import Path
import re
from lxml import etree

ROOT = Path(__file__).resolve().parents[1]
DETAIL_DIR = ROOT / "data" / "mock" / "detail"
MARC_NS = "http://www.loc.gov/MARC21/slim"
SRW_NS = "http://www.loc.gov/zing/srw/"
NS = {"m": MARC_NS, "zs": SRW_NS}

files = sorted(DETAIL_DIR.glob("*.xml"))
if not files:
    raise SystemExit("FAIL: no detail fixtures found")

for path in files:
    tree = etree.parse(str(path))
    root = tree.getroot()
    if root.tag != f"{{{SRW_NS}}}searchRetrieveResponse":
        raise AssertionError(f"{path.name}: wrong SRW root")

    records = tree.xpath(
        "/zs:searchRetrieveResponse/zs:records/zs:record/zs:recordData/m:record",
        namespaces=NS,
    )
    if len(records) != 1:
        raise AssertionError(f"{path.name}: expected exactly one MARC record, got {len(records)}")

    ids = records[0].xpath('./m:controlfield[@tag="RecordNo"]/text()', namespaces=NS)
    if not ids:
        raise AssertionError(f"{path.name}: missing RecordNo")

    expected_id = path.stem.split("-", 1)[1]
    if ids[0].strip() != expected_id:
        raise AssertionError(f"{path.name}: filename ID does not match RecordNo {ids[0]!r}")

    addresses = records[0].xpath('.//m:subfield[@code="fileAddress"]/text()', namespaces=NS)
    for raw in addresses:
        match = re.search(r"(?:^|;)\s*FileAddress=([^;]+)", raw, re.I)
        if match:
            relative = match.group(1).strip()
            if relative and not (ROOT / relative).is_file():
                raise AssertionError(f"{path.name}: local attachment does not exist: {relative}")

print(f"PASS: {len(files)} detail fixtures; one MARC record per file; IDs and local attachments verified")
