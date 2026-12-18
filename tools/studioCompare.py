from PIL import Image, ImageDraw, ImageFont
from pathlib import Path
qa=Path(__file__).resolve().parents[1]/'qa'
image=Image.new('RGB',(1256,656),'#102e46');draw=ImageDraw.Draw(image)
font=ImageFont.truetype('C:/Windows/Fonts/segoeuib.ttf',17)
for i,t in enumerate(['Pituus  −100','Oletus','Pituus  +100','Terävyys  −100','Terävyys  +100']):
 draw.text((132+248*i,26),t,font=font,fill='#ffdc78',anchor='mm')
 for j,b in enumerate(['female','male']):
  im=Image.open(qa/f'sculpt-{b}-{i}.png').convert('RGB');image.paste(im.resize((243,276),Image.Resampling.LANCZOS),(11+i*248,50+j*282))
draw.text((14,632),'SUOMI-KESÄOLYMPIALAISET    /    Hahmostudio 2     •     Kasvojen pituus ja leuan terävyys',fill='#fdf6e1',font=font,anchor='lm')
image.save(qa/'Studio2-kasvot.jpg',quality=95)
