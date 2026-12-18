from PIL import Image, ImageDraw
from pathlib import Path
import sys

names = sys.argv[1:] or 'tee loose swim goth dress tennis micro mix'.split()
cols, w, h = (2 if len(names) <= 6 else 3), 570, 405
board = Image.new('RGB',(cols*w,((len(names)+cols-1)//cols)*h),'#203041')
for i,name in enumerate(names):
    file = Path('qa/sew-'+name+'.png')
    if not file.exists(): continue
    with Image.open(file) as im:
        y = i//cols*h
        board.paste(im.crop((0,100,900,710)).resize((w,h-20),Image.Resampling.LANCZOS),(i%cols*w,y+20))
        ImageDraw.Draw(board).text((i%cols*w+10,y+3),name)
board.save('qa/sew-sheet.png')
