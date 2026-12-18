import { Mesh, Points, Line, Sprite, Object3D, Texture, Material, BufferGeometry, InstancedMesh } from 'three'
export function release(o: Object3D) {
  const assets = new Set<Texture | BufferGeometry | Material | InstancedMesh>()
  o.traverse((child) => {
    if (child instanceof Mesh || child instanceof Points || child instanceof Line || child instanceof Sprite) {
      if (child instanceof InstancedMesh) assets.add(child)
      if(!(child instanceof Sprite))assets.add(child.geometry)
      for (const m of [child.material].flat()) {
        assets.add(m)
        for (const v of Object.values(m)) if (v instanceof Texture) assets.add(v)
      }
    }
  })
  assets.forEach((a) => a.dispose())
  o.removeFromParent()
}