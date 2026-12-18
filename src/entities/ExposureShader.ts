// All procedural frequencies are in the athlete's metre-scale rest frame.
// Only the receiving slope uses deformed normals, transformed back to world up.
export const surfaceFunctions = `
varying vec3 vRestPoint;
varying float vRestSlope;
uniform vec4 uCoat;
uniform float uFlow, uSkin, uFace;
float wxHash(vec2 p) {
  vec3 v=fract(p.xyx*vec3(.1031,.11369,.13787));
  v+=dot(v,v.yzx+19.19);
  return fract((v.x+v.z)*v.y);
}
float wxNoise(vec2 p) {
  vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(wxHash(i),wxHash(i+vec2(1,0)),f.x),
             mix(wxHash(i+vec2(0,1)),wxHash(i+1.),f.x),f.y);
}
// Interpolate adjacent slices to avoid smearing marks on a shoulder or knee.
float wxVolume(vec3 p) {
  vec2 slice=vec2(17.,29.);
  vec2 q=p.xy+floor(p.z)*slice;
  return mix(wxNoise(q),wxNoise(q+slice),smoothstep(0.,1.,fract(p.z)));
}
// A jittered suspended drop, intersected by the rest surface. Confine the
// centre and feather to one cell so no neighbouring cells need sampling.
float wxSplash(vec3 q,float footprint) {
  vec3 seed=fract(floor(q)*vec3(.1031,.11369,.13787));
  seed+=dot(seed,seed.yzx+19.19);
  vec3 jitter=fract((seed.xxy+seed.yzz)*seed.zyx)-.5;
  float radius=.07+.19*fract(dot(jitter,vec3(7.,13.,17.)));
  vec3 offset=fract(q)-.5-jitter*(.85-2.*radius);
  float aa=min(.075,.018+.64*footprint);
  float drop=1.-smoothstep(radius-aa,radius+aa,length(offset));
  return drop*(1.-smoothstep(.38*radius,1.35*radius,footprint));
}
// Signed distance to a rounded head followed by a tapering, meandering trail.
// Each run has its own speed and phase. The trace bends with height, not time,
// so water follows the same narrow channel instead of sliding sideways.
vec2 wxRun(vec2 p, float t, float pixel) {
  float column=floor(p.x*23.);
  float seed=wxHash(vec2(column,9.));
  float h=(p.y+t*(.034+.093*seed))*7.2+seed*3.;
  float id=wxHash(vec2(column,floor(h)));
  float dx=(fract(p.x*23.)-.5)*.043478+(id-.5)*.02;
  dx+=.0017*sin(71.*p.y+column)+.00065*sin(187.*p.y+id*8.);
  float dy=(fract(h)-.16)*.13889;
  float radius=.0017+.0031*id;
  vec2 q=vec2(dx,.72*dy)/radius;
  float aa=clamp(pixel/radius,.09,.96);
  float head=1.-smoothstep(1.-aa,1.+aa,length(q));
  float tail=smoothstep(.0,.006,dy)*(1.-smoothstep(.006,.013+id*id*.067,dy));
  float film=tail*(1.-smoothstep(.16*tail,.36*tail+aa,abs(q.x)));
  float glint=1.-smoothstep(.11,.34+aa,length(q-vec2(-.3,.39)));
  float lens=1.-smoothstep(.28,.92+aa,length(q-vec2(.21,-.57)));
  float ridge=1.-smoothstep(.0,.13+aa,abs(q.x+.12));
  return vec2(head+.52*film,1.33*glint+.27*lens+.19*tail*ridge)*smoothstep(.02,.33,id);
}
// Small pinned beads break up the gaps between moving streams.
vec2 wxMist(vec2 p,float pixel) {
  vec2 grid=p*58.;
  float seed=wxHash(floor(grid));
  vec2 q=fract(grid)-.5+.32*vec2(sin(seed*74.),cos(seed*56.));
  float r=.026+.094*seed, aa=pixel*46.;
  float body=1.-smoothstep(r*.65,r+aa,length(q));
  float shine=1.-smoothstep(.01,.62*r+aa,length(q-vec2(-.3,.46)*r));
  return vec2(body*.83,shine*.57)*smoothstep(.42,.88,seed)*(1.-smoothstep(.0012,.0038,pixel));
}
`

export const surfaceResponse = `
vec2 wxBeads=vec2(0.);
float wxWet=0.;
float wxExposed=1.;
if(any(greaterThan(uCoat,vec4(0.)))) {
  vec3 p=vRestPoint;
  if(uCoat.z+uCoat.w>0.) {
    float boots=1.-smoothstep(.07,.82,p.y);
    float knees=1.-smoothstep(.06,.23,abs(p.y-.48));
    float hands=smoothstep(.27,.58,abs(p.x));
    float front=smoothstep(-.06,.07,p.z);
    float contact=max(hands,max(.9*knees,.39+.55*front));
    contact*=1.-.85*smoothstep(1.38,1.6,p.y)*(1.-hands);
    float amount=max(uCoat.z*(.21+.95*boots),uCoat.w*contact);
    // Break the lattice alignment between octaves. Stretch the base stain in
    // the direction of a smear; finer ripples displace its edge, not its colour.
    mat3 turn=mat3(2.,2.,-1.,-1.,2.,2.,2.,-1.,2.)/3.;
    float px=max(length(dFdx(p)),length(dFdy(p)));
    vec3 q=turn*p;
    float body=wxVolume(turn*(p*vec3(16.,10.,15.)));
    float swirl=(wxVolume(turn*q*36.)-.5)*(1.-smoothstep(.005,.021,px));
    float grit=(wxVolume(q.zxy*107.)-.5)*(1.-smoothstep(.0018,.007,px));
    float depth=.66*body+.28*swirl+.119*grit+.4*amount-.762;
    float aa=.019+min(.18,6.*px+.4*fwidth(body));
    float core=smoothstep(-aa,aa,depth);
    float stain=smoothstep(-.14-aa,.03+aa,depth);
    float drops=wxSplash(q*vec3(33.,25.,32.),px*33.);
    drops=max(drops,.86*wxSplash(turn*q*78.,px*78.));
    drops*=smoothstep(.16,.68,amount)*smoothstep(.13,.47,body);
    float clay=max(.81*core+.16*stain,.94*drops)*smoothstep(.0,.2,amount);
    // Let the printed race number show through the thinner chest coating.
    float chest=smoothstep(1.,1.19,p.y)*(1.-smoothstep(1.34,1.51,p.y));
    clay*=1.-.26*chest*(1.-smoothstep(.08,.2,abs(p.x)));
    wxExposed*=1.-clay;
    // Thin ochre wash at the perimeter, cooler, damp clay at the centre.
    float thick=max(smoothstep(-.045,.14,depth),.71*drops);
    vec3 earth=mix(vec3(.211,.102,.045),vec3(.084,.038,.019),thick);
    diffuseColor.rgb=mix(diffuseColor.rgb,earth*(1.+.29*swirl+.12*grit),clay);
    roughnessFactor=mix(roughnessFactor,.64-.21*thick,clay);
  }
  float grain=0.,flecks=0.;
  if(uCoat.x+uCoat.y>0.) {
    float pool=wxVolume(p*13.);
    grain=wxVolume(p*145.);
    flecks=.56*pool+.25*wxVolume(p*52.)+.19*grain;
  }
  float frost=0.;
  if(uCoat.y>0.) {
    // Keep buildup stable through the stride; only partly track each arm swing.
    float upward=mix(vRestSlope,dot(normal,viewMatrix[1].xyz),.63);
    float load=.66*upward+.67*flecks+.418*uCoat.y-.36*uFace-.085*uSkin;
    frost=smoothstep(1.02,1.17,load)*smoothstep(0.,.21,uCoat.y);
    wxExposed*=1.-frost;
    vec3 ice=mix(vec3(.62,.77,.94),vec3(1.,1.,1.),grain);
    diffuseColor.rgb=mix(diffuseColor.rgb,ice,frost);
    roughnessFactor=mix(roughnessFactor,.96,frost);
    metalnessFactor*=1.-frost;
  }
  if(uCoat.x>0.) {
    float liquid=uCoat.x*(1.-frost);
    wxWet=liquid*(.69+.31*smoothstep(.24,.75,flecks));
    float absorb=mix(.47,.22,uSkin);
    diffuseColor.rgb*=1.-absorb*wxWet;
    roughnessFactor=mix(roughnessFactor,mix(.32,.265,uSkin)+.075*uFace,wxWet);
    // Turn the outstretched bind-pose sleeves down, as worn by a runner.
    float arm=smoothstep(.2,.3,abs(p.x))*smoothstep(.88,1.08,p.y);
    vec2 elbow=vec2(abs(p.x)-.2,p.y-1.41);
    vec2 sleeve=vec2(.2,1.41)+mat2(.342,-.94,.94,.342)*elbow;
    p.xy=mix(p.xy,sleeve*vec2(sign(p.x),1.),arm);
    vec3 dx=dFdx(p),dy=dFdy(p);
    float pixel=max(length(dx),length(dy));
    float detail=1.-smoothstep(.003,.009,pixel);
    if(detail>0.) {
      vec3 n=abs(cross(dx,dy));
      float side=n.x/(n.x+n.z+1.e-10);
      float faceWeight=smoothstep(.26,.74,side);
      vec2 front=wxRun(p.xy,uFlow,pixel)+wxMist(p.xy,pixel);
      vec2 flank=wxRun(p.zy+vec2(.27,.112),uFlow,pixel)+wxMist(p.zy,pixel);
      wxBeads=mix(front,flank,faceWeight)*detail*liquid*(1.-.35*uFace);
      diffuseColor.rgb*=1.-.37*wxBeads.x;
      roughnessFactor=mix(roughnessFactor,.21,clamp(wxBeads.x,0.,1.));
    }
  }
}
`

// The race has no HDR probe. Add a restrained cool sky highlight to the
// physical direct specular, leaving the underlying cel rim and silk intact.
export const surfaceGlints = `
if(wxWet>0.) {
  vec3 eyeWx=normalize(vViewPosition);
  float edgeWx=1.-clamp(dot(normal,eyeWx),0.,1.);
  float skyWx=smoothstep(.12,.65,dot(reflect(-eyeWx,normal),viewMatrix[1].xyz));
  float sheenWx=wxWet*(.018+.12*edgeWx*edgeWx)*(.19+.81*skyWx);
  outgoingLight+=vec3(.67,.87,1.)*(sheenWx+wxBeads.y);
}
`
