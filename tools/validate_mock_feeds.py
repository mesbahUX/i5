from pathlib import Path
from lxml import etree

ROOT = Path(__file__).resolve().parents[1]
SRW = "http://www.loc.gov/zing/srw/"
MARC = "http://www.loc.gov/MARC21/slim"
NS = {"zs": SRW, "m": MARC}

expected = {
    "latest-video.xml": 8,
    "popular-video.xml": 7,
    "upcoming-video.xml": 5,
    "latest-audio.xml": 8,
    "popular-audio.xml": 11,
    "upcoming-audio.xml": 17,
    "latest-books.xml": 3,
    "popular-books.xml": 3,
    "upcoming-books.xml": 3,
}

for filename, expected_count in expected.items():
    path = ROOT / "data" / "mock" / "home" / filename
    tree = etree.parse(str(path))
    root = tree.getroot()
    records = root.xpath("./zs:records/zs:record", namespaces=NS)
    declared = int(root.xpath("string(zs:numberOfRecords)", namespaces=NS))
    assert declared == len(records), (filename, declared, len(records))
    assert len(records) == expected_count, (filename, len(records), expected_count)

    for position, wrapper in enumerate(records, 1):
        marc_record = wrapper.xpath("./zs:recordData/m:record", namespaces=NS)
        assert len(marc_record) == 1, (filename, position, "missing MARC record")
        record_position = wrapper.xpath("string(zs:recordPosition)", namespaces=NS)
        assert record_position == str(position), (filename, position, record_position)
        record_no = marc_record[0].xpath("string(m:controlfield[@tag='RecordNo'])", namespaces=NS)
        assert record_no, (filename, position, "missing RecordNo")
        title = marc_record[0].xpath("string(m:datafield[@tag='title']/m:subfield[@code='a'])", namespaces=NS)
        assert title, (filename, position, "missing title")

    print(f"PASS {filename}: {len(records)} records")

# Ensure every feed declared by the homepage has a service mapping and fixture.
import re
homepage = (ROOT / "index.html").read_text(encoding="utf-8")
service = (ROOT / "js" / "content-service.js").read_text(encoding="utf-8")
feeds = re.findall(r'data-feed="([^"]+)"', homepage)
for feed in feeds:
    assert f'"{feed}"' in service, f"No ContentService mapping for {feed}"
print(f"PASS homepage feed mappings: {len(feeds)}")
