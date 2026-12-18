import numpy as np
from pathlib import Path
import sys

def groups(path):
    offset=0
    points=[];tri=[];name=None
    for line in open(path,'rb'):
        if line.startswith(b'g default') and name:
            yield name,np.array(points),np.array(tri)
            offset+=len(points);points=[];tri=[];name=None
        elif line.startswith(b'v '):points.append([float(n) for n in line.split()[1:4]])
        elif line.startswith(b'g '):name=line.split()[1].decode()
        elif line.startswith(b'f '):
            v=[int(n.split(b'/')[0])-offset-1 for n in line.split()[1:]]
            tri.extend((v[0],v[j-1],v[j]) for j in range(2,len(v)))
    if name:yield name,np.array(points),np.array(tri)

if __name__=='__main__':
    path=Path(sys.argv[1]) if len(sys.argv)>1 else Path.home()/'Documents/Cartoon_Hairstyles_Pack/cartoonhairstyles.obj'
    data={}
    for i,(name,p,t) in enumerate(groups(path)):
        print(i, name, len(p),len(t), *np.round(np.r_[p.min(0),p.max(0)],3))
        assert t.min()>=0 and t.max()<len(p)
        data[name]=p
        data['t'+name]=t
    Path('qa').mkdir(exist_ok=True)
    np.savez('qa/portrait-input.npz',**data)
