import * as T from 'three'
import { Art, cream, flat, gold, group, ink, put, ring, V } from './art'
import { course } from './course'
import { clamp, Play, random } from './play'

function lakeLight(q: Play) {
  const clock = { value: 0 },
    fog = q.a.scene.fog as T.Fog
  const water = new T.ShaderMaterial({
    uniforms: { clock, haze: { value: fog.color } },
    vertexShader: `varying vec3 world;
      void main(){world=(modelMatrix*vec4(position,1.)).xyz;
      gl_Position=projectionMatrix*viewMatrix*vec4(world,1.);}`,
    fragmentShader: `uniform float clock; uniform vec3 haze; varying vec3 world;
      float ripple(vec2 p,float t){
        p+=.55*sin(p.yx*1.72+t);
        return .25*(sin(p.x*3.+t)+sin(p.y*3.7-t)+sin(dot(p,vec2(2.4,1.4))+t*.72)+sin(dot(p,vec2(-1.,3.))+t*.85));
      }
      void main(){
        vec2 p=world.xz; float t=clock*.65;
        float c=ripple(p,t),glow=smoothstep(-.4,.85,ripple(p*.32,t*.7));
        float web=pow(max(0.,1.-abs(c)),9.);
        vec3 sand=mix(vec3(.015,.16,.18),vec3(.39,.64,.41),glow*.84+.16*sin(p.y*.82));
        vec3 col=sand+vec3(.42,.82,.59)*web*(.18+glow*.72);
        gl_FragColor=vec4(mix(col,haze,smoothstep(5.,29.,distance(cameraPosition,world))),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  put(q.root, new T.PlaneGeometry(130, 130), water, 0, 0, -18).rotation.x = -Math.PI / 2
  const rays = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { clock },
    vertexShader: `varying vec2 v;void main(){v=uv;vec3 p=position;p.x+=.45*p.y;
      gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
    fragmentShader: `varying vec2 v;uniform float clock;
      void main(){float k=pow(max(0.,sin(3.14159*v.x)),3.)*pow(v.y,1.4);
        gl_FragColor=vec4(.42,.94,1.,k*(.24+.085*sin(v.x*25.+clock*.84)));}`,
  })
  const r = random(73)
  for (let i = 0; i < 56; i++) put(q.root, new T.PlaneGeometry(1 + r() * 4, 13), rays, (r() - 0.5) * 48, 6.6, 2 - r() * 56)
  return (t: number) => (clock.value = t)
}
function wildlife(q: Play) {
  const { root, art: a, p } = q,
    r = random(q.a.seed ^ 155)
  for (let i = 0; i < 610; i++) {
    const x = r() * 60 - 30,
      z = 12 - r() * 68,
      s = 0.14 + r() ** 3 * 0.9
    if (Math.hypot(x - q.target.position.x, z - q.target.position.z) < 1.9) continue
    a.blob(x, z, 0.9 * s, 0.72 * s)
    a.part('stone', [0x23505e, 0x596f75, 0x688887][i % 3], x, 0.16 * s, z, s, 0.6 * s, 0.82 * s, 0.2, r() * 3)
    if (i % 3 === 0)
      for (let k = -2; k <= 2; k++) {
        const h = 0.25 + r() * 0.84
        a.part('cone', k % 2 ? 0x2aae88 : 0x87ce53, x + k * 0.17, h, z + 0.42, 0.12, 2 * h, 0.1, -0.28 * k + 0.1)
      }
  }
  const shoal = Array.from({ length: 6 }, (_, i) => {
    const g = group(root),
      art = new Art()
    for (let k = 0; k < 8; k++) {
      const x = r() * 5,
        y = r() * 1.75,
        z = r() * 3
      art.part('orb', i % 2 ? 0xff9842 : 0xb6efe0, x, y, z, 0.35, 0.15, 0.077)
      art.part('cone', 0xee633d, x - 0.38, y, z, 0.15, 0.21, 0.08, -Math.PI / 2)
      art.part('orb', ink, x + 0.2, y + 0.03, z + 0.077, 0.037, 0.037, 0.024)
      for (let j = 0; j < 3; j++) art.part('orb', 0x2c727d, x - j * 0.073, y + 0.03, z, 0.026, 0.13 - j * 0.015, 0.081)
    }
    art.flush(g)
    return g
  })
  const bubbles = new T.InstancedMesh(new T.TorusGeometry(1, 0.088, 4, 10), flat(0xc0feff, 0.65), 98)
  const m = new T.Object3D()
  bubbles.frustumCulled = false
  root.add(bubbles)
  return (t: number) => {
    shoal.forEach((g, i) => g.position.set(((t * 1.55 + i * 12 + 19) % 40) - 20, 1.5 + Math.sin(i + t) + i * 0.45, -3 - i * 7))
    for (let i = 0; i < bubbles.count; i++) {
      const h = (t * 1.52 + i * 3.93) % 9,
        s = 0.024 + 0.046 * Math.sin(i) ** 2
      if (i < 14) m.position.set(p.x + 0.15 * Math.sin(i + t * 5), p.y + 0.32 + h * 0.54, p.z - 0.37 + 0.15 * Math.cos(i))
      else m.position.set(Math.sin(i * 17) * 20 + 0.18 * Math.sin(t + i), h, 5 - ((i * 7.7) % 54))
      m.scale.setScalar(s)
      m.updateMatrix()
      bubbles.setMatrixAt(i, m.matrix)
    }
    bubbles.instanceMatrix.needsUpdate = true
  }
}
export function dive(q: Play) {
  q.light(0x085778, 0x085778, 27, 0xacfaff, 0x47c7cf)
  const { p, root, target, art: a } = q,
    surface = 6
  p.y = surface
  q.swimming = true
  target.position.copy(course(q.a.seed).lake)
  const pulse = ring(target, 1, gold),
    bottle = a.bottle(target, 0, 0.1, 0, 1.3)
  const mark = put(target, new T.OctahedronGeometry(0.17), flat(0xffed55), 0, 1.7, 0)
  a.part('post', ink, 0, 0.56, -0.11, 0.12, 0.62, 0.12, 0, 0, Math.PI / 2)
  a.part('post', gold, 0, 0.56, -0.11, 0.125, 0.43, 0.125, 0, 0, Math.PI / 2)
  a.box(cream, 0, 0.48, -0.13, 0.33, 0.15, 0.12)
  a.flush(q.player)
  const lights = lakeLight(q),
    life = wildlife(q),
    v = new V()
  let air = 20,
    carrying = false
  q.a.hint('WASD / nuolet · Q alas · E pintaan · välilyönti poimii pullon')
  return (dt: number) => {
    const t = q.time,
      k = q.a.keys,
      dy = Number(k.has('KeyE') || (k.has('Space') && carrying)) - Number(k.has('KeyQ') || q.slow)
    const current = (1 - p.y / surface) * Math.sin(t * 1.13 + p.z * 0.15) * 0.71
    v.lerp(new V(q.dx * 4.35 + current, dy * 2.9, q.dz * 4.35), 1 - Math.exp(-dt * 5.7))
    p.addScaledVector(v, dt)
    p.x = clamp(p.x, -21, 21)
    p.y = clamp(p.y, 0.43, surface)
    p.z = clamp(p.z, -42, 5)
    q.pitch = -v.y * 0.14 * clamp(Math.min(p.y - .43, surface - p.y),0,1)
    q.roll = Math.sin(t * 4.6) * 0.12
    q.pose(dt, v.x, v.z)
    if (p.y > surface - 0.16) air = Math.min(20, air + dt * 9)
    else air = Math.max(0, air - dt)
    const distance = Math.hypot(p.x - target.position.x, p.z - target.position.z)
    const near = distance < 1.6 && p.y < 1.65
    pulse.scale.setScalar(1 + 0.12 * Math.sin(t * 4))
    mark.position.y = 1.75 + 0.16 * Math.sin(t * 3)
    lights(t)
    life(t)
    q.camera(dt, 2.7, 5.5, 1.85, -0.56)
    if (!carrying && near && q.a.taps.has('Space')) {
      carrying = true
      target.visible = false
      q.player.add(bottle)
      bottle.position.set(0.32, 0.33, 0.2)
      bottle.scale.setScalar(0.52)
      bottle.rotation.x = 1.43
      q.a.hint('Pidä E pohjassa · tuo pullo pintaan ennen kuin ilma loppuu')
    }
    const heading = q.point()
    q.pointer.visible = !carrying && distance > 1.3
    q.a.status(
      carrying
        ? 'Pullo mukana · E pintaan'
        : near
          ? 'Välilyönti · poimi pullo'
          : distance < 1.6
            ? 'Q · sukella pohjaan'
            : `Kaiku ${heading}`,
      `Ilma ${Math.ceil(air)} s · syvyys ${(surface - p.y).toFixed(1)} m · ${t.toFixed(1)} s`,
      air / 20,
    )
    if (carrying && p.y >= surface - 0.08)
      q.end(Math.max(320, 1480 - t * 22 + air * 4), `Pullo pinnalla · ${t.toFixed(1)} s · ilmaa ${Math.ceil(air)} s`)
    else if (air <= 0 || t >= 55)
      q.end(carrying ? 240 : Math.max(0, 110 - distance * 5), air <= 0 ? 'Ilma loppui – vene poimi sinut kyytiin' : 'Aika loppui')
  }
}
