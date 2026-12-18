# Run node tools/portraitHead.mjs, then python tools/portraitBake.py.
# Retain the supplied outer face, jaw and ears at original socket scale.
# The FBX iris/sclera materials were separate open discs: close their
# sockets at the existing lid loops so expressions can share one UV chart.
from portraitProbe import comps, Counter, Path, json, np
import struct

def boundary(t):
    edges=Counter(tuple(sorted((r[j],r[(j+1)%3]))) for r in t for j in range(3))
    return [(a,b) for r in t for a,b in zip(r,np.roll(r,-1)) if edges[tuple(sorted((a,b)))]==1]

def build(s):
    obj=json.load(open('qa/portrait-'+s+'.json'))
    p=np.array(obj['pos']); t=np.array(obj['index']).reshape(-1,3)
    ids=comps(len(p),t)
    t=t[ids[t[:,0]]==Counter(ids).most_common()[0][0]]
    if s=='f':
        inner=[a for a,b in boundary(t) if p[a,1]>-50 and p[a,2]>30]
        assert len(inner)==28
        t=t[~np.isin(t,inner).any(1)]
        edges=boundary(t)
        for side in (-1,1):
            c=len(p);p=np.vstack((p, [side*46,-19,69.8]))
            t=np.vstack((t,[(b,a,c) for a,b in edges if p[a,1]>-50 and p[a,2]>30 and p[a,0]*side>0]))
        # A tiny underlay behind the narrow open seam of the lips.
        c=len(p);p=np.vstack((p,[0,-84,83]))
        t=np.vstack((t,[(b,a,c) for a,b in edges if -86<p[a,1]<-82 and p[a,2]>78]))
    # Stop on the neck and preserve the original chin, not the shoulders.
    x,y,z=p[t].mean(axis=1).T
    keep=(y>-91) | ((z>0)&(y>-123)) if s=='f' else (y>-85) | ((z>0)&(y>-144))
    t=t[keep]
    if s=='m':
        # The GLB has no ears. Reuse the supplied FBX pinnae rather than
        # displacing the male profile or stretching a sphere at its sides.
        src=json.load(open('qa/portrait-f.json'))
        ear=np.array(src['pos']);faces=np.array(src['index']).reshape(-1,3)
        sides=ear[faces]
        mask=(abs(sides[:,:,0]).min(1)>80)&(sides[:,:,1].max(1)<16)&(sides[:,:,2].max(1)<0)&(sides[:,:,2].min(1)>-70)
        ear[:,0]=np.sign(ear[:,0])*(np.abs(ear[:,0])*.79-6)
        ear[:,1]=ear[:,1]*.88-6;ear[:,2]=ear[:,2]*.86+13
        t=np.vstack((t,faces[mask]+len(p)));p=np.vstack((p,ear))
    used,idx=np.unique(t.flatten(),return_inverse=True)
    print(s,len(used),len(t),p[used].min(0),p[used].max(0))
    return struct.pack('<II',len(used),len(idx))+(p[used]*.001).astype('<f4').tobytes()+idx.astype('<u2').tobytes()+bytes(2*(len(idx)%2))

Path('public/hair').mkdir(parents=True,exist_ok=True)
Path('public/hair/heads.bin').write_bytes(build('f')+build('m'))
