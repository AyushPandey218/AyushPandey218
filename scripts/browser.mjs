import {spawn} from 'node:child_process'
import {existsSync,readFileSync,mkdtempSync,rmSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {setTimeout as wait} from 'node:timers/promises'
import assert from 'node:assert/strict'
export async function browser(job){
  const dir=mkdtempSync(join(tmpdir(),'card-'))
  const exe=process.env.CHROME_BIN||(process.platform==='win32'?'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe':process.platform==='darwin'?'/Applications/Google Chrome.app/Contents/MacOS/Google Chrome':'google-chrome')
  const env={...process.env}
  for(const key of ['PROFILE_TOKEN','GITHUB_TOKEN','GH_TOKEN'])delete env[key]
  const child=spawn(exe,['--headless','--no-first-run','--disable-gpu','--disable-background-networking','--remote-debugging-port=0','--user-data-dir='+dir,'about:blank'],{stdio:'ignore',windowsHide:true,env})
  let error,ws
  child.on('error',e=>error=e)
  try{
    const portfile=join(dir,'DevToolsActivePort')
    for(let i=0;i<150&&!existsSync(portfile)&&!error;i++)await wait(100)
    assert(existsSync(portfile),'Browser unavailable. Set CHROME_BIN to Chrome or Edge.')
    const port=Number(readFileSync(portfile,'utf8').split('\n')[0])
    const tab=(await (await fetch('http://127.0.0.1:'+port+'/json/list')).json()).find(t=>t.type==='page')
    ws=new WebSocket(tab.webSocketDebuggerUrl)
    await new Promise((yes,no)=>{ws.onopen=yes;ws.onerror=()=>no(Error('Browser connection failed'))})
    let id=0
    const call=(method,params={})=>new Promise((yes,no)=>{
      const timer=setTimeout(()=>no(Error('Browser timeout: '+method)),20000)
      ws.onmessage=e=>{const m=JSON.parse(e.data);if(m.id===id){clearTimeout(timer);m.error?no(Error(method+' failed')):yes(m.result)}}
      ws.send(JSON.stringify({id:++id,method,params}))
    })
    const evaluate=async expression=>{
      const r=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true})
      if(r.exceptionDetails)throw Error(r.exceptionDetails.exception.description)
      return r.result.value
    }
    async function open(file,reduce=true){
      await call('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:reduce?'reduce':'no-preference'}]})
      const url=pathToFileURL(resolve(file)).href
      await call('Page.navigate',{url})
      for(let i=0;i<100;i++){
        await wait(40)
        if(await evaluate(`location.href===${JSON.stringify(url)}&&document.readyState==='complete'`))break
      }
      assert(await evaluate(`location.href===${JSON.stringify(url)}&&document.documentElement.localName==='svg'&&!document.querySelector('parsererror')`),'Invalid SVG '+file)
      const [width,height]=await evaluate('[document.documentElement.width.baseVal.value,document.documentElement.height.baseVal.value]')
      await call('Emulation.setDeviceMetricsOverride',{width,height,deviceScaleFactor:1,mobile:false})
      await evaluate('document.fonts.ready.then(()=>true)')
      const bad=await evaluate(`[...document.querySelectorAll('text')].filter(t=>{
        const b=t.getBoundingClientRect();return b.left<0||b.top<0||b.right>innerWidth||b.bottom>innerHeight
      }).map(t=>t.textContent)`)
      assert(!bad.length,'Text outside '+file+': '+bad.join(', '))
      if(reduce)assert(await evaluate("matchMedia('(prefers-reduced-motion: reduce)').matches&&!document.getAnimations().length"),'Reduced motion failed')
    }
    const shot=async()=>Buffer.from((await call('Page.captureScreenshot',{format:'png'})).data,'base64')
    return await job({open,shot,evaluate})
  }finally{
    ws?.close();child.kill()
    await wait(250)
    try{rmSync(dir,{recursive:true,force:true,maxRetries:3})}catch{}
  }
}
