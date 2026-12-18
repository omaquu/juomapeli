"""python tools/clay2compare.py after both Firefox passes."""
from pathlib import Path
from PIL import Image, ImageChops, ImageDraw, ImageFont
import json

root = Path('qa/clay2')
runs = [root / f'firefox-{phase}' for phase in ('before', 'after')]

def pair(name):
    return [Image.open(folder / f'{name}.png').convert('RGB') for folder in runs]

for name in ('dry', 'rain', 'snow', 'wash'):
    assert ImageChops.difference(*pair(name)).getbbox() is None, name
    print(name, 'pixel-identical')
for folder in runs:
    assert ImageChops.difference(*[Image.open(folder / f'{k}.png').convert('RGB') for k in ('rain', 'wash')]).getbbox() is None

before, after = [json.loads((folder / 'metrics.json').read_text())['metrics'] for folder in runs]
for key in before:
    improvement = 1 - after[key]['relative'] / before[key]['relative']
    assert improvement > .2, key
    print(key, f'{improvement:.1%} less relative half-pixel error')

sheet = Image.new('RGB', (1212, 1236), '#172530')
label = ImageDraw.Draw(sheet)
font = ImageFont.truetype('arial.ttf', 20)
for i, title in enumerate(('ENNEN', 'JÄLKEEN')):
    label.text((20+612*i, 12), title, font=font, fill='white')
for y, name, box in [(48, 'race', (240,258,840,558)), (360, 'arms', (0,150,600,598)), (820, 'legs', (480,128,1080,544))]:
    for i, image in enumerate(pair(name)):
        sheet.paste(image.crop(box), (i*612, y))
sheet.save(root / 'vertailu.png')
