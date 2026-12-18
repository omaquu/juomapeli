"""Assemble real 4.7 / 4.8 render crops at matching poses without retouching."""
from PIL import Image,ImageDraw,ImageFont
from pathlib import Path
import sys
root=Path(__file__).resolve().parents[1]/'qa'
old=Image.open(root/'fit48-before.png')
now=Image.open(root/f'fit48-{sys.argv[1]}.png')
sheet=Image.new('RGB',(1260,848),'#102033');draw=ImageDraw.Draw(sheet)
font=ImageFont.truetype('C:/Windows/Fonts/segoeuib.ttf',21)
for i,(src,col,row,label) in enumerate([(old,0,1,'4.7   /   Verkkopaita'),(now,0,1,'4.8   /   Verkkopaita'),(now,0,2,'4.8   /   Sivulta'),(now,0,3,'4.8   /   Selästä'),(now,0,4,'Kuiva'),(now,1,4,'Hikinen'),(now,2,4,'Vedestä nousu'),(now,3,4,'Kyynärvarret   +100')]):
    x=6+312*(i%4);y=4+420*(i//4)
    draw.text((x+10,y+11),label,font=font,fill='#8cddce' if i else '#c1cbdb')
    sheet.paste(src.crop((col*312+2,row*366,col*312+310,row*366+366)),(x+2,y+46))
sheet.save(root/'Huippu-4.8-sovitus.png')
