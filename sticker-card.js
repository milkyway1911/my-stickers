// Self-contained MCP Apps resource. Change its versioned URI if its markup changes.
const uri = 'ui://widget/milkyway-sticker-v2.html'
const mimeType = 'text/html;profile=mcp-app'
const images = ['https://raw.githubusercontent.com','https://milkyway1911-stickers.vercel.app']
const meta = {
  ui: {prefersBorder:false, csp:{connectDomains:[],resourceDomains:images}},
  'openai/widgetPrefersBorder':false,
  'openai/widgetDescription':'一张小猫表情包，轻触可打开原图。无需重复描述或贴图。',
  'openai/widgetCSP':{connect_domains:[],resource_domains:images}
}
const descriptor = {uri,mimeType,name:'sticker-card',title:'小猫表情包',_meta:meta}
const html = String.raw`<!doctype html>
<html lang="zh-CN"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<style>
*{box-sizing:border-box}
html,body{margin:0;padding:0;background:transparent;color-scheme:light dark;font:14px system-ui,sans-serif}
#card{position:relative;display:grid;place-items:center;width:min(100%,202px);aspect-ratio:1;border-radius:20px;overflow:hidden;background:#faf7f1;color:#615345;text-decoration:none}
#card:focus-visible{outline:3px solid #db9146;outline-offset:-3px}
img{display:block;width:100%;height:100%;object-fit:contain;position:absolute;inset:0}
[hidden]{display:none}
@media(prefers-color-scheme:dark){#card{background:#302c2a;color:#fcefd9}#card.ready{background:#faf7f1}}
</style></head>
<body><a id="card" target="_blank" rel="noopener noreferrer"><span id="status" role="status">🐾</span><img id="pic" hidden alt=""></a>
<script>
'use strict'
const card=document.getElementById('card'),pic=document.getElementById('pic'),note=document.getElementById('status')
const base='https://raw.githubusercontent.com/milkyway1911/my-stickers/main/'
let received=false,inline=false,active='',lastSize=0
function post(message){if(parent!==window)parent.postMessage({jsonrpc:'2.0',...message},'*')}
function resize(){
  const height=Math.ceil(card.getBoundingClientRect().height)
  if(height>0 && height!==lastSize){
    lastSize=height
    post({method:'ui/notifications/size-changed',params:{height}})
    window.openai?.notifyIntrinsicHeight?.(height)
  }
}
function show(result){
  if(!result)return
  const info=result.structuredContent||result
  if(typeof info.id!=='string'||!/^[a-z][a-z0-9_-]*\/[1-9]\d*$/.test(info.id))return
  const png=Array.isArray(result.content)&&result.content.find(v=>v.type==='image'&&v.mimeType==='image/png')
  const data=png?.data
  const valid=typeof data==='string' && data.length<2800000 && data.startsWith('iVBORw0KGgo') && /^[A-Za-z0-9+/]+=*$/.test(data)
  if(active===info.id && (inline||!valid))return
  active=info.id;received=true;inline=valid
  const file=active+'.png',url=base+file
  const sources=[url,'https://milkyway1911-stickers.vercel.app/'+file]
  if(valid)sources.unshift('data:image/png;base64,'+data)
  card.href=url
  pic.alt=typeof info.label==='string'?info.label:'小猫表情包'
  card.setAttribute('aria-label','查看原图 · '+pic.alt)
  pic.onload=()=>{pic.hidden=false;note.hidden=true;card.className='ready';resize()}
  pic.onerror=()=>{if(sources.length)pic.src=sources.shift()
    else{pic.hidden=true;note.hidden=false;note.textContent='🐾 看表情'}}
  pic.src=sources.shift()
}
function legacy(){
  const api=window.openai,metadata=api?.toolResponseMetadata
  show(metadata?.mcp_tool_result)
  show(metadata?.call_tool_result)
  show(api?.toolOutput)
}
window.addEventListener('message',e=>{
  if(e.source!==parent || e.data?.jsonrpc!=='2.0')return
  const m=e.data
  if(m.id===1 && m.result){
    post({method:'ui/notifications/initialized',params:{}})
    lastSize=0;resize()
  }
  if(m.method==='ui/notifications/tool-result')show(m.params)
  if(m.method==='ui/notifications/tool-input' && !received)show(m.params?.arguments)
  if(m.method==='ui/resource-teardown' && m.id!=null)post({id:m.id,result:{}})
})
window.addEventListener('openai:set_globals',legacy)
post({id:1,method:'ui/initialize',params:{
  appInfo:{name:'milkyway-sticker',version:'2.0.0'},appCapabilities:{},protocolVersion:'2026-01-26'
}})
legacy()
if(window.ResizeObserver)new ResizeObserver(resize).observe(card)
setTimeout(()=>{legacy();if(!received){note.textContent='🐾 打开图库';card.href='https://milkyway1911-stickers.vercel.app/'}},6500)
</script></body></html>`
module.exports = {uri,descriptor,resource:{uri,mimeType,text:html,_meta:meta}}

