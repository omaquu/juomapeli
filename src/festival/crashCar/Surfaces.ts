// Helsinki Wheelman 3.3 · garage/Surfaces — paikallinen romurallisovitus.
import * as T from 'three'
// Bake parts of the same finish into one indexed, vertex-tinted draw per moving pivot.
// Sample an authored ring stack. Columns wrap; use separate flat cap vertices.
export function loft(rows:number,n:number,sample:(row:number,j:number)=>number[],caps=true){
 const g=new T.BufferGeometry(),v:number[]=[],uv:number[]=[],index:number[]=[]
 for(let i=0;i<rows;i++)for(let j=0;j<n;j++){
   v.push(...sample(i,j));uv.push(j/n,i/(rows-1))
   if(i){const a=(i-1)*n+j,b=(i-1)*n+(j+1)%n;index.push(a,a+n,b,b,a+n,b+n)}
 }
 if(caps)for(const i of [0,rows-1]){
   const start=v.length/3
   for(let j=0;j<n;j++){const p=sample(i,j);v.push(...p);uv.push(p[0],p[2])}
   for(let j=1;j<n-1;j++)index.push(start,start+j+(i?1:0),start+j+(i?0:1))
 }
 g.setAttribute('position',new T.Float32BufferAttribute(v,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(index);g.computeVertexNormals();return g
}
const bevel=loft(4,8,(i,j)=>{
 const [x,z]=[[1,.71],[.71,1],[-.71,1],[-1,.71],[-1,-.71],[-.71,-1],[.71,-1],[1,-.71]][j],r=[.446,.5,.5,.446][i]
 return [x*r,[-.5,-.4,.4,.5][i],z*r]
})
const tube=new T.CylinderGeometry(.5,.5,1,8)
const basis = new T.Vector3(), matrix = new T.Matrix4(), normal = new T.Matrix3()
const rgb = new T.Color(), q = new T.Quaternion(), e = new T.Euler()
export class Batch {
  private pos:number[]=[]
  private normals:number[]=[]
  private uv:number[]=[]
  private colors:number[]=[]
  private index:number[]=[]
  private panels=false
  add(g:T.BufferGeometry,c:number,x=0,y=0,z=0,rx=0,ry=0,rz=0,w=1,h=1,d=1) {
    const {position,normal:n,uv}=g.attributes, base=this.pos.length/3
    matrix.makeRotationFromQuaternion(q.setFromEuler(e.set(rx,ry,rz))).scale(basis.set(w,h,d)).setPosition(x,y,z)
    normal.getNormalMatrix(matrix)
    rgb.setHex(c)
    for(let i=0;i<position.count;i++) {
      basis.fromBufferAttribute(position,i).applyMatrix4(matrix)
      this.pos.push(basis.x,basis.y,basis.z)
      basis.fromBufferAttribute(n,i).applyNormalMatrix(normal)
      this.normals.push(basis.x,basis.y,basis.z)
      this.uv.push(uv.getX(i),uv.getY(i))
      this.colors.push(rgb.r,rgb.g,rgb.b)
    }
    const count=g.index?.count??position.count
    for(let i=0;i<count;i++)this.index.push(base+(g.index?.getX(i)??i))
  }
  // Indexed parametric panel with independently shaded borders. U cross V points out.
  patch(cols:number,rows:number,colour:number|((u:number,v:number)=>number),
        point:(u:number,v:number)=>number[],flip=false) {
    this.panels=true
    const base=this.pos.length/3, stride=cols+1
    for(let j=0;j<=rows;j++)for(let i=0;i<=cols;i++){
      const u=i/cols,v=j/rows
      this.pos.push(...point(u,v));this.uv.push(u,v)
      rgb.setHex(typeof colour==='number'?colour:colour(u,v))
      this.colors.push(rgb.r,rgb.g,rgb.b);this.normals.push(0,0,0)
      if(i&&j){
        const a=base+(j-1)*stride+i-1,b=a+1,c=a+stride,d=c+1
        if(flip)this.index.push(a,c,b,b,c,d)
        else this.index.push(a,b,c,b,d,c)
      }
    }
  }
  box(c:number,x:number,y:number,z:number,w:number,h:number,d:number,rx=0,ry=0,rz=0) {
    this.add(bevel,c,x,y,z,rx,ry,rz,w,h,d)
  }
  rod(c:number,a:number[],b:number[],w:number,d=w) {
    const delta = new T.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]), len=delta.length()
    e.setFromQuaternion(q.setFromUnitVectors(basis.set(0,1,0),delta.normalize()))
    this.add(tube,c,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,e.x,e.y,e.z,w,len,d)
  }
  geometry() {
    const g=new T.BufferGeometry()
    for(const [key,arr,size] of [['position',this.pos,3],['normal',this.normals,3],['uv',this.uv,2],['color',this.colors,3]] as const)
      g.setAttribute(key,new T.Float32BufferAttribute(arr,size))
    g.setIndex(this.index)
    if(this.panels)g.computeVertexNormals()
    return g
  }
  mount(root:T.Object3D,name:string,settings:T.MeshStandardMaterialParameters={}) {
    const mesh=new T.Mesh(this.geometry(),new T.MeshStandardMaterial({vertexColors:true,...settings}))
    mesh.name=name
    mesh.castShadow=mesh.receiveShadow=true
    root.add(mesh)
    return mesh
  }
}

