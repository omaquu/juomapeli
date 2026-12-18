from PIL import Image
from pathlib import Path
qa = Path('qa')
sheet = Image.new('RGB',(1440,1397),'#fff8e6')
for i,name in enumerate(['hub','porch','track','gap']):
    frame=Image.open(qa/f'land-{name}.jpg')
    sheet.paste(frame.resize((720,406),Image.Resampling.LANCZOS),(720*(i%2),406*(i//2)))
sheet.paste(Image.open(qa/'refs.jpg').resize((1440,315)),(0,812))
sheet.paste(Image.open(qa/'land-motion.png'),(0,1127))
sheet.save(qa/'land-contact.jpg',quality=92)
