import * as T from 'three'
import {cel} from '../core/ShaderLibrary'

// A webbing loop bridging each tote handle over the shoulder, in actor metres.
export function harness(side:number,paper:boolean){
  const path=new T.CatmullRomCurve3([
    new T.Vector3(side*.207,1.42,-.15),new T.Vector3(side*.178,1.465,-.089),
    new T.Vector3(side*.16,1.45,.006),new T.Vector3(side*.16,1.33,.102),
    new T.Vector3(side*.197,1.222,.038),new T.Vector3(side*.217,1.19,-.104),new T.Vector3(side*.207,1.25,-.215)
  ])
  const mesh=new T.Mesh(new T.TubeGeometry(path,24,.014,7,false),cel(paper?'#a6612d':'#135456'))
  mesh.name='Kantohihna';mesh.visible=false
  return mesh
}
