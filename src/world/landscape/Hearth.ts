import * as T from 'three'
import { Build, clock, pick, rand } from './Build'

export function hearth(b: Build, root: T.Group) {
  const r = rand(981),
    x = 2.93,
    z = -2.24,
    stone = () => pick(r, [0x98675b, 0xb4694b, 0xae5235, 0xa95236, 0xc96a49, 0x96432f])
  const iron = 0x302a31
  b.box(0x706269, x, 0.084, z, 2.52, 0.168, 1.9)
  b.box(0x341e22, x, 0.89, z - 0.37, 2.04, 1.6, 0.47)
  for (let i = 0; i < 9; i++) {
    const y = 0.26 + 0.19 * i
    if (i > 0 && i < 6) for (const s of [-1, 1]) b.put('round', stone(), x + s * 0.896, y, z, 0.444, 0.185, 1.13)
    else for (let j = 0; j < 5; j++) b.put('round', stone(), x + (j - 2) * 0.446, y, z, 0.44, 0.185, 1.13)
  }
  b.box(0x512d21, x, 1.94, z, 2.46, 0.163, 1.33)
  b.box(0xbe7135, x, 2.035, z, 2.57, 0.087, 1.42)
  b.box(0xffdfad, x, 3.39, z - 0.144, 1.49, 2.63, 0.88)
  b.box(iron, x, 0.364, z, 1.4, 0.09, 1.16)
  for (const s of [-1, 1]) b.box(iron, x + s * 0.668, 0.918, z + 0.572, 0.066, 1.086, 0.072)
  b.box(iron, x, 1.387, z + 0.574, 1.39, 0.093, 0.076)
  for (let i = 0; i < 4; i++) {
    const dx = (i - 1.5) * 0.255
    b.line(0x54211a, [x + dx, 0.48, z + 0.43], [x + dx * 0.42, 0.63, z - 0.18], 0.235)
    b.line(0xc67635, [x + dx, 0.48, z + 0.434], [x + dx, 0.48, z + 0.453], 0.167)
  }
  // Trophy with a stepped foot and curved handles on the mantel.
  b.box(iron, x, 2.157, z + 0.4, 0.49, 0.147, 0.38)
  const gold = 0xffac20
  b.put('pole', gold, x, 2.32, z + 0.41, 0.119, 0.23, 0.119)
  b.put('orb', gold, x, 2.53, z + 0.41, 0.47, 0.42, 0.47)
  b.put('pole', gold, x, 2.68, z + 0.41, 0.51, 0.19, 0.51)
  b.put('pole', 0xffd741, x, 2.782, z + 0.41, 0.54, 0.052, 0.54)
  for (const s of [-1, 1]) b.put('ring', gold, x + s * 0.269, 2.599, z + 0.41, 0.266, 0.331, 0.24, 0, 0, -s * 0.34)
  // Animated nested tongues, with transparent gaps through to the logs.
  const flames = new T.Mesh(
    new T.PlaneGeometry(1.26, 0.924),
    new T.ShaderMaterial({
      side: T.DoubleSide,
      transparent: true,
      depthWrite: false,
      uniforms: { t: clock },
      vertexShader: `varying vec2 p;void main(){p=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec2 p;uniform float t;
      void main(){
        float y=p.y;float x=p.x+.071*y*sin(10.*y-5.*t)+.035*sin(14.*y-4.*t+7.*p.x);
        float v=-1.;
        for(int i=0;i<5;i++){
          float k=float(i),h=.48+.32*sin(k*.77)+.12*sin(7.*k+5.*t);
          float q=x-(k*.17+.16)-.07*y*cos(t*4.+k);
          float a=1.-length(vec2(q/(.146-.09*y),y/h));
          v=max(v,a);
        }
        v+=.042*sin(35.*x+7.*t-31.*y);
        vec3 col=mix(vec3(2.,.087,.004),vec3(2.,.65,.018),smoothstep(.052,.32,v));
        col=mix(col,vec3(2.,1.4,.52),smoothstep(.38,.57,v));
        gl_FragColor=vec4(col,smoothstep(.0,.045,v)*smoothstep(.0,.081,y));
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }),
  )
  flames.position.set(x, 0.888, z + 0.396)
  root.add(flames)
  const light = new T.PointLight(0xff6524, 3.5, 4.2, 1.7)
  light.position.set(x, 0.9, z + 0.88)
  root.add(light)
  return light
}
