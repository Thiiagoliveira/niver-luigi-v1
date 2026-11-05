"""Prepare inspected original party sprites. Requires Pillow.

python scripts/prepare-party-sprites.py --sources .reference/party
Sources: extracted dj/, blue/, professor/ ZIPs and emcee.png from The Spriters Resource.
"""
import argparse
import json
from pathlib import Path
from PIL import Image

parser = argparse.ArgumentParser()
parser.add_argument('--sources', type=Path, default=Path('.reference/party'))
args = parser.parse_args()
output = Path(__file__).resolve().parents[1] / 'src/assets/party'
output.mkdir(parents=True, exist_ok=True)

# Visually inspected front-facing poses; no guessed image sequence or generated artwork.
definitions = [
    ('dj', 'DJ Toad', 472785, 'Penky', 'Toad - Sunglasses - Violet', list(range(33, 45)), 1.6),
    ('blue', 'Blue Toad', 472789, 'Penky', 'Toad - Sunglasses - Blue', list(range(45, 57)), 1.4),
    ('professor', 'Professor Toad', 136446, 'Tanoo', 'Dance', [26, 28, 30, 29, 31, 27, 31, 29, 30, 28], 1.7),
]
manifest = []

def write_atlas(identifier, label, asset, credit, images, sources, duration):
    directory = output / identifier
    directory.mkdir(exist_ok=True)
    cropped = [image.convert('RGBA').crop(image.getbbox()) for image in images]
    width = max(image.width for image in cropped) + 16
    height = max(image.height for image in cropped) + 12
    atlas = Image.new('RGBA', (width * len(cropped), height))
    for index, image in enumerate(cropped):
        atlas.alpha_composite(image, (index * width + (width - image.width) // 2, height - 4 - image.height))
    atlas.save(directory / 'atlas.png', optimize=True)
    entry = dict(id=identifier, label=label, atlas=f'assets/party/{identifier}/atlas.png',
                 frames=len(cropped), cellWidth=width, cellHeight=height, duration=duration,
                 source=f'https://www.spriters-resource.com/nintendo_switch/papermariotheorigamiking/asset/{asset}/',
                 contributor=credit, selected=sources)
    manifest.append(entry)
    (directory / 'frames.json').write_text(json.dumps(entry, indent=2), encoding='utf-8')
    print(identifier, width, height, len(cropped))

for identifier, label, asset, credit, folder, numbers, duration in definitions:
    originals = output / identifier / 'originals'
    originals.mkdir(parents=True, exist_ok=True)
    paths = [args.sources / identifier / folder / f'Pera_Albedo.{number:04d}.png' for number in numbers]
    for path in paths:
        (originals / path.name).write_bytes(path.read_bytes())
    write_atlas(identifier, label, asset, credit, [Image.open(path) for path in paths],
                [f'{folder}/{path.name}' for path in paths], duration)

# Emcee is distributed as one sheet, not individual frames. These alpha-tight boxes
# were inspected against a numbered contact sheet; all poses face the viewer.
boxes = [[1968, 6, 2115, 160], [318, 179, 462, 333], [783, 181, 930, 344],
         [943, 179, 1090, 344], [318, 179, 462, 333], [9, 181, 149, 334]]
sheet_path = args.sources / 'emcee.png'
sheet = Image.open(sheet_path).convert('RGBA')
originals = output / 'emcee' / 'originals'
originals.mkdir(parents=True, exist_ok=True)
(originals / 'emcee-sheet.png').write_bytes(sheet_path.read_bytes())
write_atlas('emcee', 'Emcee Shy Guy', 166682, 'DogToon64', [sheet.crop(box) for box in boxes], boxes, 1.8)
(output / 'manifest.json').write_text(json.dumps(manifest, indent=2), encoding='utf-8')
