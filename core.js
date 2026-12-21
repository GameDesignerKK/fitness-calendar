'use strict'
const Fitness = (() => {
  const pad = n => String(n).padStart(2,'0')
  const key = d => [String(d.getFullYear()).padStart(4,'0'),pad(d.getMonth()+1),pad(d.getDate())].join('-')
  const day = s => new Date(s+'T12:00:00')
  const shift = (s,n) => {const d=day(s); d.setDate(d.getDate()+n); return key(d)}
  const monday = s => shift(s,-((day(s).getDay()+6)%7))
  const blank = () => ({version:1,plans:[],logs:[],moves:[]})
  function summary(db,month,today) {
    const inMonth = x => x.date.startsWith(month)
    const logs=db.logs.filter(inMonth), plans=db.plans.filter(inMonth)
    const done=plans.filter(p=>logs.some(l=>l.date===p.date)).length
    const missed=plans.filter(p=>p.date<today&&!logs.some(l=>l.date===p.date)).length
    const moves=db.moves.filter(m=>m.from.startsWith(month))
    return {logs,plans,moves,done,missed,pending:plans.length-done-missed,
      minutes:logs.reduce((n,l)=>n+l.minutes,0),changed:moves.filter(m=>!m.auto).length}
  }

  // Move only the affected chain. Keep existing back-to-back workouts possible.
  function preview(db,from,to,today) {
    const source=db.plans.find(p=>p.date===from)
    const recorded=d=>db.logs.some(l=>l.date===d)
    if(!source||recorded(from)||!validDate(to)||to<today||to===from||recorded(to))
      throw Error('请选择今天或之后的其他未打卡日期')
    const moves=[{from,to,title:source.title,auto:false}]
    const cutoff=shift(to,7)
    const rest=db.plans.filter(p=>p!==source).sort((a,b)=>a.date.localeCompare(b.date))
    let last=to, old=from
    for(const plan of rest) {
      if(plan.date<to||plan.date>cutoff) continue
      const spacing=plan.date>old && shift(old,1)===plan.date ? 1 : 2
      let next=shift(last,spacing)
      if(plan.date>=next) break
      if(recorded(plan.date)) throw Error('与已打卡的训练冲突，请换一天')
      while(recorded(next)||rest.some(p=>p.date>cutoff&&p.date===next)) next=shift(next,1)
      if(next>shift(to,14)) throw Error('近期计划过满，请另选一天')
      moves.push({from:plan.date,to:next,title:plan.title,auto:true})
      old=plan.date
      last=next
    }
    return moves
  }
  function applyMoves(db,moves) {
    db.plans.forEach(p=>{const m=moves.find(x=>x.from===p.date);if(m)p.date=m.to})
    db.moves.push(...moves)
  }
  const validDate=s=>typeof s==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(s)&&key(day(s))===s
  const title=s=>typeof s==='string'&&s.trim().length>0&&s.length<=40
  function check(db,today) {
    if(db?.version!==1||!Array.isArray(db.moves)||!db.moves.every(m=>validDate(m?.from)&&validDate(m.to)&&title(m.title)&&typeof m.auto==='boolean')) return false
    return ['plans','logs'].every(k=>{
      const rows=db[k]
      return Array.isArray(rows)&&rows.every(r=>validDate(r?.date)&&title(r.title)&&
        Number.isInteger(r.minutes)&&r.minutes>=0&&r.minutes<=1440&&typeof r.notes==='string'&&r.notes.length<=500&&
        (k==='plans'||r.date<=today))&&new Set(rows.map(r=>r.date)).size===rows.length
    })
  }
  return {key,day,shift,monday,blank,summary,preview,applyMoves,check,validDate,pad}
})()
if(typeof module!=='undefined') module.exports=Fitness
