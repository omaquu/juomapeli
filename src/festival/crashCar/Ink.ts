// Helsinki Wheelman 3.3 · core/Ink — paikallinen romurallisovitus.
import * as T from "three";
// Backface shell extruded in view space, not model space: remains constant on stretched instances.
const black = new T.MeshBasicMaterial({
  color: 0x100f20,
  side: T.BackSide,
  polygonOffset: true,
  polygonOffsetFactor: 1,
  polygonOffsetUnits: 1,
});
black.onBeforeCompile = (s) => {
  s.vertexShader = s.vertexShader.replace(
    "#include <project_vertex>",
    `#include <project_vertex>
vec3 inkNormal=normal;
#ifdef USE_INSTANCING
  mat3 im=mat3(instanceMatrix);inkNormal/=max(vec3(.000001),vec3(dot(im[0],im[0]),dot(im[1],im[1]),dot(im[2],im[2]))); inkNormal=im*inkNormal;
#endif
vec3 vInk=normalMatrix*inkNormal;vInk/=max(length(vInk),.0001);
vec2 pen=vInk.xy;pen/=max(length(pen),.33);gl_Position.xy+=pen*min(.037,max(.0002,gl_Position.w*.0038))*vec2(projectionMatrix[0][0]/projectionMatrix[1][1],1.);
`,
  );
};
function ramp(mat: T.MeshStandardMaterial) {
  if (mat.userData.ink) return;
  mat.userData.ink = true;
  const original = mat.onBeforeCompile.bind(mat),
    cache = mat.customProgramCacheKey();
  mat.customProgramCacheKey = () => cache + "-ink3";
  mat.onBeforeCompile = (s, r) => {
    original(s, r);
    s.fragmentShader = s.fragmentShader.replace(
      "#include <opaque_fragment>",
      `
float inkL=dot(outgoingLight,vec3(.2126,.7152,.0722));
float band=.55+.23*smoothstep(.04,.053,inkL)+.22*smoothstep(.145,.173,inkL)+.17*smoothstep(.39,.425,inkL);
vec3 inkFill=outgoingLight*vec3(.96,.995,1.07)*band+vec3(.008,.009,.021)*(1.-smoothstep(.0,.2,inkL));
float edge=smoothstep(.67,.78,1.-abs(dot(normal,normalize(vViewPosition+vec3(.00001)))));
outgoingLight=mix(inkFill,inkFill*.24,edge*.65)+.04*totalEmissiveRadiance;
#include <opaque_fragment>`,
    );
  };
  mat.needsUpdate = true;
}
export function comic(car:T.Group){
 for(const body of car.children){
  if(!(body instanceof T.Mesh)||!(body.material instanceof T.MeshStandardMaterial))continue
  ramp(body.material)
  if(body.name!=='Chassis'&&body.name!=='Glazing'&&!body.name.startsWith('Wheel_'))continue
  const contour=new T.Mesh(body.geometry,black)
  contour.name='Ink contour';contour.renderOrder=-2;body.add(contour)
 }
}
