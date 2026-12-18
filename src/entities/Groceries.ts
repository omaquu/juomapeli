import * as THREE from 'three'
import { badge, handles, shell } from './grocery/Carrier'
import { food } from './grocery/Food'

/** Rigid carry prop in metres. Origin at the hand; +Z is the front. */
export function grocery(paper: boolean): THREE.Group {
  const root = new THREE.Group()
  root.name = paper ? 'kraft-groceries' : 'turquoise-tote'
  root.add(shell(paper), handles(paper), badge(), food())
  return root
}
