"""Turns Plantwise factsheet PDFs into library documents.

    python scripts/plantwise_to_md.py FOLDER_OF_PDFS library/docs

Each PDF must be named after its number on factsheetadmin.plantwise.org. Needs
`pdftotext` (Poppler). Keeps the text only: photos have their own licences, and the
authors' phone numbers and emails are left out. Stops if a sheet does not state an
open licence.
"""

import html
import re
import subprocess
import sys
from pathlib import Path

URL = "https://factsheetadmin.plantwise.org/Uploads/PDFs/{}.pdf"
SECTIONS = {"recognize the problem", "background", "management"}
WORD = re.compile(
    r'<word xMin="([\d.]+)" yMin="([\d.]+)" xMax="[\d.]+" yMax="([\d.]+)">(.*?)</word>'
)
PHOTO_COLUMN_X = 425
PHOTO_TEXT_HEIGHT = 8.3
FOOTER = ("When using a pesticide", "Scientific name", "The recommendations in", "Authors:", "Author:")


def read_lines(pdf: Path) -> list[tuple[float, str]]:
    """Lines of text as (left edge, text), without the photo captions on the right."""
    page = subprocess.run(
        ["pdftotext", "-bbox", str(pdf), "-"], capture_output=True, text=True, check=True
    ).stdout
    lines: list[tuple[float, float, list[tuple[float, str]]]] = []
    words = [(float(y0) + float(y1), float(x), float(y1) - float(y0), html.unescape(w))
             for x, y0, y1, w in WORD.findall(page)]
    for middle, x, height, word in sorted(words):
        is_caption = x >= PHOTO_COLUMN_X and height < PHOTO_TEXT_HEIGHT and 230 < middle < 1280
        if is_caption:
            continue
        # Italic words sit slightly higher than the rest of their line.
        if lines and abs(lines[-1][0] - middle) < 6:
            lines[-1][2].append((x, word))
        else:
            lines.append((middle, x, [(x, word)]))
    out = []
    for _, _, row in lines:
        row.sort()
        out.append((row[0][0], " ".join(w for _, w in row)))
    return out


def convert(pdf: Path) -> tuple[str, str]:
    lines = read_lines(pdf)
    text = "\n".join(t for _, t in lines)
    licence = re.search(r"Published under a CC-(BY(?:-SA)?) ([\d.]+) licence", text)
    if not licence:
        raise SystemExit(f"{pdf.name}: no open licence stated")
    created = re.search(r"Created in (.+?), \w+ (\d{4})(?: \(Revised(?: \w+)? (\d{4})\))?", text)
    if not created:
        raise SystemExit(f"{pdf.name}: no country and date")
    country, year, revised = created.groups()

    start = next(i for i, (_, t) in enumerate(lines) if t.lower() in SECTIONS)
    end = next(i for i, (_, t) in enumerate(lines) if t.startswith(FOOTER))
    name = " ".join(t for _, t in lines[:start]
                    if "FACTSHEETS" not in t and "plantwise.org" not in t and "Created in" not in t)
    title = f"{name[0].upper()}{name[1:]} ({country}, {revised or year})"

    blocks: list[str] = []
    after_bullet = False
    for x, line in lines[start:end]:
        if line.lower() in SECTIONS:
            blocks.append(f"## {line}")
            after_bullet = False
        elif line.startswith(("•", "◦")) or re.match(r"\d\. \w", line) and not line.endswith(":"):
            blocks.append("- " + re.sub(r"^([•◦]|\d\.) ?", "", line))
            after_bullet = True
        elif blocks[-1].startswith("## ") or line.endswith(":") and len(line) < 60:
            blocks.append(line)
            after_bullet = False
        elif blocks[-1].endswith(":") or (after_bullet and x < 50):
            blocks.append(line)
            after_bullet = False
        else:
            blocks[-1] += f" {line}"

    def field(label: str) -> str:
        found = re.search(rf"{label} ?>? ?(.+)", text)
        return re.sub(r"\s+,", ",", found[1]).strip(" ,") if found else ""

    scientific = field(r"Scientific name\(s\)")
    if scientific:
        blocks.insert(1, f"Scientific name: {scientific}.")
    blocks.append("When using a pesticide, wear protective clothing and follow the product "
                  "label for dose, timing and the wait before harvest.")
    credit = re.search(r"Authors?: ?(.+?)(?=\n[^\n]*(?:tel:|email:|Plantwise is a)|$)", text, re.S)
    header = {
        "title": title,
        "url": URL.format(pdf.stem),
        "publisher": "CABI Plantwise",
        "licence": f"CC {licence[1]} {licence[2]}",
        "credit": " ".join(credit[1].replace("Edited by Plantwise.", "").split()) if credit else "",
        "changes": "text only, reformatted; photos and contact details left out",
    }
    head = "\n".join(f"{k}: {v}" for k, v in header.items() if v)
    slug = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")
    return slug, f"---\n{head}\n---\n" + "\n\n".join(blocks) + "\n"


def main() -> None:
    source, target = Path(sys.argv[1]), Path(sys.argv[2])
    target.mkdir(parents=True, exist_ok=True)
    pdfs = sorted(source.glob("*.pdf"))
    for pdf in pdfs:
        slug, document = convert(pdf)
        (target / f"{slug}.md").write_text(document, encoding="utf-8")
    print(f"Wrote {len(pdfs)} documents")


if __name__ == "__main__":
    main()
