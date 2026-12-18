// Bound edging and panel seams in the stable material chart, not posed Y.
export const swimStyle = `
  {
    float frontPanel=smoothstep(.02,.07,z);
    float baseLine=1.218+.006*smoothstep(.077,.152,x);
    float bandY=y-baseLine;
    float bandAA=max(.0004,.6*fwidth(bandY));
    // At the shoulder crown the mesh is coarser than the twin tapes. Use
    // the strap axis rather than interpolating across opposite edges.
    float backSweep=(1.-smoothstep(-.038,.064,z))*(1.-smoothstep(1.304,1.449,y));
    float strapEdge=.019+.003*backSweep-abs(x-(.091-.057*backSweep));
    float bindingD=mix(d,strapEdge,smoothstep(1.383,1.413,y));
    float edgeAA=max(.0004,.6*fwidth(bindingD));
    float wing=smoothstep(.081,.129,x);
    float strapZone=smoothstep(mix(1.288,1.368,frontPanel),mix(1.316,1.389,frontPanel),y);
    float contour=bandY-.024-.013*wing-.023*pow(abs(x-.057)/.067,2.);
    float ridge=max(.0004,.6*fwidth(contour));
    vec3 elastic=dye*.62;
    float yoke=1.-smoothstep(.021-bandAA,.021+bandAA,bandY);
    cloth=mix(cloth,elastic,max(yoke,strapZone));
    cloth=mix(cloth,elastic,frontPanel*(1.-smoothstep(-ridge,ridge,contour)));
    cloth=mix(cloth,trimDye,.84*frontPanel*(1.-smoothstep(.0012-ridge,.0012+ridge,abs(contour))));
    cloth=mix(cloth,trimDye,1.-smoothstep(.0017-bandAA,.0017+bandAA,abs(bandY-.0165)));
    float piping=1.-smoothstep(.010-edgeAA,.010+edgeAA,bindingD);
    float lane=1.-smoothstep(.0017-edgeAA,.0017+edgeAA,abs(bindingD-.005));
    cloth=mix(cloth,mix(trimDye,dye,lane),piping);
  }
`
