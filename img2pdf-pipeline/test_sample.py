#!/usr/bin/env python3
"""Create sample test images to verify the pipeline works."""
from pathlib import Path

try:
    from PIL import Image, ImageDraw, ImageFont
except ImportError:
    print("Pillow not installed. Install with: pip install pillow --break-system-packages")
    print("Skipping test image creation.")
    import sys
    sys.exit(0)

# Create test directory structure
test_root = Path("test_series")
test_root.mkdir(exist_ok=True)

# Create a few "chapters" with numbered images
for ch in range(1, 4):
    ch_dir = test_root / f"Chapter {ch:03d}"
    ch_dir.mkdir(exist_ok=True)
    for pg in range(1, 6):
        img = Image.new("RGB", (800, 1200), color=(240, 240, 240))
        draw = ImageDraw.Draw(img)
        # Try to use a default font
        try:
            font = ImageFont.load_default()
        except:
            font = None
        draw.text((50, 50), f"Chapter {ch}", fill=(0, 0, 0), font=font)
        draw.text((50, 100), f"Page {pg}", fill=(80, 80, 80), font=font)
        draw.rectangle([40, 40, 760, 1160], outline=(150, 150, 150), width=2)
        img.save(ch_dir / f"page_{pg:03d}.jpg", quality=90)

print(f"Created test series at {test_root.resolve()}")
print("Run: python img2pdf.py test_series --recursive -o test_output/")