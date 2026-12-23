import {mkdtempSync,mkdirSync,writeFileSync,readFileSync,existsSync,copyFileSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {tmpdir} from 'node:os'
import assert from 'node:assert/strict'
import {collect,validate,stats,shift,today,user,zone} from './activity.mjs'
import {render,rowNames} from './card.mjs'
import {check,safe,markdown} from './check.mjs'
import {browser} from './browser.mjs'

const mode=process.argv[2]
const interval=Number(process.env.REFRESH_INTERVAL_DAYS??5)
assert(Number.isSafeInteger(interval)&&interval>0,'Invalid REFRESH_INTERVAL_DAYS')
const pngs=['profile.png','profile-top.png','profile-bottom.png',...rowNames.map(key=>key+'.png')]
function fixture(){
  const date='2024-03-01',days=Array.from({length:70},(_,i)=>({date:shift(date,i-69),contributionCount:i%6}))
  return {date,user,zone,views:1056,days,total:days.slice(9).reduce((n,d)=>n+d.contributionCount,0),firstYear:2023,history:[{year:2023,commits:234,total:0,counts:Array(365).fill(0)}],commits:1000,repoCount:1,
    repos:[{id:'test',name:'swift-speak',stars:55,releaseCount:1,releases:[{id:'rel',assetCount:2,assets:[{id:'a',name:'setup.exe',downloadCount:4},{id:'b',name:'portable.EXE',downloadCount:5}]}]}]}
}
async function testPages(){
  const original=globalThis.fetch
  const token=process.env.PROFILE_TOKEN
  process.env.PROFILE_TOKEN='offline-test'
  const page=(nodes,totalCount=nodes.length,hasNextPage=false)=>({nodes,totalCount,pageInfo:{hasNextPage,endCursor:hasNextPage?'more':null}})
  const release={id:'release',releaseAssets:page([{id:'1',name:'mobile.ApK',downloadCount:3}],2,true)}
  const repo={id:'test',name:'NotchWave',stargazerCount:7,releases:page([release],2,true)}
  try{
    globalThis.fetch=async (_,options)=>{
      if(String(_).startsWith('https://komarev.com/')){
        assert(!options.headers?.Authorization)
        return new Response('<svg><text>Views</text><text>1,056</text></svg>')
      }
      const {variables:v,query}=JSON.parse(options.body)
      let data
      if(v.from){
        const days=[]
        for(let d=v.from.slice(0,10);d<=v.to.slice(0,10);d=shift(d,1))days.push({date:d,contributionCount:Number(d>='2024-12-30'&&d<'2025-01-02')})
        data={user:{createdAt:'2024-01-01',contributionsCollection:{totalCommitContributions:1,contributionCalendar:{totalContributions:days.filter(d=>d.contributionCount).length,weeks:[{contributionDays:days}]}}}}
      }else if(v.id==='test')data={node:{items:page([{id:'other',releaseAssets:page([])}],2)}}
      else if(v.id==='release')data={node:{items:page([{id:'2',name:'app.ExE',downloadCount:5}],2)}}
      else if(query.includes('repositories('))data={user:{repositories:page([repo])}}
      return new Response(JSON.stringify({data}))
    }
    const s=await collect('2025-01-02')
    const m=stats(s)
    assert(s.views===1056&&s.days.length===70&&m.current===3&&m.longest===1&&m.downloads===8&&m.commits===2)
    console.log('PASS paginated releases and assets, leap year, January calendar and cross-year streak')
  }finally{
    globalThis.fetch=original
    if(token===undefined)delete process.env.PROFILE_TOKEN
    else process.env.PROFILE_TOKEN=token
  }
}
async function main(){
  const test=mode==='--self-test'
  const root=mkdtempSync(join(tmpdir(),'profile-'))
  try{
    if(test){
      console.log('Offline self-test with temporary fixtures only')
      await testPages()
      const s=fixture()
      validate(s)
      const m=stats(s)
      assert(m.commits===1234&&m.stars===55&&m.downloads===9&&m.projects.get('swift-speak').downloads===9)
      assert(!render(s)['profile.svg'].includes('LANGUAGE SHARE'))
      const row=render(s)['profile.svg'].split('>Swift Speak</text>')[1].split('>CodeQuest</text>')[0]
      assert(row.includes('>55</text>')&&row.includes('>9</text>'))
      const mixed=fixture()
      const rel=mixed.repos[0].releases[0]
      for(const name of ['app.apk.sig','bundle.zip','installer.exe.sha256','client.msi','bin.dmg','note.txt']){
        rel.assets.push({id:name,name,downloadCount:100})
        rel.assetCount++
      }
      assert(stats(mixed).downloads===9&&stats(mixed).projects.get('swift-speak').downloads===9)
      rel.assets=rel.assets.slice(2)
      rel.assetCount=rel.assets.length
      assert(stats(mixed).downloads===0)
      mixed.repos.push({id:'cq',name:'Codequest',stars:2,releaseCount:0,releases:[]})
      mixed.repoCount++
      const top=render(mixed)['profile.svg']
      assert(top.split('>Swift Speak</text>')[1].split('>CodeQuest</text>')[0].includes('>0</text>'))
      assert(top.split('>CodeQuest</text>')[1].includes('>N/A</text>'))
      console.log('PASS CodeQuest shows N/A while zero APK/EXE downloads remain numeric elsewhere')
      delete rel.assets[0].name
      assert.throws(()=>validate(mixed),/filename/)
      console.log('PASS APK/EXE-only totals, mixed case, other formats excluded, missing filenames rejected')
      const missing=fixture()
      missing.repos[0].releases[0].assets.pop()
      assert.throws(()=>validate(missing),/Incomplete release assets/)
      console.log('PASS lifetime commits, stars, release downloads, project matching and incomplete asset rejection')
      assert.throws(()=>validate({...s,days:s.days.slice(1)}))
      assert.throws(()=>validate({...s,total:0}))
      assert.throws(()=>validate({...s,repoCount:2}))
      assert.throws(()=>safe('<script/>'))
      const md=render(s)['README.md']
      assert.throws(()=>markdown(md.replace('<picture>',''),md))
      assert.throws(()=>markdown(md.replace('/swift-speak"','/wrong"'),md))
      assert(render(s)['project-codequest.svg'].includes('>©</text>'))
      assert.throws(()=>markdown(md.replace('profile-link-1','missing'),md))
      console.log('PASS negative checks for truncation, totals, unsafe SVG and missing markup')
      const header=join(root,'header.svg')
      writeFileSync(header,render(s)['profile-top.svg'].replace('x="94"','x="999"'))
      await browser(async b=>{
        await assert.rejects(b.open(header),/Text outside/)
      })
      console.log('PASS deliberate text overflow rejected')
    }
    const path='data/profile.json'
    if(mode==='--scheduled'&&existsSync(path)){
      const old=JSON.parse(readFileSync(path))
      const needsRefresh=old.repos.some(r=>r.releases.some(l=>l.assets.some(a=>!a.name)))
      if(needsRefresh)console.log('Refreshing legacy snapshot for APK/EXE download counts.')
      else validate(old)
      if(!needsRefresh&&['README.md',...pngs,'profile.svg','profile-top.svg','profile-bottom.svg','profile-views.svg',...rowNames.map(key=>key+'.svg'),...[0,1,2,3,4].map(i=>'profile-link-'+i+'.svg')].every(p=>existsSync(p))&&today()<shift(old.date,interval)){console.log('Next refresh due '+shift(old.date,interval)+'. No changes.');return}
    }
    mkdirSync(join(root,'data'))
    const data=test?fixture():await collect()
    writeFileSync(join(root,path),JSON.stringify(validate(data),null,2)+'\n')
    const files=render(JSON.parse(readFileSync(join(root,path))))
    for(const [name,content] of Object.entries(files))writeFileSync(join(root,name),content)
    const paths=[path,...Object.keys(files)]
    if(mode&&['--scheduled','--manual'].includes(mode)&&pngs.every(p=>existsSync(p))&&paths.every(p=>existsSync(p)&&readFileSync(p).equals(readFileSync(join(root,p))))){
      console.log('Nothing changed.');return
    }
    await check(root,true,test)
    if(test){
      writeFileSync(join(root,'profile.svg'),files['profile.svg'].replace('1,234','9,876'))
      await assert.rejects(check(root,false,true),/differs from validated snapshot/)
      console.log('PASS tampered number rejected. Temporary test data discarded.')
      return
    }
    for(const p of [...paths,...pngs])copyFileSync(join(root,p),p)
    console.log('Profile rebuilt and verified.')
  }finally{rmSync(root,{recursive:true,force:true,maxRetries:3})}
}
main().catch(e=>{console.error('Build stopped: '+e.message);process.exitCode=1})
