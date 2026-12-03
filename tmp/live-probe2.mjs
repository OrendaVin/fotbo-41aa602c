import { spawn } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
const DB='db.json', BACKUP=readFileSync(DB,'utf8')
const PORT='6724', BASE=`http://127.0.0.1:${PORT}`
const CONFIG=JSON.parse(readFileSync('admin.config.json','utf8'))
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms))
const server=spawn(process.execPath,['server.js'],{env:{...process.env,PORT,TELEGRAM_DISABLE:'1',TZ:'UTC'},stdio:['ignore','pipe','pipe']})
let ready=false; server.stdout.on('data',d=>{if(d.toString().includes(`server on ${PORT}`))ready=true})
server.stderr.on('data',d=>process.stderr.write(d))
try{
 for(let i=0;i<150&&!ready;i++)await sleep(100)
 const req=async(path,{token,method='GET',body}={})=>{
  const r=await fetch(BASE+'/api'+path,{method,headers:{...(token?{Authorization:'Bearer '+token}:{}),...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{})})
  return {status:r.status,body:await r.json().catch(()=>null)}
 }
 const c=await req('/captcha')
 const l=await req('/admin/login',{method:'POST',body:{password:CONFIG.password,captchaId:c.body?.id,captchaAnswer:'1'}})
 const token=l.body?.token
 const wall=Date.now(), DAY=86400000
 const created=await req('/banner-form/banners',{token,method:'POST',body:{
  title:'probe2', pageId:'catalog', pageType:'catalog', pagePath:'/catalog', pageLabel:'Каталог',
  slotKey:'catalog', imageUrl:'/uploads/1796080738704-278761fb.png', imageWidth:1240, imageHeight:155,
  href:'/catalog', price:0, startsAt:new Date(wall-3600000).toISOString(), endsAt:new Date(wall+7*DAY).toISOString(),
  publish:false }})
 const id=created.body?.banner?.id
 console.log('draft', created.status, created.body?.banner?.status)
 const pub=await req(`/banner-form/banners/${id}/actions/publish`,{token,method:'POST'})
 console.log('publish', pub.status, JSON.stringify(pub.body?.banner && {status:pub.body.banner.status, enabled:pub.body.banner.enabled, imageUrl:pub.body.banner.imageUrl}), pub.body?.error)
 const live=await req('/banner-form/live?pageId=catalog&pageType=catalog&path=%2Fcatalog')
 console.log('live', JSON.stringify(live.body?.banners))
 const db=JSON.parse(readFileSync(DB,'utf8'))
 const row=(db.adBanners||[]).find(r=>r.id===id)
 console.log('stored', JSON.stringify(row && {status:row.status,enabled:row.enabled,imageUrl:row.imageUrl,startsAt:row.startsAt,endsAt:row.endsAt}))
} finally { server.kill(); writeFileSync(DB,BACKUP) }
