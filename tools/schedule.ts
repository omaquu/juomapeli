import assert from 'node:assert/strict'
import {disciplines,stage,round,schedule,heat,type Meet} from '../src/festival/Schedule'
import {home,valid} from '../src/network/Protocol'
import {encode,decode,legal,recipe} from '../src/maps/Blueprint'
for(let n=1;n<=6;n++){
 const entrants=Array.from({length:n},(_,i)=>'p'+i)
 let m:Meet={event:'solo',cup:true,weather:'storm',drink:false,entrants,totals:entrants.map(()=>0),done:[],start:0}
 let events=0,heats=0
 for(;;){
  const ids=heat(m);const r=round(home(),m);r.map=encode(recipe(42));assert(valid({t:'race',race:r}));assert(ids.length<=disciplines[m.event][2]);heats++
  const result=stage(m,ids.map(id=>({id,points:100-entrants.indexOf(id),detail:'ok'})))
  if(result.complete){events++;assert.deepEqual(result.done.map(row=>row.id),entrants)}
  if(!result.next){assert.equal(events,schedule.length);assert.equal(result.totals[0],events*10);console.log(n,'players',events,'events',heats,'heats');break}
  m=result.next
 }
}
const p=recipe(98432,48,'Ääkköset ja 🌻');const code=encode(p);assert.deepEqual(decode(code),p);assert(!legal(code+'x'));assert(!legal('javascript:alert(1)'));assert(!legal('K2.'+'X'.repeat(700)));assert.throws(()=>encode({...p,parts:[p.parts[0],p.parts[0]]}));console.log('PASS shared plans, max plan code',code.length)
