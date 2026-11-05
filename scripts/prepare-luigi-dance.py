"""Rebuild Luigi's relaxed party dance from the preserved Color Splash sheet.
Requires Pillow. Run: python scripts/prepare-luigi-dance.py
"""
import json
from pathlib import Path
from PIL import Image

target = Path(__file__).resolve().parents[1] / 'src/assets/luigi/dance'
sheet_file = 'ColorSplash-Luigi-sheet.png'
source = 'https://www.spriters-resource.com/wii_u/papermariocolorsplash/asset/84039/'
# Alpha-tight bounds of the four smiling, low-hand poses shown in the reference.
# The adjacent salute/jump/back sprites are deliberately not part of this dance.
poses = {
    'left-open': [1, 542, 172, 795],
    'left-step': [175, 544, 324, 795],
    'right-open': [326, 542, 496, 795],
    'right-step': [499, 544, 649, 795],
}
sequence = ['left-open', 'left-step', 'left-open', 'left-step',
            'right-open', 'right-step', 'right-open', 'right-step']
width, height = 192, 272
sheet = Image.open(target / 'originals' / sheet_file).convert('RGBA')
atlas = Image.new('RGBA', (width * len(sequence), height))
for index, key in enumerate(sequence):
    image = sheet.crop(poses[key])
    image = image.crop(image.getbbox())
    if image.width > width - 8 or image.height > height - 4:
        raise ValueError(f'Frame does not fit without rescaling: {key}')
    atlas.alpha_composite(image, (index * width + (width - image.width) // 2, height - 4 - image.height))
atlas.save(target / 'color-splash-atlas.png', optimize=True)
manifest = dict(
    id='luigi', label='Luigi', atlas='assets/luigi/dance/color-splash-atlas.png', frames=len(sequence),
    cellWidth=width, cellHeight=height, duration=1.6,
    note='Composed relaxed side-to-side dance using four smiling low-hand Color Splash poses. No salute, frightened pose or jump. No rescaling or repainting; constant feet baseline.',
    source=source, game='Paper Mario: Color Splash', contributor='Random Talking Bush',
    original=sheet_file, sequence=sequence, poses=poses,
)
(target / 'frames.json').write_text(json.dumps(manifest, indent=2), encoding='utf-8')
print(f'Prepared {len(sequence)} dance frames, {width} x {height} per cell.')
