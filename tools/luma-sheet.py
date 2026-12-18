"""Build Finnish comparisons from the captured browser pixels (Pillow)."""
from pathlib import Path
from PIL import Image, ImageChops, ImageStat, ImageDraw, ImageFont

qa = Path(__file__).resolve().parents[1] / 'qa'

def img(s):
    return Image.open(qa / ('luma-' + s)).convert('RGB')

def board(name, rows):
    h = sum(block.height + 52 for _, block in rows)
    width = max(block.width for _, block in rows)
    out = Image.new('RGB', (width,h), '#102d48')
    pen = ImageDraw.Draw(out)
    try:
        face = ImageFont.truetype('segoeuib.ttf', 23)
    except OSError:
        face = ImageFont.load_default(size=20)
    y = 0
    for caption, block in rows:
        pen.text((20, y+10), caption, fill='#ffca44', font=face)
        out.paste(block,(0,y+52))
        y += block.height+52
    out.save(qa / f'luma-{name}.jpg',quality=96,subsampling=0)


def row(*pictures):
    out = Image.new('RGB',(sum(i.width for i in pictures),max(i.height for i in pictures)),'#102d48')
    x = 0
    for i in pictures:
        out.paste(i,(x,0))
        x+=i.width
    return out

before, after = img('before.jpg'), img('game-hub.png')
board('valo', [('Mökki  /  Ennen',before),('Mökki  /  Ikkunavalo ja takan hehku',after)])
board('ranta', [('Ikkunan varjo  /  Sisällä',img('window.png')),('Päivänvalo  /  Terassilla',img('game-porch.png'))])
for region in [(130,455,270,560),(74,140,124,212),(730,148,819,232)]:
    print(region, [round(ImageStat.Stat(p.convert('L').crop(region)).mean[0],1) for p in (before,after)])

def actor(n,level):
    return img(f'{n}-{level}.png').crop((185,0,685,720))

def pair(n):
    a,b=actor(n,0),actor(n,100)
    delta=ImageChops.difference(a,b)
    print(n, 'mean RGB delta',ImageStat.Stat(delta).mean)
    assert sum(ImageStat.Stat(delta).mean)>5
    return row(a,b)

board('anime', [('Animevarjostus  /  0 %                                        100 %',pair('face')), ('GLB  /  0 %                                                            100 %',pair('cel')),('FBX  /  0 %                                                            100 %',pair('fbx'))])
board('asetukset', [('Grafiikka  /  Työpöytä ja puhelin',row(img('game-settings.png'),img('game-settings-phone.png').resize((333,720))))])
board('saa', [('Pouta   /   Puuskat   /   Sade',row(*[img(f'race-{s}.png').resize((520,293)) for s in ('clear','wind','rain')])),('Myrsky   /   Lumi   /   Paluu mökille',row(*[img(f'{s}.png').resize((520,293)) for s in ('race-storm','race-snow','restored')]))])
