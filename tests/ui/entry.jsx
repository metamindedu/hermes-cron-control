import { createRoot } from 'react-dom/client'
import { StrictMode } from 'react'
import { jsx, jsxs } from 'react/jsx-runtime'
import Plugin from '../../desktop/plugin.js'
import { receipt, rest, storage, ROUTES_AREA } from '@hermes/plugin-sdk'

const entries = []
const dispose=[]
const events=new Map()
const ctx={rest,storage,register(e){entries.push(e)},onDispose(fn){dispose.push(fn)},
  onEvent(n,f){events.set(n,f)},setTimeout:(fn,ms)=>window.setTimeout(fn,ms),setInterval:(fn,ms)=>window.setInterval(()=>{if(!receipt.pausePolling)fn()},ms),os:{writeClipboard:async(text)=>{receipt.copied=text;return true},notify:n=>receipt.notify.push(n)}}
const lang = new URLSearchParams(location.search).get('lang')
if (lang === 'en' || lang === 'ko') storage.values.uiLanguage = lang
if (new URLSearchParams(location.search).get('remoteFocus')==='1') receipt.setRestOwner({connectionId:'fixture-remote',profile:'default'})
const uiLang = lang === 'en' ? 'en' : 'ko'
Plugin.register(ctx)
const root=createRoot(document.getElementById('app'))
const render=(visible=true)=>{
const frame=jsxs('div',{className:'frame',children:[
  jsx('aside',{className:'fixture-sidebar',children:jsxs('div',{children:[jsx('strong',{children:'Hermes'}),jsx('span',{children:uiLang==='en'?'All profiles':'모든 프로필'}),jsx('span',{className:'fixture-active',children:uiLang==='en'?'Cron Control':'크론 관제 센터'})]})}),
  visible?entries.find(e=>e.area===ROUTES_AREA).render():null
]})
root.render(process.env.NODE_ENV==='development'?jsx(StrictMode,{children:frame}):frame)
}
render()
window.test={receipt,render,emit:()=>events.get('cron.changed')?.(),dispose:()=>dispose.forEach(fn=>fn())}
