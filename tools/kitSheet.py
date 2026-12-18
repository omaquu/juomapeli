"""Contact sheet of actual Playwright frames. Run after node tools/kitQA.mjs."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

out = Path('qa')
frames = [('race','Kisapaita ja shortsit'),('jacket','Tuulipuku'),('suomi','Suomi-verkkarit'),('summer','Kesäasu'),('tights','Verkkopaita ja trikoot'),('mix','Suomi-takki ja shortsit'),('base','Urheilualusasu'),('run','Juoksu'),('jump','Hyppy'),('sprint','Pikajuoksu'),('rider','Kantoasento'),('crawl','Ryömintä')]
w,h=490,425
sheet=Image.new('RGB',(3*w,4*(h+35)),'#192748')
draw=ImageDraw.Draw(sheet)
font=ImageFont.truetype('arialbd.ttf',17)
for i,(file,label) in enumerate(frames):
    with Image.open(out/f'kit-{file}.png') as capture:
        x,y=(i%3)*w,(i//3)*(h+35)
        sheet.paste(capture.resize((w,h),Image.Resampling.LANCZOS),(x,y))
        draw.text((x+15,y+h+7),label,fill='#fcfffa',font=font)
sheet.save(out/'kit-review.jpg',quality=93,subsampling=0)
