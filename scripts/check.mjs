import {readFileSync,writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {render,rowNames,repositories} from './card.mjs'
import {browser} from './browser.mjs'
import {github,user} from './activity.mjs'
export function safe(source){
  assert(!/<!|<\?|\bon\w+\s*=|href\s*=|url\s*\(|@import|@font-face|javascript:|data:|\\\\/i.test(source),'Forbidden SVG attribute or resource')
  for(const [,tag] of source.matchAll(/<\/?([^\s/>]+)/g))
    assert(['svg','title','desc','path','g','rect','circle','ellipse','text','style'].includes(tag),'Forbidden SVG element '+tag)
  assert(source.includes('<title ')&&source.includes('<desc '),'Missing SVG accessible name or description')
  if(source.includes('animation:'))assert(source.includes('@media (prefers-reduced-motion: no-preference)')&&!source.includes('infinite'),'Unsafe animation')
}
export function markdown(html,md){
  assert(!/<details\b/i.test(md),'Unexpected expanded statistics section')
  const pictures=[...html.matchAll(/<picture\b[^>]*>[\s\S]*?<\/picture>/gi)]
  assert(pictures.length===7,'Markdown lost picture element')
  for(const [i,name] of ['profile-top',...rowNames,'profile-bottom'].entries()){
    const picture=pictures[i][0]
    assert(picture.includes('prefers-reduced-motion: reduce')&&picture.includes(name+'.png')&&picture.includes(name+'.svg'),'Markdown lost '+name)
  }
  const anchors=[...html.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)]
  repositories.forEach((repo,i)=>{
    const href='href="https://github.com/AyushPandey218/'+repo+'"'
    assert(anchors.some(([,a,b])=>a.includes(href)&&b.includes(rowNames[i]+'.svg')&&b.includes(rowNames[i]+'.png')),'Missing project link for '+repo)
  })
  const strip=html.slice(pictures[5].index+pictures[5][0].length,pictures[6].index)
  assert(/<img\b[^>]*alt="Total profile views: [0-9,]+ as of [0-9-]+"/i.test(strip),'Markdown lost profile views')
  assert(strip.includes('profile-views.svg')&&strip.includes('komarev.com/ghpvc/'),'Missing counter or view badge')
  const targets=[...md.matchAll(/<a href="([^"]+)"><img src="\.\/([^"]+)"/g)]
  assert(targets.length===5,'Missing button definitions')
  for(const [,url,path] of targets)assert([...strip.matchAll(/<a\b([^>]*)>([\s\S]*?)<\/a>/gi)].some(([,a,b])=>a.includes('href="'+url+'"')&&b.includes('<img ')&&b.includes(path)),'Markdown lost button '+path)
}
export async function check(dir='.',make=false,offline=false){
  const get=name=>readFileSync(join(dir,name),'utf8').replaceAll('\r\n','\n')
  const expected=render(JSON.parse(get('data/profile.json')))
  for(const [name,content] of Object.entries(expected)){
    const actual=get(name)
    if(name.endsWith('.svg'))safe(actual)
    assert(actual===content,name+' differs from validated snapshot rendering')
  }
  console.log('PASS snapshot dates, totals, repository coverage and release assets')
  console.log('PASS deterministic card, numeric labels, accessible README and five standalone buttons')
  console.log('PASS SVG allowlist and resource restrictions')
  await browser(async b=>{
    for(const name of Object.keys(expected).filter(n=>n.endsWith('.svg')))await b.open(join(dir,name))
    console.log('PASS browser XML parsing and text bounds for 14 SVGs')
    for(const name of ['profile','profile-top','profile-bottom',...rowNames]){
    const path=join(dir,name+'.svg')
    await b.open(path)
    const still=await b.shot()
    if(make)writeFileSync(join(dir,name+'.png'),still)
    assert(still.equals(readFileSync(join(dir,name+'.png'))),'PNG differs from reduced-motion render in this browser')
    await b.open(path,false)
    assert(await b.evaluate(`(async()=>{
      const list=document.getAnimations()
      if(!list.length||list.some(a=>a.effect.getTiming().iterations!==1||a.effect.getComputedTiming().endTime>2500))return false
      await Promise.all(list.map(a=>a.finished))
      return true
    })()`),'Animation missing, looping or too long')
    const last=await b.shot()
    // Composited vector edges can differ slightly in Chromium after an opacity animation.
    const diff=await b.evaluate(`(async()=>{
      async function pixels(base64){
        const raw=Uint8Array.from(atob(base64),c=>c.charCodeAt(0))
        const image=await createImageBitmap(new Blob([raw],{type:'image/png'}))
        const ctx=new OffscreenCanvas(image.width,image.height).getContext('2d')
        ctx.drawImage(image,0,0)
        return ctx.getImageData(0,0,image.width,image.height).data
      }
      const a=await pixels('${still.toString('base64')}'),b=await pixels('${last.toString('base64')}')
      let count=0,peak=0
      for(let i=0;i<a.length;i+=4){
        const delta=Math.max(...[0,1,2,3].map(j=>Math.abs(a[i+j]-b[i+j])))
        if(delta)count++
        peak=Math.max(delta,peak)
      }
      return {count,peak}
    })()`)
    assert(diff.count<=100&&diff.peak<=32,'Finished animation differs from still: '+JSON.stringify(diff))
    console.log('PASS '+name+' one-shot animation within 2.5 s and reduced-motion PNG ('+diff.count+' differing pixels, maximum channel delta '+diff.peak+')')
    }
  })
  const md=get('README.md')
  if(offline){markdown(md,md);console.log('SKIP GitHub Markdown API in offline self-test');return}
  markdown(await github('markdown',{text:md,mode:'gfm',context:user+'/'+user}),md)
  console.log('PASS GitHub Markdown API preserved picture and linked buttons')
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href)check().catch(e=>{console.error(e.message);process.exitCode=1})
