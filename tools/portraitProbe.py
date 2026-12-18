import numpy as np
import json
from PIL import Image,ImageDraw
from collections import Counter
from pathlib import Path

def chart():
    obj=np.load('qa/portrait-input.npz')
    out=Image.new('RGB',(1400,15*137),'#1c1c30');d=ImageDraw.Draw(out)
    for i,k in enumerate(sorted([n for n in obj.files if not n.startswith('t')])):
        p=obj[k]; t=obj['t'+k];x=i%7*200;y=i//7*137
        mid=(p.min(0)+p.max(0))/2;cl=(p-mid)*2.1
        for h in range(2):
            v=cl[:,[0 if not h else 2,1,2 if not h else 0]];v[:,0]+=x+(50 if not h else 150);v[:,1]=y+69-v[:,1]
            for j in np.argsort(v[:,2]):
                b=int(np.clip(140+v[j,2]*3,25,255));d.point((v[j,0],v[j,1]),(b,b,255 if not h else b))
        d.text((x+1,y+1),k[-3:],fill='orange')
    out.save('qa/portrait-probe.png')

def comps(n,t):
    ids=np.arange(n)
    def root(i):
        while ids[i]!=i:i=ids[i]
        return i
    for a,b,c in t:
        ids[root(b)]=root(a);ids[root(c)]=root(a)
    return np.array([root(i) for i in range(n)])

def heads():
    out=Image.new('RGB',(1280,1280),'#1c1c30');d=ImageDraw.Draw(out)
    for i,k in enumerate('fm'):
        obj=json.load(open('qa/portrait-'+k+'.json'));p=np.array(obj['pos']);t=np.array(obj['index']).reshape(-1,3)
        ids=comps(len(p),t)
        print(k, len(set(ids)))
        for a,b in Counter(ids).most_common(20):
            print(a,b,p[ids==a].min(0).round(1),p[ids==a].max(0).round(1))
        edges=Counter(tuple(sorted((r[j],r[(j+1)%3]))) for r in t for j in range(3))
        for h in range(2):
            v=p[:,[0 if not h else 2,1,2 if not h else 0]]*2.35;v[:,0]+=320+h*640;v[:,1]=i*640+370-v[:,1]
            for j in range(-120,121,20):
                y=i*640+370-j*2.35;d.line([(h*640,y),(h*640+640,y)],fill='#46425a');d.text((h*640,y),str(j))
            for a,b in edges:
                c=int(np.clip(110+v[a,2]*.55,28,255));d.line([tuple(v[a,:2]),tuple(v[b,:2])],fill=(c,c,c) if edges[a,b]==2 else 'orange',width=1 if edges[a,b]==2 else 2)
    out.save('qa/portrait-skulls.png')
if __name__=='__main__':
    import sys
    if 'skulls' in sys.argv:heads()
    else:chart()
