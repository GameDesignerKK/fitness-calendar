'use strict'
const Sharing=(()=>{
 const valid=s=>/^[a-f0-9]{64}$/.test(s||'')
 const param=new URLSearchParams(location.hash.slice(1))
 const readOnly=param.has('view')||param.has('snapshot')
 const slot='fitlog.owner.v1'
 let owner=''
 if(cloudConfig&&!readOnly){
  try{owner=localStorage.getItem(slot)||''}catch{}
 }
 if(param.has('owner'))owner=param.get('owner')
 const cloud=!!(owner||param.has('view')||param.has('owner'))
 const url=location.href.split('#')[0].split('?')[0]
 let revision=0,viewer=null
 function secret(){
  return Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('')
 }
 async function request(endpoint,params){
  const token=readOnly?param.get('view'):owner
  if(!cloudConfig||!valid(token))throw Error('链接无效或云端尚未启用')
  const response=await fetch(cloudConfig.url+'/rest/v1/rpc/'+endpoint,{
   method:'POST',cache:'no-store',referrerPolicy:'no-referrer',credentials:'omit',
   headers:{apikey:cloudConfig.key,'Content-Type':'application/json'},
   body:JSON.stringify({token,...params}),
   signal:AbortSignal.timeout(15000)
  })
  const data=await response.json()
  if(!response.ok){
   if(data.message==='conflict')throw Error('另一台设备已更新记录，请刷新后再编辑。')
   if(data.message==='denied')throw Error('链接无效或已停用，请获取新链接。')
   throw Error('无法访问云端，请稍后刷新重试。')
  }
  return data
 }
 async function rpc(operation='read',payload=null,new_viewer=null){
  const data=await request('fitlog_access',{operation,expected:revision,payload,new_viewer})
  if(data.editing===readOnly||!Number.isInteger(data.revision))throw Error('访问权限不匹配')
  if(data.calendar&&!Fitness.check(data.calendar,Fitness.shift(Fitness.key(new Date()),2)))throw Error('云端记录格式有误')
  if(data.revision<revision)throw Error('记录已更新，请刷新。')
  revision=data.revision
  viewer=data.viewer
  return data.calendar
 }
 function remember(){
  if(!readOnly&&valid(owner)){
   try{
    localStorage.setItem(slot,owner)
    if(param.has('owner'))history.replaceState(null,'',url)
    return true
   }catch{return false}
  }
 }
 function forget(){
  try{localStorage.removeItem(slot)}catch{}
  history.replaceState(null,'',url)
  location.reload()
 }
 async function snapshot(db){
  const stream=new Blob([JSON.stringify(db)]).stream().pipeThrough(new CompressionStream('gzip'))
  const bytes=new Uint8Array(await new Response(stream).arrayBuffer())
  if(bytes.length>5400)throw Error('记录较多，快照链接过长。请使用云端分享。')
  return url+'#snapshot='+btoa(String.fromCharCode(...bytes)).replaceAll('+','-').replaceAll('/','_').replace(/=+$/,'')
 }
 async function unpack(){
  const code=param.get('snapshot')
  if(!code||code.length>7400)throw Error()
  const bytes=Uint8Array.from(atob(code.replaceAll('-','+').replaceAll('_','/')),c=>c.charCodeAt(0))
  const reader=new Blob([bytes]).stream().pipeThrough(new DecompressionStream('gzip')).getReader()
  const chunks=[];let size=0
  while(true){
   const {value,done}=await reader.read()
   if(done)break
   size+=value.length
   if(size>2000000){await reader.cancel();throw Error()}
   chunks.push(value)
  }
  const data=JSON.parse(await new Blob(chunks).text())
  if(!Fitness.check(data,Fitness.shift(Fitness.key(new Date()),2)))throw Error()
  return data
 }
 return {island:(action,expected)=>request('fitlog_island',{action,expected}),cloud,readOnly,rpc,remember,forget,snapshot,unpack,
  get link(){return viewer?url+'#view='+viewer:''},
  get admin(){return url+'#owner='+owner},
  share:enabled=>rpc('share',null,enabled?secret():null)}
})()
