declare module 'wiggle' {
  export class WiggleBone {
    constructor(target:import('three').Bone,options?:{velocity?:number})
    update(dt?:number):void;reset():void;dispose():void
  }
}
declare module 'wiggle/spring' {
  export class WiggleBone {
    constructor(target:import('three').Bone,options?:{stiffness?:number;damping?:number})
    update(dt?:number):void;reset():void;dispose():void
  }
}
declare module 'wiggle/rig' {
  export class WiggleRig {
    constructor(skeleton:import('three').Skeleton,options?:{multiplier?:number})
    update(dt?:number):void;reset():void;dispose():void
  }
}
