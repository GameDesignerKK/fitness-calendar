'use strict'
;(()=>{
 const sea=document.querySelector('.ocean')
 const random=(a,b)=>a+(b-a)*Math.random()
 function floe(x,y,size){
  const ice=document.createElement('div')
  ice.className='floe'
  ice.title='拖动浮冰'
  const sides=Math.floor(random(6,10))
  const points=Array.from({length:sides},(_,i)=>{
   const a=(i+random(-.22,.22))*Math.PI*2/sides
   return [Math.round(50+Math.cos(a)*random(38,49)),Math.round(23+Math.sin(a)*random(16,22))]
  })
  const depth=points.map(([x,y])=>[x,y+8])
  const facets=points.map((p,i)=>{
   const j=(i+1)%sides
   if(points[j][0]>=p[0])return ''
   return '<polygon points="'+[p,points[j],depth[j],depth[i]].join(' ')+'" fill="'+(i%2?'#94d5f6':'#c0eaff')+'"/>'
  }).join('')
  ice.innerHTML=`<svg viewBox="0 0 100 56"><polygon fill="#89cfe9" points="${depth.join(' ')}"/>${facets}<polygon fill="white" points="${points.join(' ')}"/><path fill="#e7f7ff" d="M${points[0]} L${points[1]} 49 26Z"/></svg>`
  ice.style.cssText=`width:${size}px;left:calc(${x}% - ${size/2}px);top:calc(${y}% - ${size*.28}px);transform:rotate(${random(-17,17)}deg)`
  sea.append(ice)
  let drag
  ice.onpointerdown=e=>{
   if(e.button||!e.isPrimary)return
   ice.setPointerCapture(e.pointerId)
   drag={x:e.clientX-ice.offsetLeft,y:e.clientY-ice.offsetTop}
  }
  ice.onpointermove=e=>{
   if(!drag||!ice.hasPointerCapture(e.pointerId))return
   ice.style.left=Math.max(-size/2,Math.min(innerWidth-size/2,e.clientX-drag.x))+'px'
   ice.style.top=Math.max(0,Math.min(innerHeight-size*.4,e.clientY-drag.y))+'px'
  }
  ice.onlostpointercapture=()=>drag=null
 }
 const small=innerWidth<=800
 for(let i=0;i<7;i++){
  for(const side of [0,100]){
   floe(side+(side?-1:1)*random(-.6,3.1),random(19,23)+i*12,small?random(30,64):random(68,153))
  }
 }
 for(let i=0;i<13;i++)floe(random(4,96),random(26,103),random(48,145))
 floe(small?59:40,(small?81:122)*100/innerHeight,small?52:115)
 if(!small)floe(66,13800/innerHeight,77)
})()

