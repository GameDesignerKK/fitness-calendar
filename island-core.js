'use strict'
const IslandRules=(()=>{
 const hour=3600000
 function earnings(calendar){
  const days=new Set(calendar.plans.map(row=>row.date))
  return new Set(calendar.logs.filter(row=>days.has(row.date)).map(row=>row.date)).size*10
 }
 function fresh(now){
  return {spent:0,hunger:20,shrimp:0,tick:now,nets:[],revision:0}
 }
 function play(state,earned,action,expected,now,random=Math.random){
  const steps=Math.floor((now-state.tick)/(6*hour))
  if(steps>0){
   state.tick+=steps*6*hour
   state.hunger=Math.max(0,state.hunger-steps)
  }
  let caught=0,result='ok'
  for(let i=0;i<state.nets.length;i++){
   const ticks=Math.floor((now-state.nets[i])/hour)
   if(ticks<=0)continue
   state.nets[i]+=ticks*hour
   for(let n=0;n<ticks;n++)if(random()<0.3)caught++
  }
  state.shrimp+=caught
  if(action!=='read'){
   if(expected!==state.revision)result='conflict'
   else if(action==='feed'){
    if(state.hunger>=20)result='full'
    else if(!state.shrimp)result='empty'
    else{state.shrimp--;state.hunger++}
   }else if(action==='shrimp'){
    if(earned-state.spent<5)result='poor'
    else{state.spent+=5;state.shrimp+=10}
   }else if(action==='net'){
    if(state.nets.length>=3)result='limit'
    else if(earned-state.spent<25)result='poor'
    else{state.spent+=25;state.nets.push(now)}
   }else throw Error('invalid')
   if(result==='ok')state.revision++
  }
  return {earned,coins:Math.max(0,earned-state.spent),debt:Math.max(0,state.spent-earned),
   nets:state.nets.length,shrimp:state.shrimp,hunger:state.hunger,revision:state.revision,caught,result}
 }
 return {earnings,fresh,play}
})()
if(typeof module!=='undefined')module.exports=IslandRules
