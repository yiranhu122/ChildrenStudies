"""Add print ranges and running IDs using the rendered chapter destinations."""
import re
import sys
from pathlib import Path

import pymupdf


def finish(path: Path, count: int, ids: list[str]) -> None:
    with pymupdf.open(path) as doc:
        destinations = doc.resolve_names()
        starts = [destinations[key]["page"] for key in ids] + [len(doc)]
        links = {}
        for number in range(starts[0]):
            for link in doc[number].get_links():
                if link.get("nameddest") in ids:
                    links[link["nameddest"]] = (number, link["from"])
        bookmarks = []
        for index, key in enumerate(ids):
            start, end = starts[index:index + 2]
            toc_page, rect = links[key]
            label = " ".join(doc[toc_page].get_textbox(rect).split())
            bookmarks.append([1, label, start + 1])
            span = str(end) if start + 1 == end else f"{start + 1}-{end}"
            doc[toc_page].insert_text((507, rect.y0 + 15), span, fontsize=10)
            chapter = []
            for number in range(start, end):
                page = doc[number]
                body = page.get_text(clip=pymupdf.Rect(0, 35, 612, 758))
                if not body.strip() or page.rect != pymupdf.Rect(0, 0, 612, 792):
                    raise ValueError(f"{key}: check page {number + 1} layout")
                chapter.append(body)
                page.insert_text((57, 27), key, fontsize=10, fontname="hebo")
            missing = set(range(1, count + 1)) - {
                int(match) for match in re.findall(r"Q(\d\d)\.", "\n".join(chapter))
            }
            if missing:
                raise ValueError(f"{key}: missing printed questions {sorted(missing)}")
        doc.set_toc(bookmarks)
        doc.set_metadata({"title": path.stem.replace("-", " ")})
        doc.saveIncr()
        print(f"{path.name}: {len(ids)} sections, {len(doc)} pages")


if __name__ == "__main__":
    finish(Path(sys.argv[1]), int(sys.argv[2]), sys.argv[3:])
