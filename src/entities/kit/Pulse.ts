// Colour zones on the independent fabric shells. All dimensions in bind metres.
const inserts = `
  vec3 shellInk=mix(dye,vec3(.009,.006,.014),.21);
  vec3 pearl=vec3(.93,.88,.92);
  vec3 stud=mix(vec3(.29,.26,.33),vec3(.96,.95,1.),.5+.5*cos(y*370.));
  float grain=texture2D(map,clothUV/.18).r;
  vec3 enamel=mix(shellInk,trimDye,.39*grain);
`
export const pulseTop = inserts + `
  cloth=enamel;
  if(arm>.067){
    float lengthArm=girl>.5?.456:.49;
    float seam=abs(arm-.165);
    float crossTape=abs(arm-.246+z*.39);
    cloth=pearl;
    if(arm<.15||arm>lengthArm-.064||seam<.012||crossTape<.013)cloth=shellInk;
    if(seam<.006 || abs(arm-lengthArm+.049)<.003 || abs(arm-.116)<.003)cloth=trimDye;
    if(abs(arm-lengthArm+.028)<.007)cloth=pearl;
    float stripe=z+.003*sin(arm*19.)-.006;
    if(stripe>.0&&stripe<.013&&arm>.156&&arm<lengthArm-.064)cloth=trimDye;
    if(stripe>.013&&arm>.156&&arm<lengthArm-.064)cloth=shellInk;
    if(abs(arm-.129)<.003 && fract(y*45.)<.30)cloth=stud;
  }else{
    float h=y-(girl>.5?1.218:1.254);
    float insert=abs(x-.045-.48*(h-.034));
    if(z>.042&&h>.032&&h<.150-.3*abs(x-.079)&&insert<.029)cloth=pearl;
    if(h<.031||d<.0055||h>.162)cloth=shellInk;
    if(abs(h-.032)<.0017||abs(d-.003)<.001)cloth=trimDye;
    if(z>.036&&h<.034){
      vec2 lock=abs(vec2(x,h-.017));
      if(max(lock.x-.019,lock.y-.013)<0. && (lock.x>.015||lock.y>.009||lock.y<.0017))cloth=stud;
      if(abs(h-.017)<.003&&abs(fract(x*32.)-.5)<.088)cloth=stud;
    }
  }
`
export const pulseLower = inserts + `
  float wing=smoothstep(.006,.154,x);
  float topEdge=(girl>.5?1.012:1.014)+.025*wing+.014*smoothstep(-.007,.082,-z);
  float fall=topEdge-y;
  float tape=x-(girl>.5?.094:.119)-.032*smoothstep(.74,.98,y);
  cloth=enamel;
  if(z>.022 && x>.031 && fall>.028 && fall<.084-.38*(x-.042))cloth=pearl;
  if(fall<.029 || (abs(tape)<.014&&y<1.005) || y<.884)cloth=shellInk;
  if(fall>.023&&fall<.026)cloth=trimDye;
  if(fall<.031&&abs(fract(x*19.)-.5)<.064)cloth=stud;
  if(z>.023){
    vec2 clasp=abs(vec2(x,fall-.014));
    if(max(clasp.x-.018,clasp.y-.013)<0. && (clasp.x>.014||clasp.y>.009||clasp.y<.0017))cloth=stud;
    if(abs(length(vec2(tape,y-.765))-.011)<.0037)cloth=stud;
    if(abs(tape)<.009 && abs(y-.861)<.011)cloth=trimDye;
    if(abs(tape)<.004 && abs(y-.862)<.004)cloth=stud;
  }
`
export const pulseBoot = `
  float calfX=girl>.5?.061:(.186-.047*smoothstep(.15,.5,y));
  float panelX=x-calfX;
  float strip=abs(panelX-.022);
  cloth=dye;
  if(strip<.009&&y>.204)cloth=trimDye;
  if(abs(panelX+.011)<.015&&y<.39 && y>.155)cloth=ivory;
  if(y>.398||abs(y-.255)<.017||abs(y-.185)<.015)cloth=dye*.62;
  if(abs(y-.392)<.009||abs(y-.254)<.011)cloth=ivory;
  if(abs(y-.414)<.003 || abs(y-.179)<.003)cloth=trimDye;
  vec2 lock=abs(vec2(panelX-.013,y-.255));
  if(max(lock.x-.022,lock.y-.018)<0.)cloth=lock.x>.017||lock.y>.013?vec3(.49,.48,.56):dye;
`