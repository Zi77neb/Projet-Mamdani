"""Assemble the HTML views into the browser entry point."""

import argparse
from pathlib import Path


ROOT = Path(__file__).resolve().parent
PAGES = ("dashboard", "player", "ranking", "reference", "rules", "presentation")
PLACEHOLDER = "    <!-- INCLUDE_PAGES -->"


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--check", action="store_true", help="check that index.html is up to date")
    args = parser.parse_args()

    layout = (ROOT / "templates" / "layout.html").read_text(encoding="utf-8")
    if layout.count(PLACEHOLDER) != 1:
        parser.error("the layout must contain exactly one INCLUDE_PAGES marker")

    pages = [(ROOT / "pages" / f"{name}.html").read_text(encoding="utf-8").rstrip() for name in PAGES]
    content = layout.replace(PLACEHOLDER, "\n\n".join(pages), 1)
    output = ROOT / "index.html"

    if args.check:
        if not output.is_file() or output.read_text(encoding="utf-8") != content:
            parser.exit(1, "index.html is out of date. Run python build.py.\n")
        print("index.html is up to date.")
        return

    output.write_text(content, encoding="utf-8", newline="\n")
    print("index.html generated.")


if __name__ == "__main__":
    main()
