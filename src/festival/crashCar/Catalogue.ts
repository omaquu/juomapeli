// Helsinki Wheelman 3.3 · garage/{Catalogue,StreetCars} — paikallinen romurallisovitus.
// Body (not mirror) width and overall length are FULL metres. Origin at road level.
export const streetCars = [
  {kind:7, name:'Nuppu', reference:'Toyota Aygo', width:1.62, length:3.43, roof:1.465, wheelbase:2.34, track:1.415, radius:0.286,
   mass:875, thrust:8.2, top:39, turn:1.86, colour:0xf3aa32},
  {kind:8, name:'Siro', reference:'VW Golf VII', width:1.8, length:4.26, roof:1.46, wheelbase:2.64, track:1.54, radius:0.317,
   mass:1260, thrust:9.7, top:51, turn:1.71, colour:0x28799e},
  {kind:9, name:'Sarka 245', reference:'Volvo 240 wagon', width:1.71, length:4.79, roof:1.46, wheelbase:2.65, track:1.43, radius:0.322,
   mass:1420, thrust:8.1, top:46, turn:1.48, colour:0xa53b34},
  {kind:10, name:'Virta', reference:'Volvo V90', width:1.88, length:4.94, roof:1.48, wheelbase:2.94, track:1.62, radius:0.341,
   mass:1790, thrust:10.8, top:56, turn:1.51, colour:0x38695f},
  {kind:11, name:'Kyyti', reference:'Mercedes E-Class W213', width:1.85, length:4.92, roof:1.47, wheelbase:2.94, track:1.61, radius:0.337,
   mass:1710, thrust:10.3, top:54, turn:1.53, colour:0x495466},
  {kind:12, name:'Säde', reference:'Tesla Model 3', width:1.85, length:4.7, roof:1.44, wheelbase:2.875, track:1.58, radius:0.336,
   mass:1810, thrust:13.2, top:61, turn:1.64, colour:0xd9e8ed},
  {kind:13, name:'Kaari', reference:'Nissan Qashqai', width:1.81, length:4.39, roof:1.6, wheelbase:2.65, track:1.56, radius:0.35,
   mass:1470, thrust:9.4, top:49, turn:1.63, colour:0x18a5ae},
  {kind:14, name:'Kallio', reference:'Volvo XC90', width:1.93, length:4.95, roof:1.78, wheelbase:2.98, track:1.67, radius:0.38,
   mass:2160, thrust:9.5, top:50, turn:1.38, colour:0x526b85},
  {kind:15, name:'Kipinä', reference:'Mazda MX-5 ND', width:1.735, length:3.92, roof:1.23, wheelbase:2.31, track:1.5, radius:0.303,
   mass:1020, thrust:11.8, top:55, turn:1.92, colour:0xcb352f},
  {kind:16, name:'Kiito', reference:'Toyota GR86', width:1.775, length:4.265, roof:1.31, wheelbase:2.575, track:1.535, radius:0.314,
   mass:1290, thrust:12.4, top:62, turn:1.83, colour:0xf16b26},
  {kind:17, name:'Tukki', reference:'Toyota Hilux', width:1.855, length:5.33, roof:1.815, wheelbase:3.085, track:1.55, radius:0.387,
   mass:2110, thrust:8.6, top:45, turn:1.34, colour:0x688458},
  {kind:18, name:'Jakelu', reference:'Ford Transit Custom SWB', width:1.986, length:4.975, roof:1.98, wheelbase:2.933, track:1.7, radius:0.341,
   mass:2010, thrust:7.7, top:42, turn:1.39, colour:0xe6e3d6},
]
export type StreetCar = (typeof streetCars)[number]
// Glass hard points measured from body centre along +Z, heights from the road.
// Belt, nose drop, rear rise, scuttle, header, roof end, deck, roof width ratio,
// B and C posts (zero = absent), front overhang, sill, rim spokes.
export const sections:Record<number,number[]>={
   7:[.89,.16,.085,-1.08,-.39,1.04,1.49,.72,.10,0,.65,.16, 5],
   8:[.92,.13,.076,-1.14,-.38,1.41,1.93,.73,.11,1.14,.88,.16, 7],
   9:[.90,.04,.015,-.96,-.48,2.06,2.25,.84,.17,1.16,.98,.20,10],
  10:[.96,.14,.078,-1.13,-.32,1.78,2.29,.74,.28,1.32,.93,.17, 8],
  11:[.94,.13,.063,-1.10,-.31,.88,1.68,.71,.22,1.21,.87,.17, 9],
  12:[.90,.22,.115,-1.34,-.42,.81,2.08,.72,.13,1.09,.86,.16, 5],
  13:[1.02,.14,.13,-1.22,-.46,1.32,1.94,.74,.05,1.05,.89,.23, 5],
  14:[1.105,.12,.075,-1.24,-.54,1.79,2.31,.78,.13,1.30,.90,.27, 8],
  15:[.795,.155,.05,-.56,.075,.68,1.05,.74,0,0,.78,.135, 8],
  16:[.848,.19,.09,-.95,-.22,.62,1.72,.69,.50,0,.84,.145, 6],
  17:[1.14,.11,.025,-1.37,-.70,.77,.94,.79,-.08,0,1.0,.30, 6],
  18:[1.13,.205,.032,-1.94,-1.17,2.28,2.39,.87,-.37,0,.99,.21,10],
}
export function streetFront(kind:number){return sections[kind]?.[10]}
