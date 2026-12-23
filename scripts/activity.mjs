import assert from 'node:assert/strict'
export const user='AyushPandey218', zone='Asia/Kolkata'
export const today=()=>new Date(Date.now()+19800000).toISOString().slice(0,10)
export const shift=(d,n)=>new Date(Date.parse(d)+86400000*n).toISOString().slice(0,10)
const first=d=>d.slice(0,4)+'-01-01'
const checkCount=x=>assert(Number.isSafeInteger(x)&&x>=0,'Missing or invalid count')
export function validate(s){
  checkCount(s.views)
  assert(s.user===user && s.zone===zone && /^\d{4}-\d\d-\d\d$/.test(s.date) && shift(s.date,0)===s.date,'Invalid snapshot identity or date')
  const jan=first(s.date), start=[jan,shift(s.date,-69)].sort()[0]
  assert(s.days.length===1+(Date.parse(s.date)-Date.parse(start))/86400000,'Wrong calendar length')
  let sum=0
  s.days.forEach(({date,contributionCount:n},i)=>{
    assert(date===shift(start,i),'Missing or duplicate day at '+shift(start,i))
    checkCount(n)
    if(date>=jan)sum+=n
  })
  checkCount(s.total)
  assert(sum===s.total,'Daily contributions do not add up to the annual total')
  checkCount(s.commits)
  checkCount(s.firstYear)
  const year=Number(s.date.slice(0,4))
  assert(s.firstYear>=2008&&s.history.length===year-s.firstYear,'Incomplete commit history')
  for(const [i,h] of s.history.entries()){
    assert(h.year===s.firstYear+i,'Missing contribution year')
    checkCount(h.commits)
    checkCount(h.total)
    assert(h.counts.length===(Date.UTC(h.year+1,0,1)-Date.UTC(h.year,0,1))/86400000,'Wrong historical day count')
    h.counts.forEach(checkCount)
    assert(h.counts.reduce((a,b)=>a+b,0)===h.total,'Historical total mismatch')
  }
  checkCount(s.repoCount)
  assert(s.repos.length===s.repoCount,'Incomplete repository list')
  const ids=new Set()
  for(const r of s.repos){
    assert(r.id&&!ids.has(r.id),'Duplicate repository')
    ids.add(r.id)
    assert(r.name&&s.repos.filter(t=>t.name.toLowerCase()===r.name.toLowerCase()).length===1,'Missing or duplicate repository name')
    checkCount(r.stars)
    assert(r.releases.length===r.releaseCount,'Incomplete release data')
    const unique=new Set()
    for(const release of r.releases){
      assert(release.id&&!unique.has(release.id),'Missing or duplicate release')
      unique.add(release.id)
      assert(release.assets.length===release.assetCount,'Incomplete release assets')
      for(const asset of release.assets){
        assert(asset.id&&!unique.has(asset.id),'Missing or duplicate release asset')
        unique.add(asset.id)
        assert(typeof asset.name==='string'&&asset.name.trim(),'Missing release asset filename. Run node scripts/profile.mjs to refresh.')
        checkCount(asset.downloadCount)
      }
    }
  }
  return s
}
export async function github(path,body){
  const token=process.env.PROFILE_TOKEN||process.env.GITHUB_TOKEN||process.env.GH_TOKEN
  assert(token,'Set PROFILE_TOKEN in the environment to fetch GitHub data.')
  let res
  try{res=await fetch('https://api.github.com/'+path,{method:'POST',redirect:'error',signal:AbortSignal.timeout(45000),headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify(body)})}
  catch{throw Error('Cannot reach GitHub '+path)}
  assert(res.ok,'GitHub '+path+' HTTP '+res.status)
  if(path==='markdown')return res.text()
  const j=await res.json().catch(()=>null)
  assert(j?.data&&!j.errors,'Incomplete GitHub GraphQL response. Check token access and API limits.')
  return j.data
}
const graph=(query,variables)=>github('graphql',{query,variables:{login:user,...variables}})
async function period(start,end){
  // Request GitHub day labels using the current date in Asia/Kolkata. Never accept a shifted or truncated calendar.
  const {user:u}=await graph(`query($login:String!,$from:DateTime!,$to:DateTime!){
    user(login:$login){createdAt contributionsCollection(from:$from,to:$to){
      totalCommitContributions
      contributionCalendar{totalContributions weeks{contributionDays{date contributionCount}}}
    }}}`,{from:start+'T00:00:00+05:30',to:end+'T23:59:59+05:30'})
  const c=u.contributionsCollection, cal=c.contributionCalendar
  const days=cal.weeks.flatMap(w=>w.contributionDays)
  assert(days[0]?.date===start&&days.at(-1)?.date===end,'GitHub calendar boundaries differ from requested dates')
  assert(days.reduce((a,b)=>a+b.contributionCount,0)===cal.totalContributions,'GitHub calendar total mismatch')
  assert(days.length===(Date.parse(end)-Date.parse(start))/86400000+1&&days.every((d,i)=>d.date===shift(start,i)),'Noncontiguous contribution calendar')
  return {days,total:cal.totalContributions,commits:c.totalCommitContributions,firstYear:Number(u.createdAt.slice(0,4))}
}
export async function collect(date=today()){
  const jan=first(date), start=shift(date,-69)
  const s={user,zone,date,...await period(jan,date),repos:[]}
  s.history=[]
  for(let year=s.firstYear;year<Number(date.slice(0,4));year++){
    const h=await period(year+'-01-01',year+'-12-31')
    s.history.push({year,commits:h.commits,total:h.total,counts:h.days.map(d=>d.contributionCount)})
    if(start<jan&&year===Number(date.slice(0,4))-1)s.days=[...h.days.filter(d=>d.date>=start),...s.days]
  }
  if(start<jan&&!s.history.length)s.days=[...(await period(start,shift(jan,-1))).days,...s.days]
  let cursor=null
  do{
    const {user:u}=await graph(`query($login:String!,$cursor:String){
      user(login:$login){repositories(first:30,after:$cursor,privacy:PUBLIC,isFork:false,ownerAffiliations:[OWNER],orderBy:{field:NAME,direction:ASC}){
        totalCount pageInfo{hasNextPage endCursor}
        nodes{id name stargazerCount releases(first:10){totalCount pageInfo{hasNextPage endCursor} nodes{id releaseAssets(first:20){totalCount pageInfo{hasNextPage endCursor} nodes{id name downloadCount}}}}}
      }}}`,{cursor})
    const page=u.repositories
    s.repoCount??=page.totalCount
    assert(page.totalCount===s.repoCount,'Repository count changed during fetch')
    for(const {id,name,stargazerCount:stars,releases:initial} of page.nodes){
      const releases=[]
      for(const rel of await allPages(initial,id,false)){
        const assets=await allPages(rel.releaseAssets,rel.id,true)
        releases.push({id:rel.id,assetCount:rel.releaseAssets.totalCount,assets:assets.sort(byId)})
      }
      s.repos.push({id,name,stars,releaseCount:initial.totalCount,releases:releases.sort(byId)})
    }
    if(!page.pageInfo.hasNextPage)break
    assert(page.pageInfo.endCursor&&cursor!==page.pageInfo.endCursor,'Missing repository cursor')
    cursor=page.pageInfo.endCursor
  }while(true)
  // Keep third-party requests separate from authenticated GitHub calls.
  const badge=await fetch('https://komarev.com/ghpvc/?username='+user+'&label=Views&style=flat-square',{signal:AbortSignal.timeout(18000),redirect:'error'})
  assert(badge.ok,'Profile view counter unavailable')
  const svg=await badge.text()
  const values=[...svg.matchAll(/<text\b[^>]*>\s*([0-9][0-9,]*)\s*<\/text>/gi)].map(m=>m[1].replaceAll(',',''))
  assert(/<svg\b/i.test(svg)&&new Set(values).size===1,'Cannot verify profile view count')
  s.views=Number(values[0])
  return validate(s)
}

const byId=(a,b)=>a.id<b.id?-1:a.id>b.id?1:0
async function allPages(page,id,assets){
  const nodes=[...page.nodes],count=page.totalCount,seen=new Set()
  while(page.pageInfo.hasNextPage){
    const cursor=page.pageInfo.endCursor
    assert(cursor&&!seen.has(cursor),'Invalid release pagination')
    seen.add(cursor)
    const field=assets?'Release{items:releaseAssets(first:100,after:$cursor){totalCount pageInfo{hasNextPage endCursor} nodes{id name downloadCount}}}':
      'Repository{items:releases(first:30,after:$cursor){totalCount pageInfo{hasNextPage endCursor} nodes{id releaseAssets(first:20){totalCount pageInfo{hasNextPage endCursor} nodes{id name downloadCount}}}}}'
    const {node}=await github('graphql',{query:'query($id:ID!,$cursor:String!){node(id:$id){... on '+field+'}}',variables:{id,cursor}})
    page=node.items
    assert(page.totalCount===count,'Release data changed during fetch')
    nodes.push(...page.nodes)
  }
  assert(nodes.length===count,'Incomplete release or asset page')
  return nodes
}
export function stats(s){
  validate(s)
  const projects=new Map()
  let stars=0,downloads=0,current=0,longest=0,run=0
  for(const r of s.repos){
    const n=r.releases.flatMap(t=>t.assets).filter(asset=>/\.(?:exe|apk)$/i.test(asset.name)).reduce((a,b)=>a+b.downloadCount,0)
    projects.set(r.name.toLowerCase(),{stars:r.stars,downloads:n})
    stars+=r.stars
    downloads+=n
  }
  const annual=s.days.filter(d=>d.date>=first(s.date))
  for(const d of annual){run=d.contributionCount?run+1:0;longest=Math.max(longest,run)}
  const counts=[...s.history.flatMap(h=>h.counts),...annual.map(d=>d.contributionCount)]
  if(counts.at(-1)===0)counts.pop()
  while(counts.length&&counts.pop()>0)current++
  return {commits:s.history.reduce((a,h)=>a+h.commits,s.commits),stars,downloads,current,longest,projects}
}
