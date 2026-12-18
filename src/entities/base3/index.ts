import * as T from 'three'
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js'
import {hair} from './Hair'
import {surface,lashes} from './Features'

/** Aava — suunta +Z, silmien keskipisteiden puoliväli origossa. Oma geometria ja materiaalit per kutsu. */
export async function createPortrait():Promise<T.Group>{
  const {scene}=await new GLTFLoader().loadAsync(import.meta.env.BASE_URL+'portrait3/Aava.glb')
  scene.name='Aava'
  const previous=new Set<T.Material>()
  for(const [name,side] of [['Head',0],['Eye_L',1],['Eye_R',-1]] as const){
    const mesh=scene.getObjectByName(name) as T.Mesh
    previous.add(mesh.material as T.Material);surface(mesh,side)
  }
  previous.forEach(m=>m.dispose());scene.add(lashes(),hair())
  return scene
}
