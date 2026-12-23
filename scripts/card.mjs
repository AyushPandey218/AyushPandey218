import {readFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {stack} from './stack.mjs'
import {validate,stats} from './activity.mjs'
const purple=['#28104e','#553098','#8957e5','#bc8cff']
const bg='#0d1117',dim='#171d25',line='#30363d',white='#edf2f8',grey='#a4adb9',accent=purple[3]
const xml=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&apos;')
const rect=(x,y,w,h,c)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`
const text=(x,y,t,c=grey,size=15,b=400,a='start')=>`<text x="${x}" y="${y}" fill="${c}" font-size="${size}" font-weight="${b}" text-anchor="${a}">${xml(t)}</text>`
const fade=(delay,body,cls='in')=>`<g class="${cls}" style="animation-delay:${delay}ms">${body}</g>`
const wrap=(w,h,title,desc,body)=>`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-labelledby="title desc" font-family="ui-monospace,Consolas,Menlo,monospace"><title id="title">${xml(title)}</title><desc id="desc">${xml(desc)}</desc><rect x=".5" y=".5" width="${w-1}" height="${h-1}" rx="6" fill="${bg}" stroke="${line}"/>${body}</svg>\n`
const links=[['Portfolio','https://ayushpandey.is-a.dev'],['LinkedIn','https://linkedin.com/in/ayushpandey0618'],['Instagram','https://www.instagram.com/ayush_wg218'],['Buy Me a Coffee','https://buymeacoffee.com/ayush_wg218'],['Support with Wise','https://wise.com/pay/me/ayushp520']]
const work=[['NotchWave','Windows music overlay','Word-by-word lyrics'],['WanderLap','Indoor cycling tours','Live 3D navigation'],['FlowDeck','Android remote for PC','Rust + Kotlin'],['Swift Speak','On-device dictation','Whisper + Rust'],['CodeQuest','Coding practice','Game challenges']]
const rule=y=>rect(36,y,888,1,line)
const heading=(x,y,s)=>rect(x,y-10,10,10,accent)+text(x+20,y,s,accent,16,700)
const css=`<style>.flash,.scan,.tick,.shard{opacity:0}@media (prefers-reduced-motion: no-preference){
.in{animation:show 260ms ease-out backwards}
.shard{transform-box:fill-box;transform-origin:center;animation:assemble 550ms cubic-bezier(.2,.7,.24,1)}
.scan{animation:sweep 1080ms 220ms linear}
.tick{animation:tick 1ms linear}
.finish{animation:finish 1ms step-end backwards}
@keyframes tick{from,to{opacity:1}}
@keyframes finish{from{opacity:0}to{opacity:1}}
@keyframes sweep{0%{opacity:0;transform:translateY(24px)}14%,85%{opacity:.95}100%{opacity:0;transform:translateY(256px)}}
@keyframes assemble{0%{opacity:0;transform:translate(var(--dx),var(--dy)) scale(.25)}20%{opacity:.95}100%{opacity:1;transform:translate(0,0) scale(1)}}.flash{opacity:0;animation:flash 600ms backwards}
.grow{transform-box:fill-box;transform-origin:center bottom;animation:grow 380ms ease-out backwards}
@keyframes grow{from{transform:scaleY(0)}to{transform:scaleY(1)}}
@keyframes show{from{opacity:0}to{opacity:1}}

@keyframes flash{0%,100%{opacity:0}45%{opacity:.6}}
}</style>`
const repoName=name=>name==='Swift Speak'?'swift-speak':name.toLowerCase()
function glow(){
  let result=''
  for(let r=135;r>0;r-=2){
    const t=(1-r/135)**2
    const color=[13+90*t,17+27*t,23+160*t].map(Math.round).join(',')
    result+='<ellipse cx="746" cy="138" rx="'+r+'" ry="'+r+'" fill="rgb('+color+')"/>'
  }
  return result
}
function tile(x,y,color,n,yIndex,delay){
  let parts=''
  for(let i=0;i<4;i++){
    const dx=(n*31+yIndex*67+i*109)%157-78
    const dy=Math.min(186-y,Math.max(65-y,(n*79+yIndex*37+i*83)%119-59))
    parts+='<g class="shard" style="--dx:'+dx+'px;--dy:'+dy+'px;animation-delay:'+delay+'ms">'+rect(x+i%2*8,y+Math.floor(i/2)*8,8,8,i===0?accent:color)+'</g>'
  }
  return parts+fade(delay+549,rect(x,y,16,16,color),'finish')
}
function counter(x,y,value,color,size,anchor,start){
  const draw=v=>text(x,y,v,color,size,700,anchor)
  if(!/^\d/.test(value))return draw(value)
  const n=Number(value.replaceAll(',','').split(' ')[0])
  if(!n)return draw(value)
  const steps=Math.min(16,n),duration=640
  let frames=''
  for(let i=0;i<steps;i++){
    const v=Math.floor(i*n/steps)
    const ms=Math.round(i*duration/steps)
    const length=Math.round((i+1)*duration/steps)-ms
    frames+='<g class="tick" aria-hidden="true" style="animation-delay:'+(start+ms)+'ms;animation-duration:'+length+'ms">'+draw(fmt(v)+(value.includes(' day')?(v===1?' day':' days'):''))+'</g>'
  }
  return '<g class="counter">'+frames+fade(start+duration-1,draw(value),'finish')+'</g>'
}
export const repositories=['NotchWave','Wanderlap','FlowDeck','swift-speak','Codequest']
export const rowNames=repositories.map(name=>'project-'+name.toLowerCase())
function profile(metrics,projectRows){
  const rows=readFileSync('data/portrait-outdoor.txt','utf8').trim().split(/\r?\n/)
  assert(rows.length===160&&rows.every(r=>/^[0-4]{160}$/.test(r)),'Invalid approved portrait B')
  let out=css+glow()
  for(let y=0;y<160;y++){
    const groups=['','','','']
    for(let x=0;x<160;x++){
      const k=Number(rows[y][x])
      if(k)groups[k-1]+='M'+(x*15)+' '+y*15+'h13v13h-13Z'
    }
    out+=fade(y*4,'<g transform="translate(628 18) scale(.1)">'+groups.map((p,k)=>p?'<path fill="'+purple[k]+'" d="'+p+'"/>':'').join('')+'</g>')
  }
  out+='<g class="scan" aria-hidden="true">'+rect(640,0,218,1,purple[2])+rect(658,0,182,1.5,accent)+rect(704,0,92,1.5,'#f4dfff')+'</g>'
  out+=text(94,53,'@AyushPandey218 / HARYANA, INDIA')+text(94,218,'Ayush Pandey / Full Stack Developer',white,16,700)+text(94,243,'MCA (AI & ML) at K.R. Mangalam University',accent,16,700)
  const letters=[[14,17,17,31,17,17,17],[17,17,10,4,4,4,4],[17,17,17,17,17,17,14],[15,16,16,14,1,1,30],[17,17,17,31,17,17,17]]
  letters.forEach((glyph,i)=>glyph.forEach((bits,y)=>{
    for(let j=0;j<5;j++){
      const n=i*6+j,x=94+n*19,t=70+y*18,d=(n*43+y*97+n*y*23)%455
      out+=rect(x,t,16,16,dim)
      const lit=bits&(16>>j)
      out+=lit?tile(x,t,purple[1+((n*7+y*5+d)%3)],n,y,d):fade(d,rect(x,t,16,16,purple[1]),'flash')
    }
  }))
  out+=rule(278)+heading(43,316,'SELECTED WORK')+text(236,316,'PROJECT')+text(472,316,'FEATURES')+text(767,316,'STARS',grey,14,400,'end')+text(916,316,'APK + EXE',grey,14,400,'end')
  work.forEach(([name,description,tools],i)=>{
    const y=352+i*46
    const m=metrics?.projects.get(repoName(name))
    const downloads=name==='CodeQuest'?'N/A':m?fmt(m.downloads):'-'
    const arrowX=76+name.length*10+(name==='CodeQuest'?36:9)
    const mark=(name==='CodeQuest'?text(174,y+5,'©',accent,16,700):'')+
      '<path d="M0 10L10 0M1 0H10V9" transform="translate('+arrowX+' '+(y-5)+')" fill="none" stroke="'+accent+'" stroke-width="2"/>'
    const row=fade(520+i*180,mark+(i?rect(49,y-23,2,17,purple[1]):'')+(i<work.length-1?rect(49,y+6,2,17,purple[1]):'')+rect(44,y-6,12,12,purple[2])+(!i?rect(47,y-3,6,6,bg):'')+text(76,y+6,name,white,16,700)+text(236,y+6,description,grey,14)+text(472,y+6,tools,grey,14)+text(767,y+6,m?fmt(m.stars):"—",accent,15,700,"end")+text(916,y+6,downloads,downloads==='N/A'?grey:white,15,700,'end'))
    projectRows.push({body:row,alt:name+(name==='CodeQuest'?' ©':'')+' on GitHub. '+description+'. '+tools+'. '+(m?fmt(m.stars)+' stars. ':'')+(downloads==='N/A'?'Downloads not applicable.':downloads+' APK and EXE downloads.')})
  })
  return out
}
function skills(){
  let out=heading(43,32,'LANGUAGES & STACK')
  stack.forEach(([label,icon],i)=>{
    const x=95+i*110
    out+=fade(980+i*58,'<g transform="translate('+(x-18)+' 55)">'+icon+'</g>'+text(x,114,label,grey,14,400,'middle'))
  })
  return out
}
const introHeight=329
const intro=body=>wrap(960,introHeight,'Ayush Pandey','Full Stack Developer, MCA and selected work',body)
const lower=(body,height=516)=>wrap(960,height,'Stack and contributions','Developer tools, public activity and ten weeks of contributions',css+body)
const fmt=n=>n.toLocaleString('en-US')
const date=d=>new Date(d).toLocaleDateString('en-US',{month:'short',day:'numeric',timeZone:'UTC'})
function activity(m,caption){
  let out='<g transform="translate(0 -585)">'+rule(725)+heading(43,763,'PUBLIC ACTIVITY')+text(918,763,caption,grey,14,400,'end')
  const icons=['M0 12H6M18 12H24M6 12a6 6 0 1 0 12 0a6 6 0 1 0-12 0','M12 1L15 8L23 9L17 15L19 23L12 19L5 23L7 15L1 9L9 8Z','M12 1V16M5 9L12 16L19 9M2 16V22H22V16','M13 1C14 9 4 9 4 15A8 8 0 0 0 20 15L18 8L15 12Q17 6 13 1Z']
  const values=m?[fmt(m.commits),fmt(m.stars),fmt(m.downloads),m.current+(m.current===1?' day':' days')]:Array(4).fill('—')
  ;['Total commits','Total stars','APK + EXE downloads','Current streak'].forEach((label,i)=>{
    const x=52+224*i
    if(i)out+=rect(x-31,795,1,62,line)
    out+=fade(690+i*205,'<path transform="translate('+x+' 798)" stroke="'+purple[2]+'" stroke-width="2" fill="none" d="'+icons[i]+'"/>'+counter(x+37,822,values[i],white,Math.min(32,Math.floor(245/values[i].length)),'start',690+i*205)+text(x,855,label))
  })
  return out+rule(884)+heading(43,924,'CONTRIBUTIONS')
}

function calendar(days,total,active,longest){
  const start=days[0].date,end=days.at(-1).date
  let body=text(916,924,date(start)+' – '+date(end)+', '+end.slice(0,4),grey,14,400,'end')
  const weeks=Array.from({length:10},(_,i)=>days.slice(i*7,i*7+7).reduce((n,d)=>n+d.contributionCount,0))
  const peak=Math.max(1,...days.map(d=>d.contributionCount)),max=Math.max(1,...weeks)
  body+=text(44,954,'DAILY ACTIVITY',grey,13)+text(310,954,'WEEKLY TOTALS',grey,13)+text(700,954,'YEAR TO DATE',grey,13)
  days.forEach(({contributionCount:n},i)=>{
    body+=fade(1300+i*13,rect(44+17*Math.floor(i/7),968+15*(i%7),12,12,n?purple[Math.ceil(4*n/peak)-1]:dim))
  })
  weeks.forEach((value,i)=>{
    const x=310+i*32,h=Math.round(value/max*72)
    body+=rect(x,1056,20,1,line)+fade(1460+i*65,rect(x,1056-h,20,h,purple[value===max?3:2]),'grow')+fade(1670+i*62,text(x+10,1049-h,fmt(value),white,value>999?10:12,400,'middle'))
  })
  body+=text(310,1075,date(start),grey,12)+text(618,1075,date(end),grey,12,400,'end')
  ;[[fmt(total),'Contributions'],[fmt(active),'Active days'],[longest+' days','Longest streak']].forEach(([value,label],i)=>{
    body+=fade(1500+i*150,text(700,987+i*36,label,grey,14)+counter(916,987+i*36,value,i?accent:white,17,'end',1500+i*150))
  })
  return body+'</g>'
}
export function render(snapshot){
  const s=validate(snapshot),year=s.date.slice(0,4)
  const days=s.days.slice(-70),annual=s.days.filter(d=>d.date.startsWith(year))
  const active=annual.filter(d=>d.contributionCount).length
  const m=stats(s)
  const rows=[]
  const top=profile(m,rows)
  let out=skills()+activity(m,'AS OF '+date(s.date).toUpperCase()+', '+year)
  out+=calendar(days,s.total,active,m.longest)
  const files={'profile.svg':wrap(960,1086,'Ayush Pandey — GitHub profile','Full Stack Developer pursuing an MCA in AI & ML at K.R. Mangalam University in Haryana, India. Selected projects, stack and activity.',top+rows.map(r=>r.body).join('')+rule(570)+'<g transform="translate(0 570)">'+out+'</g>'),'profile-top.svg':intro(top),'profile-bottom.svg':lower(out)}
  const linkedRows=rows.map(({body,alt},i)=>{
    const key=rowNames[i],url='https://github.com/AyushPandey218/'+repositories[i]
    const h=i===rows.length-1?57:46
    const fragment=css+'<g transform="translate(0 -'+(introHeight+i*46)+')">'+body+'</g>'
    files[key+'.svg']=wrap(960,h,work[i][0],alt,fragment).replace(/<rect [^>]+>/,rect(0,0,960,h,bg))
    return '<a href="'+url+'"><picture><source media="(prefers-reduced-motion: reduce)" srcset="./'+key+'.png"><img src="./'+key+'.svg" width="960" align="middle" alt="'+xml(alt)+'"></picture></a>'
  })
  const {buttons,assets}=linkButtons(s.views,s.date)
  Object.assign(files,assets)
  files['README.md']=['<picture>','  <source media="(prefers-reduced-motion: reduce)" srcset="./profile-top.png">','  <img src="./profile-top.svg" width="960" align="middle" alt="Ayush Pandey, Full Stack Developer pursuing an MCA in AI &amp; ML at K.R. Mangalam University in Haryana, India. Selected work.">','</picture><br>',linkedRows.join('<br>\n'),'',...buttons,'','<picture>','  <source media="(prefers-reduced-motion: reduce)" srcset="./profile-bottom.png">','  <img src="./profile-bottom.svg" alt="Languages and stack, contribution calendar and weekly totals. '+fmt(m.commits)+' commits, '+fmt(m.stars)+' stars, '+fmt(m.downloads)+' APK + EXE downloads and a '+m.current+'-day streak.">','</picture>',''].join('\n')
  return files
}
// Nine rows of nine square pixels per icon.
const marks=[
  [8,8,76,146,273,146,100,32,32],
  [384,384,0,366,355,355,355,355,355],
  [254,261,313,325,325,325,313,257,254],
  [80,160,0,510,259,259,510,252,120],
  [510,255,6,252,120,48,96,192,384]
]
function pixelMark(i){
  let pixels=''
  marks[i].forEach((bits,y)=>{
    for(let x=0;x<9;x++)if(bits&(256>>x))pixels+=rect(6+x*2,4+y*2,2,2,y<3?'#dcc0ff':accent)
  })
  return pixels
}
export function linkButtons(count,asOf){
  const files={}
  const buttons=links.map(([label,url],i)=>{
    const caption=['Portfolio','LinkedIn','Instagram','Coffee','Wise'][i]
    const path='profile-link-'+i+'.svg',w=caption.length*7+35
    const icon=pixelMark(i)
    files[path]=wrap(w,26,label,'Open '+label,css+fade(620+i*65,icon+text(28,17,caption,white,12,700)))
    return '<a href="'+xml(url)+'"><img src="./'+path+'?v=2" width="'+w+'" align="middle" alt="'+xml(label)+'"></a>'
  })
  const number=fmt(count),w=81+number.length*8
  const eye=[0,0,124,130,313,130,124,0,0].map((bits,y)=>Array.from({length:9},(_,x)=>bits&(256>>x)?rect(7+x*2,4+y*2,2,2,accent):'').join('')).join('')
  const title='Total profile views: '+number+' as of '+asOf
  files['profile-views.svg']=wrap(w,26,title,'Updated with the profile card',css+fade(945,eye+text(30,17,'Views',white,12,700)+text(w-8,17,number,accent,12,700,'end')))
  const views='<img src="./profile-views.svg?v='+count+'" align="middle" width="'+w+'" alt="'+xml(title)+'"><img src="https://komarev.com/ghpvc/?username=AyushPandey218&amp;style=pixel" width="1" height="1" alt="">'
  return {buttons:['<p align="center">',...buttons,views,'</p>'],assets:files}
}
