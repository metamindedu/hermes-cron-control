import { createRequire } from 'node:module'
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { spawnSync } from 'node:child_process'
import { createHash } from 'node:crypto'
const here=path.dirname(fileURLToPath(import.meta.url))
const [source,scratch]=process.argv.slice(2)
const mods=path.join(source,'apps/desktop/node_modules')
const require=createRequire(path.join(mods,'esbuild/package.json'))
const esbuild=require('esbuild')
const dir=await fs.mkdtemp(path.join(scratch,'crc-ui-'))
const mode=process.env.CRC_UI_DEV==='1'?'development':'production'
await esbuild.build({entryPoints:[path.join(here,'entry.jsx')],bundle:true,minify:mode==='production',platform:'browser',nodePaths:[mods],alias:{'@hermes/plugin-sdk':path.join(here,'sdk.js')},define:{'process.env.NODE_ENV':JSON.stringify(mode)},outfile:path.join(dir,'bundle.js')})
await fs.writeFile(path.join(dir,'ui.html'),`<!doctype html><html lang="ko"><meta charset="utf-8"><style>:root{--border:#cbd7de;--card:white;--muted-foreground:#526571;--foreground:#132b37}body{margin:0;background:#eef4f6;font:15px 'Segoe UI','Malgun Gothic',sans-serif}.frame{display:grid;grid-template-columns:200px minmax(0,1fr);height:100vh}.fixture-sidebar{padding:24px 14px;background:#173441;color:#dbeff3}.fixture-sidebar div{display:grid;gap:18px}.fixture-active{padding:9px;border-radius:7px;background:#254b57}@media(max-width:780px){.frame{grid-template-columns:minmax(0,1fr)}.fixture-sidebar{display:none}}</style><div id="app"></div><script src="bundle.js"></script>`)
const assets=path.join(source,'apps/desktop/release/win-unpacked/resources/app.asar.unpacked/dist/assets')
const cssFiles=(await fs.readdir(assets).catch(()=>[])).filter(n=>/^main-[\w-]+\.css$/.test(n))
const cssPath=process.env.HERMES_DESKTOP_THEME_CSS || (cssFiles.length===1 ? path.join(assets,cssFiles[0]) : '')
if(!cssPath)throw Error('Supply the actual packaged main stylesheet in HERMES_DESKTOP_THEME_CSS')
const css=await fs.readFile(cssPath)
if(!css.includes('--dt-card:')||!css.includes('--ui-text-tertiary:'))throw Error('The packaged stylesheet does not expose the expected tokens')
await fs.writeFile(path.join(dir,'host-theme.css'),css)
console.log('HOST_THEME_CSS',path.basename(cssPath),createHash('sha256').update(css).digest('hex'))
const p=spawnSync(path.join(mods,'electron/dist/electron.exe'),[path.join(here,'main.cjs'),dir],{stdio:'inherit',timeout:45000,env:{...process.env,ELECTRON_ENABLE_LOGGING:'0'}})
console.log('UI artifacts',dir)
if(p.error)throw p.error
process.exitCode=p.status??1
