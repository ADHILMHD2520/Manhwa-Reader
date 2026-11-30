# img2pdf-pipeline

Lossless image → PDF converter for your own comic/scans library.

## Features
- **Natural sorting** — `ch1.jpg, ch2.jpg, ch10.jpg` orders correctly (not `1, 10, 2`)
- **Lossless** — uses `img2pdf`, no re-encoding JPEG → JPEG
- **Recursive** — processes subfolders as separate chapters/volumes
- **Metadata** — embeds title, author, series info in PDF
- **Cross-platform** — Python 3.8+, Windows/Mac/Linux

## Install
```bash
pip install -r requirements.txt
```

## Usage
```bash
# Single folder → single PDF
python make_pdf.py "path/to/chapter_folder" -o output.pdf

# Folder of folders → one PDF per subfolder
python make_pdf.py "path/to/series_root" --recursive -o output_dir/

# With metadata
python make_pdf.py "chapter_folder" -o out.pdf --title "Solo Leveling Ch. 1" --author "Chugong" --series "Solo Leveling"

# Dry run (list what would be processed)
python make_pdf.py "series_root" --recursive -o out/ --dry-run
```

## Supported formats
`.jpg, .jpeg, .png, .webp, .bmp, .tiff, .tif`

## Example structure for --recursive
```
series_root/
├── Volume 1/
│   ├── 001.jpg
│   ├── 002.jpg
│   └── ...
├── Volume 2/
│   ├── 001.jpg
│   └── ...
└── Volume 3/
    └── ...
```
Outputs: `Volume 1.pdf`, `Volume 2.pdf`, `Volume 3.pdf` in output dir.