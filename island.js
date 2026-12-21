'use strict'
const Island=(()=>{
 const root=document.querySelector('#island')
 const find=s=>root.querySelector(s)
 const bay=find('.bay'),bird=find('.penguin'),sprite=bird.querySelector('img')
 const shop=document.querySelector('#market')
 const {cloud,readOnly}=Sharing
 const key='fitlog.island.v1'
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const errors={poor:'南极币不足，完成一次计划训练可得 10 币',limit:'已部署 3 张捕网',empty:'没有磷虾了，去商城补货吧',full:'宝宝已经吃饱啦',conflict:'另一台设备刚刚操作过，已刷新，请再试一次'}
 let state=null,active=false,pending=false,earned=0,recheck=false,walkTimer,moving=false,position=0,noticeTimer
 const coin='<img src="coin.svg" alt="南极币">'
 const header=title=>`<div class="head"><h2 id="marketTitle">${title}</h2><button data-game="close" aria-label="关闭">×</button></div>`
 const glints=find('.glints')
 for(let i=0;i<25;i++){
  const star=document.createElement('i')
  star.style.cssText=`left:${Math.random()*99}%;top:${46+Math.random()*53}%;animation-delay:-${Math.random()*5}s`
  glints.append(star)
 }
 function notice(text){
  clearTimeout(noticeTimer)
  find('#islandNote').textContent=text
  if(text)noticeTimer=setTimeout(()=>notice(''),3600)
  else if(state?.hunger===0)find('#islandNote').textContent='宝宝饿趴了，喂一只磷虾就能站起来'
 }
 function stand(){
  clearTimeout(walkTimer)
  moving=false
  bird.classList.remove('walking')
  const hungry=state?.hunger===0
  bird.classList.toggle('sleep',hungry)
  sprite.setAttribute('src',hungry?'chick.svg#sleep':'chick.svg')
  if(!active||hungry||reduced.matches)return
  walkTimer=setTimeout(walk,3000+Math.random()*5300)
 }
 function walk(){
  if(!active||state?.hunger===0||reduced.matches)return
  const direction=position>10?-1:position< -10?1:Math.random()>.5?1:-1
  const steps=2+Math.floor(Math.random()*3)
  position=Math.min(26,Math.max(-26,position+direction*steps*4))
  moving=true
  bird.style.setProperty('--direction',direction)
  bird.style.transitionDuration=steps*.52+'s'
  bird.classList.add('walking')
  sprite.src='chick.svg#walk'
  bird.style.left=(50+position)+'%'
  walkTimer=setTimeout(stand,steps*520)
 }
 function storeView(message=''){
  if(!state)return
  const item=(id,image,name,price,description,stock,limit=false)=>`
   <article><div class="tile"><img src="${image}.svg" alt=""></div>
   <h3>${name}</h3><small>${stock}</small><p>${description}</p>
   <button data-game="${id}" ${limit||state.coins<price?'disabled':''}>${limit?'已达上限':coin+price+'　购买'}</button></article>`
  shop.innerHTML=header('南极商城')+`<div class="balance">${coin} 南极币 <b>${state.coins}</b></div>
   <div class="wares">
    ${item('shrimp','krill','磷虾 × 10',5,'每只恢复 1 点饱食度。','库存 '+state.shrimp+' 只')}
    ${item('net','net','初级捕网',25,'每张网每满 1 小时有 30% 概率捕获 1 只磷虾。永久有效，离线照常捕捞。','已部署 '+state.nets+' / 3 张',state.nets>=3)}
   </div><p class="marketMsg" role="status">${message||(state.coins<5?'按计划打卡一次，赚取 10 南极币':'捕获的磷虾会自动入库')}</p>`
 }
 function info(){
  shop.innerHTML=header('鱼鹅岛手册')+`<div class="guide"><h3>南极币 · 累计获得 ${state.earned}</h3>
  <p>每天按计划打卡可得 10 币，历史记录和补打卡也算。自由打卡不发币。撤销打卡会收回奖励，已花掉的部分从下次奖励中抵扣。${state.debt?'目前待抵扣 '+state.debt+' 币。':''}</p>
  <h3>照顾宝宝</h3><p>饱食度上限 20，每 6 小时消耗 1 点。归零时宝宝会趴下，喂一只磷虾就能恢复活动。每张捕网按购买时间独立结算。</p>
  <h3>${cloud?'共同养育':'本机模式'}</h3><p>${cloud?'你们共享南极币、库存和同一只宝宝。持共享链接的人可以购买和喂食，不能修改训练日历。':'本机进度仅存于当前浏览器。请使用私人管理入口或共享链接进入共同的云端岛屿。本机物品不会迁入云端。'}</p></div>`
  shop.showModal()
 }
 function paint(previous){
  find('#coins').textContent=state.coins
  find('#stock').textContent=state.shrimp
  find('#points').textContent=state.hunger+' / 20'
  find('.meter i').style.width=state.hunger*5+'%'
  find('.meter').classList.toggle('low',state.hunger<6)
  const feed=find('.feed')
  feed.disabled=state.hunger===20||!state.shrimp
  feed.textContent=state.hunger===20?'已吃饱':!state.shrimp?'缺磷虾':'喂一只'
  if(previous?.nets!==state.nets)find('.nets').innerHTML='<img src="net.svg" alt="已部署捕网">'.repeat(state.nets)
  if(!previous||!state.hunger||!previous.hunger||(!moving&&!walkTimer))stand()
  if(!previous||previous.hunger!==state.hunger)notice('')
 }
 function offline(action){
  const data=JSON.parse(localStorage.getItem(key)||'null')||IslandRules.fresh(Date.now())
  const result=IslandRules.play(data,earned,action,state?.revision,Date.now())
  localStorage.setItem(key,JSON.stringify(data))
  return result
 }
 async function play(action='read'){
  if(root.hidden||(!active&&action==='read'))return
  if(pending){if(action==='read')recheck=true;return}
  pending=true
  shop.classList.add('pending')
  root.classList.add('pending')
  try{
   const previous=state
   const result=cloud?await Sharing.island(action,state?.revision??null):
    navigator.locks?await navigator.locks.request(key,()=>offline(action)):offline(action)
   if(root.hidden)return
   state=result
   paint(previous)
   const message=errors[state.result]||({feed:'饱食度 +1',net:'初级捕网已部署',shrimp:'已购入 10 只磷虾'}[action])||(state.caught?'捕网收获了 '+state.caught+' 只磷虾':'')
   if(message)notice(message)
   if(shop.open&&shop.querySelector('.wares')&&(action!=='read'||state.revision!==previous?.revision||state.coins!==previous?.coins||state.shrimp!==previous?.shrimp))storeView(message)
   find('#mode').textContent=cloud?'共同养育':'本机岛屿'
  }catch(e){
   const text='暂时无法同步，请点击重试'
   shop.close()
   find('#mode').innerHTML='<button data-game="retry">点击重试</button>'
   notice(text)
   find('.feed').disabled=true
   console.warn('Island sync failed',e.name)
  }finally{
   pending=false
   root.classList.remove('pending')
   shop.classList.remove('pending')
   if(recheck){recheck=false;play()}
  }
 }
 function changeActive(on){
  if(active===on)return
  active=on
  if(active){stand();play()}
  else{clearTimeout(walkTimer);walkTimer=null}
 }
 const observer=new IntersectionObserver(entries=>changeActive(entries.at(-1).isIntersecting&&!root.hidden),{threshold:.05})
 observer.observe(bay)
 function show(db,locked){
  if(locked||(readOnly&&!cloud)){hide();return}
  root.hidden=false
  const total=IslandRules.earnings(db)
  if(total!==earned){earned=total;play()}
 }
 function hide(){
  root.hidden=true
  shop.close()
  changeActive(false)
 }
 function action(e){
  const button=e.target.closest('[data-game]')
  if(!button)return
  const act=button.dataset.game
  const behavior=reduced.matches?'instant':'smooth'
  if(act==='down'){bay.scrollIntoView({behavior});return}
  if(act==='up'){window.scrollTo({top:0,behavior});return}
  if(act==='close'){shop.close();return}
  if(pending)return
  if(!state||act==='retry'){play();return}
  if(act==='info'){info();return}
  if(act==='shop'){storeView();shop.showModal();return}
  if(['net','shrimp','feed'].includes(act))play(act)
 }
 root.addEventListener('click',action)
 shop.addEventListener('click',action)
 setInterval(()=>{if(active&&!document.hidden)play()},20000)
 window.addEventListener('focus',()=>{if(active)play()})
 document.addEventListener('visibilitychange',()=>{if(!document.hidden&&active)play()})
 window.addEventListener('storage',e=>{if(!cloud&&e.key===key&&active)play()})
 return {show,hide}
})()
