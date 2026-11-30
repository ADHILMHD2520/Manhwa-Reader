#!/usr/bin/env python3
"""
img2pdf-pipeline — Lossless image folder → PDF converter
Supports natural sorting, recursive batch processing, and PDF metadata.
"""

import argparse
import re
import sys
from pathlib import Path
from typing import List, Optional

import img2pdf
from pikepdf import Pdf, PdfImage

try:
    from tqdm import tqdm
except ImportError:
    def tqdm(iterable, **kwargs):
        return iterable


IMG_EXTS = {".jpg", ".jpeg", ".png", ".webp", ".bmp", ".tiff", ".tif"}


def natural_key(s: str) -> List:
    """Natural sort key: splits strings into text/number chunks for proper ordering."""
    return [int(c) if c.isdigit() else c.lower() for c in re.split(r"(\d+)", s)]


def find_images(folder: Path) -> List[Path]:
    """Return all image files in folder, naturally sorted."""
    files = [f for f in folder.iterdir() if f.suffix.lower() in IMG_EXTS]
    files.sort(key=lambda p: natural_key(p.name))
    return files


def images_to_pdf(
    images: List[Path],
    output: Path,
    title: Optional[str] = None,
    author: Optional[str] = None,
    subject: Optional[str] = None,
    creator: str = "img2pdf-pipeline",
) -> None:
    """Convert list of images to PDF with optional metadata (lossless via img2pdf)."""
    if not images:
        raise ValueError("No images provided")

    # img2pdf expects bytes or file paths; we'll use paths for memory efficiency
    pdf_bytes = img2pdf.convert([str(img) for img in images])

    # Write initial PDF
    output.write_bytes(pdf_bytes)

    # Add metadata via pikepdf
    if any([title, author, subject]):
        with Pdf.open(output, allow_overwriting_input=True) as pdf:
            with pdf.open_metadata(set_pikepdf_as_editor=False) as meta:
                if title:
                    meta["dc:title"] = title
                if author:
                    meta["dc:creator"] = [author]
                if subject:
                    meta["dc:subject"] = [subject]
                meta["pdf:Producer"] = creator
                meta["pdf:Creator"] = creator
            pdf.save(output)


def process_folder(
    folder: Path,
    output: Path,
    title: Optional[str] = None,
    author: Optional[str] = None,
    series: Optional[str] = None,
) -> None:
    """Process a single folder of images into one PDF."""
    images = find_images(folder)
    if not images:
        print(f"⚠  No images found in {folder}", file=sys.stderr)
        return

    meta_title = title or folder.name
    meta_subject = series or folder.parent.name

    print(f"  {folder.name}: {len(images)} images → {output.name}")
    images_to_pdf(images, output, title=meta_title, author=author, subject=meta_subject)


def main():
    parser = argparse.ArgumentParser(
        description="Convert image folder(s) to PDF (lossless, natural sort)",
        formatter_class=argparse.RawDescriptionHelpFormatter,
        epilog="""
Examples:
  # Single chapter folder → PDF
  python img2pdf.py "Solo Leveling/Ch. 001" -o "SL_Ch001.pdf"

  # Series root (folders = chapters) → one PDF per folder
  python img2pdf.py "Solo Leveling" --recursive -o "output/"

  # With metadata
  python img2pdf.py "Ch. 001" -o out.pdf --title "Ch. 1: The Hunter" --author "Chugong" --series "Solo Leveling"
        """,
    )
    parser.add_argument("input", help="Input folder (images or folder of folders)")
    parser.add_argument("-o", "--output", required=True, help="Output file (single) or directory (--recursive)")
    parser.add_argument("-r", "--recursive", action="store_true", help="Process each subfolder as separate PDF")
    parser.add_argument("--title", help="PDF title (default: folder name)")
    parser.add_argument("--author", help="PDF author/creator")
    parser.add_argument("--series", help="Series name (stored in PDF subject)")
    parser.add_argument("--dry-run", action="store_true", help="List files that would be processed, don't write")

    args = parser.parse_args()

    input_path = Path(args.input).resolve()
    output_path = Path(args.output).resolve()

    if not input_path.exists():
        sys.exit(f"Input not found: {input_path}")

    if args.recursive:
        # Input is a series root; each subfolder = one PDF
        if not input_path.is_dir():
            sys.exit("--recursive requires input to be a directory")

        output_path.mkdir(parents=True, exist_ok=True)
        subfolders = [f for f in input_path.iterdir() if f.is_dir()]
        subfolders.sort(key=lambda p: natural_key(p.name))

        if not subfolders:
            sys.exit("No subfolders found")

        print(f"Found {len(subfolders)} chapter folders")
        for folder in tqdm(subfolders, desc="Converting", unit="ch"):
            out_file = output_path / f"{folder.name}.pdf"
            if not args.dry_run:
                process_folder(folder, out_file, title=args.title, author=args.author, series=args.series)
            else:
                imgs = find_images(folder)
                print(f"  {folder.name}: {len(imgs)} images → {out_file.name}")

    else:
        # Single folder → single PDF
        if not input_path.is_dir():
            sys.exit("Input must be a directory (use --recursive for folder of folders)")

        output_path.parent.mkdir(parents=True, exist_ok=True)

        if args.dry_run:
            imgs = find_images(input_path)
            print(f"Would process {len(imgs)} images → {output_path.name}")
        else:
            process_folder(input_path, output_path, title=args.title, author=args.author, series=args.series)

    print("Done.")


if __name__ == "__main__":
    main()