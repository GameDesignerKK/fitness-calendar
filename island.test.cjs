const {earnings,fresh,play}=require('./island-core.js')
const assert=require('node:assert/strict')
const hour=3600000
const planned={date:'2026-12-21'}
const cal={plans:[planned],logs:[{date:'2026-12-20'},planned,planned]}
assert.equal(earnings(cal),10)
cal.logs=[{date:'2026-12-20'}]
assert.equal(earnings(cal),0)
const s=fresh(0)
assert.equal(play(s,0,'shrimp',0,0).result,'poor')
assert.equal(play(s,10,'shrimp',0,0).coins,5)
assert.equal(play(s,10,'shrimp',0,0).result,'conflict')
assert.equal(play(s,10,'feed',1,0).result,'full')
assert.equal(play(s,0,'read',1,0).debt,5)
for(let i=1;i<=3;i++)assert.equal(play(s,120,'net',i,i*hour).nets,i)
assert.equal(play(s,120,'net',4,3*hour).result,'limit')
const caught=play(s,120,'read',4,4*hour,()=>0.299)
assert.equal(caught.caught,3)
assert.equal(play(s,120,'read',4,4*hour,()=>0).caught,0)
assert.equal(play(s,120,'read',4,24*hour,()=>0.3).hunger,16)
assert.equal(play(s,120,'read',4,121*hour,()=>1).hunger,0)
assert.equal(play(s,120,'feed',4,121*hour).hunger,1)
assert.equal(play(s,120,'read',5,126*hour).hunger,0)
console.log('Island rules passed')
