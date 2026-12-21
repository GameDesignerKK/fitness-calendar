'use strict'
const {key,day,shift,monday,summary,preview,applyMoves,check,pad}=Fitness
const $=s=>document.querySelector(s)
const icons={
 calendar:'M5 5h14q2 0 2 2v12q0 2-2 2H5q-2 0-2-2V7q0-2 2-2M8 3v4m8-4v4M3 10h18M8 14h1m3 0h1m3 0h1M8 17h1m3 0h1',
 stats:'M4 20v-7h3v7zm7 0V4h3v16zm7 0V9h3v11z',
 data:'M4 6a8 3 0 1 0 16 0 8 3 0 1 0-16 0v12c0 4 16 4 16 0V6M4 12c0 4 16 4 16 0',
 left:'m14 6-6 6 6 6',right:'m10 6 6 6-6 6',plus:'M12 5v14M5 12h14',
 check:'M4 12l5 5L20 6',close:'m6 6 12 12M6 18 18 6',
 clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',
 repeat:'M4 10V8a2 2 0 0 1 2-2h14l-3-3m3 3-3 3M20 14v2a2 2 0 0 1-2 2H4l3 3m-3-3 3-3',
 edit:'m15 5 4 4M4 20l5-1L21 7l-4-4L5 15z',
 down:'M12 3v12l5-5m-5 5-5-5m-3 7v4h16v-4',
 up:'M12 15V3l5 5m-5-5L7 8m-3 9v4h16v-4',
 bolt:'M14 2 4 14h7l-1 8 10-13h-7z'
}
const icon=n=>`<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${icons[n]}"/></svg>`
const esc=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const week='一二三四五六日'
const label=d=>`${day(d).getMonth()+1}月${day(d).getDate()}日`
const dow=d=>'周'+week[(day(d).getDay()+6)%7]
const pretty=d=>label(d)+' '+dow(d)
const storeKey='fitlog.calendar.v1'
const modal=$('#modal')
let today=key(new Date()),selected=today,month=today.slice(0,7),stats=false,db=Fitness.blank(),raw=null,locked=false,timer
try{
 raw=localStorage.getItem(storeKey)
 if(raw!==null){
  const saved=JSON.parse(raw)
  if(!check(saved,today)) throw Error()
  db=saved
 }
}catch{locked=true}
const plan=d=>db.plans.find(x=>x.date===d)
const log=d=>db.logs.find(x=>x.date===d)
const duration=r=>r.minutes?r.minutes+' 分钟':'时长待补'
const btn=(act,txt,cls='',date='')=>`<button type="button" data-act="${act}" class="${cls}" data-date="${date}">${txt}</button>`
function toast(msg){
 $('#toast').textContent=msg; $('#toast').className='visible'
 clearTimeout(timer);timer=setTimeout(()=>$('#toast').className='',3800)
}
function save(next,msg,date){
 try{
  if(localStorage.getItem(storeKey)!==raw) throw Error('conflict')
  const json=JSON.stringify(next)
  if(!check(next,today))throw Error()
  localStorage.setItem(storeKey,json)
  raw=json;db=next;locked=false
 }catch(e){
  const err=e.message==='conflict'?'数据已在其他窗口修改，请刷新页面再试':'未能保存，请检查浏览器存储空间及记录内容'
  if(modal.open)$('#error').textContent=err
  else toast(err)
  return
 }
 modal.close()
 if(date){selected=date;month=date.slice(0,7);stats=false}
 render();toast(msg)
}
function dialog(title,body){
 modal.innerHTML=`<div class="head"><h2 id="heading">${title}</h2><button aria-label="关闭" data-act="close">${icon('close')}</button></div>${body}<p id="error" role="alert"></p>`
 if(!modal.open)modal.showModal()
 modal.scrollTop=0
}
function render(){
 $('nav').innerHTML=btn('calendar',icon('calendar')+'训练日历',stats?'':'active')+btn('stats',icon('stats')+'月度统计',stats?'active':'')
 $('.backup').innerHTML=icon('data')+'<span>数据管理</span>'
 const s=summary(db,month,today)
 const [year,m]=month.split('-')
 $('#main').innerHTML=(locked?'<p class="warn">无法读取原有记录，已暂停写入。请在数据管理中备份原始数据，检查浏览器存储或导入有效备份。</p>':'')+
 `<section class="toolbar"><div class="month"><h1>${year}年${+m}月</h1>
 <div class="arrows"><button aria-label="上个月" data-act="prev">${icon('left')}</button><button aria-label="下个月" data-act="next">${icon('right')}</button></div>
 ${btn('today',stats?'本月':'今天','light')}</div>${btn('week',icon('plus')+'制定周计划','primary')}</section>`+
 (stats?report(s):`<div class="grid"><section class="panel calendar"><div class="days">${Array.from(week,w=>'<div>周'+w+'</div>').join('')}</div>
 ${calendar()}<div class="legend">${['已打卡','已计划','未达成','已改期'].map((x,i)=>`<span class="c${i}">${x}</span>`).join('')}</div></section>
 <aside>${details(selected)}${overview(s)}</aside></div>`)
}
function calendar(){
 const first=monday(month+'-01'),cells=[]
 for(let i=0;i<42;i++){
  const d=shift(first,i)
  if(i>=35&&!d.startsWith(month))break
  const a=log(d),p=plan(d),r=a||p
  const moves=db.moves.filter(m=>m.from===d)
  const state=a?'c0':p?(d<today?'c2':'c1'):''
  const text=a?'已打卡':p?(d<today?'未达成':'已计划'):''
  const note=moves.map(m=>m.title+' → '+label(m.to)).join('，')
  cells.push(`<button class="cell ${d.startsWith(month)?'':'out'} ${d===selected?'chosen':''} ${d===today?'now':''}" data-act="select" data-date="${d}" aria-pressed="${d===selected}" aria-label="${pretty(d)} ${text} ${esc(r?.title||'')} ${esc(note)}" title="${esc((r?r.title+' '+duration(r)+' ':'')+note)}">
  <span class="num">${day(d).getDate()}</span>${d===today?'<small>今天</small>':''}
  ${r?`<span class="event ${state}">${a?icon('check'):''}<b>${esc(r.title)}</b></span>`:''}
  ${moves.length?`<span class="event c3">${icon('repeat')}<b>至 ${label(moves.at(-1).to)}</b></span>`:''}</button>`)
 }
 return `<div class="cells" style="--rows:${cells.length/7}">${cells.join('')}</div>`
}
function details(d){
 const a=log(d),p=plan(d),r=a||p,missed=p&&!a&&d<today
 const moves=db.moves.filter(m=>m.from===d)
 let actions=''
 if(a) actions=btn('record',icon('edit')+'编辑打卡','dark',d)
 else {
  if(d<=today)actions+=btn('quick',icon('check')+(d===today?'一键打卡':'补打卡'),'dark',d)
  if(p) actions+=btn('move',icon('repeat')+'改期',d<=today?'light':'dark',d)
  else actions+=btn('plan',icon('plus')+'添加计划',d<=today?'light':'dark',d)
 }
 return `<section class="panel detail"><div class="scene"><div class="date"><span>${d===today?'今天':dow(d)}</span>${label(d)} ${d===today?dow(d):''}</div>
 <h2>${esc(r?.title||(d===today?'今日训练':'当日训练'))}</h2>
 <div class="hint">${r?(a?'已打卡':missed?'未达成':'已计划')+' · '+duration(r):'暂无训练计划'}</div></div>
 <div class="content">${r?.title.length>8?`<p class="notes"><b>${esc(r.title)}</b></p>`:''}${r?.notes?`<p class="notes">${esc(r.notes)}</p>`:''}
 ${moves.map(m=>`<p class="hint">${esc(m.title)} ${m.auto?'已顺延':'已改期'}至 ${label(m.to)}</p>`).join('')}
 <div class="actions">${actions}</div>
 ${p&&!a?btn('plan','编辑计划','text',d):!p&&!a&&d<=today?btn('record','填写打卡详情','text',d):''}
 </div></section>`
}
function overview(s){
 return `<section class="panel overview"><div class="head"><h3>${+month.slice(5)} 月概览</h3>${btn('stats','查看统计'+icon('right'),'link')}</div>
 <div class="totals"><div>打卡次数<strong>${s.logs.length}<em> 次</em></strong></div><div>训练时长<strong>${s.minutes}<em> 分钟</em></strong></div></div>
 <div class="between">计划进度 <b>${s.done} / ${s.plans.length}</b></div><div class="track"><div style="width:${100*s.done/(s.plans.length||1)}%"></div></div>
 <div class="between"><span>未达成 <b>${s.missed}</b></span><span>待完成 <b>${s.pending}</b></span><span>改期 <b>${s.changed}</b></span></div></section>`
}
function report(s){
 const metrics=[['打卡次数',s.logs.length],['训练时长',s.minutes,'分钟'],['按计划达成',s.done],['未达成',s.missed],['待完成',s.pending],['主动改期',s.changed]]
 const dates=[...new Set([...s.plans,...s.logs].map(r=>r.date))].sort()
 return `<section class="panel metrics">${metrics.map(([name,n,u])=>`<div>${name}<strong>${n}<em> ${u||'次'}</em></strong></div>`).join('')}</section>
 <div class="reports"><section class="panel"><h3>训练明细</h3>
 ${dates.map(d=>{
 const a=log(d),p=plan(d),r=a||p
 return btn('select',`<span>${pretty(d)}</span><b>${esc(r.title)}</b><span>${duration(r)}</span><span class="event ${a?'c0':d<today?'c2':'c1'}">${a?p?'已达成':'自由打卡':d<today?'未达成':'待完成'}</span>`,'row',d)
 }).join('')||'<p class="empty">本月还没有训练计划或打卡记录</p>'}
 <p class="hint">按调整后的日期统计。过去未打卡的计划计为未达成，今天及以后的计为待完成。未填时长不计入总分钟数。</p></section>
 <section class="panel"><h3>改期记录</h3>${s.moves.slice().reverse().map(m=>`<div class="row"><b>${esc(m.title)}</b><span>${label(m.from)} → ${label(m.to)}</span><span class="event c3">${m.auto?'自动顺延':'主动改期'}</span></div>`).join('')||'<p class="empty">本月暂无改期</p>'}<p class="hint">按原计划月份统计，自动顺延不计入主动改期。</p></section></div>`
}
function put(next,k,row){
 next[k]=next[k].filter(r=>r.date!==row.date)
 next[k].push(row)
}
function quick(d){
 if(d>today||log(d))return
 const next=structuredClone(db)
 put(next,'logs',plan(d)||{date:d,title:'自由训练',minutes:0,notes:''})
 save(next,plan(d)?'已按计划打卡，可编辑实际训练详情':'已打卡，可在「编辑打卡」补充时长和内容',d)
}
const submit=txt=>`<button class="primary" type="submit">${txt}</button>`
function fields(r={}){
 return `<div class="fields"><label>训练内容<input name="title" required maxlength="40" placeholder="如：跑步、胸背训练" value="${esc(r.title||'')}"></label>
 <label>时长（分钟）<input name="minutes" type="number" min="1" max="1440" placeholder="选填" value="${r.minutes||''}"></label></div>
 <label>训练详情<textarea name="notes" rows="3" maxlength="500" placeholder="动作、组数、重量或感受…">${esc(r.notes||'')}</textarea></label>`
}
function editor(d,isLog){
 const k=isLog?'logs':'plans',prev=isLog?log(d):plan(d)
 const canRemove=prev&&(isLog||d>today)
 dialog((prev?'编辑':isLog?'填写':'添加')+(isLog?'打卡':'计划'),`
 <p class="sub">${d.slice(0,4)}年${pretty(d)}</p><form>${fields(prev||plan(d))}
 <div class="foot">${canRemove?btn('remove',isLog?'撤销打卡':'删除计划','danger'):''}${submit(isLog?'保存打卡':'保存计划')}</div></form>`)
 if(canRemove)$('[data-act="remove"]').onclick=()=>{
   if(!confirm(isLog?'撤销这次打卡？已有训练计划会保留。':'删除这项未来计划？'))return
   const next=structuredClone(db);next[k]=next[k].filter(x=>x.date!==d);save(next,'已更新',d)
 }
 $('form').onsubmit=e=>{
  e.preventDefault()
  const f=new FormData(e.target),title=f.get('title').trim()
  if(!title){$('#error').textContent='请填写训练内容';return}
  const next=structuredClone(db)
  put(next,k,{date:d,title,minutes:+f.get('minutes'),notes:f.get('notes').trim()})
  save(next,isLog?'打卡已保存':'已保存训练计划',d)
 }
}
function weekly(){
 const start=selected<today?today:selected
 dialog('制定周计划',`<form><div class="fields"><label>选择起始周<input name="start" type="date" required min="${today}" value="${start}"></label><label>重复周数<select name="count">${[1,2,3,4,6,8,12].map(n=>`<option value="${n}">${n} 周</option>`).join('')}</select></label></div>
 <p class="hint" id="range"></p><div class="daysList">
 ${Array.from(week,(w,i)=>`<div class="weekrow"><label><input type="checkbox" name="day" value="${i}" ${[0,2,4].includes(i)?'checked':''}> 周${w}</label><input aria-label="周${w}训练内容" name="name${i}" maxlength="40" placeholder="训练内容"><input type="number" aria-label="周${w}时长" min="1" max="1440" name="min${i}" placeholder="分钟"></div>`).join('')}
 </div><p class="hint">只添加所选周内今天及以后的训练，跳过已有计划和打卡。可在日历中逐日补充详情。</p><div class="foot">${submit('保存周计划')}</div></form>`)
 const form=$('form'),f=form.elements
 function update(){
  const first=monday(f.start.value)
  $('#range').textContent=Fitness.validDate(f.start.value)?label(first)+' 至 '+label(shift(first,7*f.count.value-1))+' · 勾选训练日，时长选填（分钟）':'请选择开始日期'
  for(const c of f.day){
   const i=c.value,t=f['name'+i]
   t.disabled=f['min'+i].disabled=!c.checked
   t.required=c.checked
  }
 }
 update();form.oninput=update
 form.onsubmit=e=>{
  e.preventDefault()
  const next=structuredClone(db),first=monday(f.start.value)
  let added=[],skipped=0
  for(let j=0;j<7*f.count.value;j++){
   const i=j%7,d=shift(first,j)
   if(!f.day[i].checked)continue
   const title=f['name'+i].value.trim()
   if(!title){$('#error').textContent='请填写勾选日期的训练内容';return}
   if(d<today||log(d)||plan(d)){skipped++;continue}
   next.plans.push({date:d,title,minutes:+f['min'+i].value,notes:''});added.push(d)
  }
  if(!added.length){$('#error').textContent='没有可添加的日期，请检查已选训练日和已有安排';return}
  save(next,'已添加 '+added.length+' 项训练'+(skipped?'，跳过 '+skipped+' 项':''),added[0])
 }
}
function move(d){
 dialog('调整训练日期',`<p class="sub">${pretty(d)} · ${esc(plan(d).title)}</p>
 <form><label>新日期<input type="date" name="target" min="${today}" required></label>
 <div id="preview"></div><p class="hint">新日期优先，之后 7 天内冲突或紧邻的后续训练会依次顺延，尽量间隔一天。原本连续的训练可保持连续。其他安排不变。</p>
 <div class="foot">${submit('确认改期')}</div></form>`)
 const form=$('form')
 function update(){
  let changes
  try{
   changes=preview(db,d,form.elements.target.value,today)
   $('#preview').innerHTML=changes.map(m=>`<div class="row"><b>${esc(m.title)}</b><span>${label(m.from)} → ${label(m.to)}</span><span class="event c3">${m.auto?'顺延':'改期'}</span></div>`).join('')
   $('#error').textContent=''
  }catch(e){$('#error').textContent=e.message;$('#preview').textContent=''}
  $('form button').disabled=!changes
  return changes
 }
 $('form button').disabled=true
 form.oninput=update
 form.onsubmit=e=>{
  e.preventDefault()
  const changes=update();if(!changes)return
  const next=structuredClone(db);applyMoves(next,changes)
  save(next,'改期成功，自动顺延 '+(changes.length-1)+' 项训练',changes[0].to)
 }
}
function backup(){
 dialog('数据管理',`<p class="sub">记录仅保存在当前浏览器中，不会上传到 GitHub，也不会自动跨设备同步。清理浏览器数据或更换设备前，请先导出备份。</p>
 <div class="actions">${btn('export',icon('down')+'导出备份','dark')}${btn('import',icon('up')+'导入备份','light')}</div><input type="file" id="file" hidden accept=".json,application/json">`)
 $('#file').onchange=async e=>{
  const file=e.target.files[0];if(!file)return
  try{
   const data=JSON.parse(await file.text())
   if(!check(data,today))throw Error()
   if(confirm('用备份中的 '+data.plans.length+' 项计划和 '+data.logs.length+' 条打卡替换本机全部记录？')) save(data,'备份已恢复',today)
  }catch{$('#error').textContent='无法导入，请选择有效的动迹 JSON 备份文件。'}
  e.target.value=''
 }
}
function download(){
 const a=document.createElement('a')
 a.href=URL.createObjectURL(new Blob([raw??JSON.stringify(db)],{type:'application/json'}))
 a.download='fitlog-'+today+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
}
function refreshDate(){
 const now=key(new Date())
 if(now===today)return false
 if(selected===today){selected=now;month=now.slice(0,7)}
 today=now;modal.close();render();return true
}
document.addEventListener('click',e=>{
 const target=e.target.closest('[data-act],.brand')
 if(!target)return
 e.preventDefault()
 if(refreshDate())return
 const {act='today',date:d}=target.dataset
 if(locked&&['week','record','quick','move','plan'].includes(act))return backup()
 switch(act){
  case 'close':return modal.close()
  case 'backup':return backup()
  case 'export':return download()
  case 'import':return $('#file').click()
  case 'week':return weekly()
  case 'plan':return editor(d,false)
  case 'record':return editor(d,true)
  case 'quick':return quick(d)
  case 'move':return move(d)
  case 'prev':case 'next':{
   const first=day(month+'-01')
   first.setMonth(first.getMonth()+(act==='prev'?-1:1))
   month=key(first).slice(0,7);selected=today.startsWith(month)?today:month+'-01';break
  }
  case 'today':selected=today;month=today.slice(0,7);if(target.matches('.brand'))stats=false;break
  case 'select':selected=d;month=d.slice(0,7);stats=false;break
  case 'stats':stats=true;break
  case 'calendar':stats=false;break
  default:return
 }
 render()
 if(act==='select'&&matchMedia('(max-width:800px)').matches) $('.detail').scrollIntoView({block:'nearest',behavior:'smooth'})
})
window.addEventListener('focus',refreshDate)
window.addEventListener('storage',e=>{if((e.key===storeKey||!e.key)&&!modal.open)location.reload()})
setInterval(refreshDate,60000)
render()
