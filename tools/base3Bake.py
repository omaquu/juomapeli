"""Run from repo root: python tools/base3Bake.py (NumPy). No body exported or drawn."""
from pathlib import Path
import hashlib, struct, json
import numpy as np

b=Path('refs/base3/Girl_Base_GLB.glb').read_bytes()
assert hashlib.sha256(b).hexdigest()=='05b9673460f23fc26ad57984e82fcb86b9b4dd195fde47431f91bf58459f7509'
n=struct.unpack_from('<I',b,12)[0];g=json.loads(b[20:20+n]);
def attr(i):
 a=g['accessors'][i];v=g['bufferViews'][a['bufferView']];return np.frombuffer(b,dtype={5123:'u2',5125:'u4',5126:'f4'}[a['componentType']],count=v['byteLength']//(2 if a['componentType']==5123 else 4),offset=28+n+v.get('byteOffset',0)).reshape((-1,3))
def xyz(i):return attr(i)[:,[0,2,1]]*[10,-10,10]-[0,1860.56,98.28]

# Original indexed triangle surface, apart from the one short open loop below the jaw.
def refine(p,t):
    edges=np.concatenate([t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]]); edges.sort(axis=1)
    u,rev,degree=np.unique(edges,axis=0,return_inverse=True,return_counts=True)
    i,j=u.T
    e=(p[i]+p[j])*.375
    np.add.at(e,rev.ravel(),p[t[:,[2,0,1]].T.ravel()]*.125)
    e[degree==1]=(p[i]+p[j])[degree==1]*.5
    sums=np.zeros_like(p)
    np.add.at(sums,i,p[j]);np.add.at(sums,j,p[i])
    k=np.bincount(u.ravel())[:,None]
    beta=(.625-(.375+.25*np.cos(2*np.pi/k))**2)
    s=p*(1-beta)+sums*(beta/k)
    s[u[degree==1]]=p[u[degree==1]]
    a,c,d=t.T;ac,cd,da=rev.reshape(3,-1)+len(p)
    return np.vstack([s,e]),np.vstack([np.c_[a,ac,da],np.c_[ac,c,cd],np.c_[da,cd,d],np.c_[ac,cd,da]])

def face():
    p=xyz(0); t=attr(3); t=t[p[t,1].min(axis=1)>-150]
    ids,t=np.unique(t,return_inverse=True); t=t.reshape(-1,3)
    p=p[ids]; x,y,z=p.T.copy(); w=abs(x)
    print('Head cut',p.min(axis=0),p.max(axis=0),len(t),'source triangles')
    # Silhouette and expression adjustments before subdivision, in mm.
    def mask(cx,cy,sx,sy):return np.exp(-((w-cx)/sx)**2-((y-cy)/sy)**2)*np.clip((z+15)/21,0,1)
    lip=mask(0,-72,31,14)
    p[:,0]+=x*.17*lip
    p[:,1]+=5.5*mask(23,-73,13,12)+1.2*mask(0,-72,21,18)
    p[:,2]+=-3.7*mask(0,-64,21,10)+2*mask(0,-79,19,6)-5*mask(0,-40,14,18)
    p[:,2]+=2.3*mask(0,-102,28,15)+1.5*mask(46,-26,20,19)
    p[:,1]+=2.1*mask(40,5,14,6)+1.2*mask(53,0,10,9)
    p[:,2]+=1.15*mask(38,5,22,6)
    for _ in range(2):p,t=refine(p,t)
    # Level the cut, not the actual chin.
    ed=np.concatenate([t[:,[0,1]],t[:,[1,2]],t[:,[2,0]]]);ed.sort(axis=1)
    u,c=np.unique(ed,axis=0,return_counts=True);rim=np.unique(u[c==1]);assert np.max(p[rim,1])<-120
    p[rim,1]=-162
    return p,t

def eye(k,side):
    p=xyz(k); t=attr(k+3)
    _,ids,r=np.unique(p.round(4),axis=0,return_index=True,return_inverse=True)
    p,t=refine(p[ids],r.ravel()[t]);p+=np.array([side*35.,0,0])-(p.max(axis=0)+p.min(axis=0))*.5
    return p,t

p,t=face()
chin=p[p[:,2]>0,1].min(); crown=p[:,1].max(); scale=.25/(crown-chin)
print('chin/crown (mm)',chin*scale*1000,crown*scale*1000)
# Store positions and indices only. The runtime generates normals and paint coordinates.
data=bytearray(); acc=[]; views=[]; meshes=[];nodes=[]
def store(a,is_pos):
    a=a.astype('<f4' if is_pos else '<u2');i=len(acc)
    acc.append(dict(bufferView=i,componentType=5126 if is_pos else 5123,count=len(a) if is_pos else a.size,type='VEC3' if is_pos else 'SCALAR'))
    if is_pos:acc[i].update(min=a.min(axis=0).tolist(),max=a.max(axis=0).tolist())
    views.append(dict(buffer=0,byteOffset=len(data),byteLength=a.nbytes,target=34962 if is_pos else 34963))
    data.extend(a.tobytes());data.extend(bytes(-len(data)%4));return i
for name,(points,tri) in [('Head',(p,t)),('Eye_L',eye(4,1)),('Eye_R',eye(8,-1))]:
    print(name,len(points),len(tri));assert len(points)<65536 and tri.max()<len(points)
    nodes.append(dict(name=name,mesh=len(meshes)))
    meshes.append(dict(primitives=[dict(attributes={'POSITION':store(points*scale,True)},indices=store(tri,False))]))
spec=dict(asset={'version':'2.0'},scene=0,scenes=[{'nodes':[0,1,2]}],nodes=nodes,meshes=meshes,buffers=[dict(byteLength=len(data))],bufferViews=views,accessors=acc)
j=json.dumps(spec,separators=(',',':')).encode();j+=b' '*(-len(j)%4)
out=Path('public/portrait3/Aava.glb');out.parent.mkdir(exist_ok=True)
out.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(j)+len(data),len(j),b'JSON')+j+struct.pack('<I4s',len(data),b'BIN\0')+data)
