import { createRoot } from 'react-dom/client'
import { jsx, jsxs } from 'react/jsx-runtime'
import Plugin from '../../desktop/plugin.js'
import { receipt, rest, ROUTES_AREA } from '@hermes/plugin-sdk'

const entries = []
const dispose=[]
const events=new Map()
const ctx={rest,register(e){entries.push(e)},onDispose(fn){dispose.push(fn)},
  onEvent(n,f){events.set(n,f)},setTimeout:(fn,ms)=>window.setTimeout(fn,ms),setInterval:(fn,ms)=>window.setInterval(fn,ms),os:{writeClipboard:async(text)=>{receipt.copied=text;return true},notify:n=>receipt.notify.push(n)}}
Plugin.register(ctx)
createRoot(document.getElementById('app')).render(jsxs('div',{className:'frame',children:[
  jsx('aside',{className:'fixture-sidebar',children:jsxs('div',{children:[jsx('strong',{children:'Hermes'}),jsx('span',{children:'모든 프로필'}),jsx('span',{className:'fixture-active',children:'크론 관제 센터'})]})}),
  entries.find(e=>e.area===ROUTES_AREA).render()
]}))
window.test={receipt,emit:()=>events.get('cron.changed')?.(),dispose:()=>dispose.forEach(fn=>fn())}
