import * as T from 'three'

// A fitted, opaque warm-up jacket for the isolated head study.
export function studyCollar(){
 const group=new T.Group()
 const loft=(tint:number,rows:number[][])=>{
  const vertices:number[]=[],triangles:number[]=[]
  for(const [j,[height,width,depth,drop]] of rows.entries())for(let i=0;i<64;i++){
   const a=i*Math.PI/32, sin=Math.sin(a),cos=Math.cos(a)
   vertices.push(width*sin,height-drop*sin*sin,-.066+depth*cos)
   if(j){const n=j*64+i,m=j*64+(i+1)%64;triangles.push(n-64,n,m,m,m-64,n-64)}
  }
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));g.setIndex(triangles);g.computeVertexNormals()
  group.add(new T.Mesh(g,new T.MeshStandardMaterial({color:tint,side:T.DoubleSide,roughness:.71})))
 }
 loft(0x192c43,[[-.128,.032,.04,0],[-.128,.056,.055,0],[-.134,.063,.06,0],[-.17,.071,.073,0],[-.177,.136,.092,.012],[-.19,.196,.12,.026],[-.27,.232,.15,.036]])
 loft(0xffcc79,[[-.133,.0634,.0603,0],[-.137,.0644,.0615,0]])
 loft(0xe4ddca,[[-.18,.158,.099,.017],[-.185,.173,.108,.021]])
 const ring=new T.Mesh(new T.TorusGeometry(.009,.0016,7,32),new T.MeshStandardMaterial({color:0xe9b967,metalness:.45,roughness:.38}))
 ring.position.set(0,-.153,.007);group.add(ring)
 return group
}
