// Run via the installed API container on stdin. The fixture selection uses only public places.
import { connect } from './server/build/server/db.js'
import { searchPlaces, reversePlaces } from './server/build/server/catalog.js'
import assert from 'node:assert/strict'
import { performance } from 'node:perf_hooks'
const uri = new URL(process.env.DATABASE_URL)
uri.searchParams.set('options','-c default_transaction_read_only=on -c statement_timeout=60000 -c max_parallel_workers_per_gather=0')
const db = connect(uri.toString())
const mode = process.argv[2]
const emit = row => console.log(JSON.stringify(row))
const text=(q,compact=true)=>searchPlaces(db,q,compact)
const gps=(points,compact=true)=>reversePlaces(db,{points},compact)
const fixture = [
 ['Warszawa','Warsz','Warszwaa'],['Berlin','Berli','Beriln'],['Sydney','Sydne','Sydnye'],
 ['Nairobi','Nairo','Nairboi'],['Tokyo','Toky','Tokoy'],['Bangkok','Bangk','Bangokk'],
 ['Toronto','Toron','Torotno'],['Santiago','Santiag','Santigao'],['Cairo','Cair','Cairoo'],
 ['Melbourne','Melbou','Melbuorne'],['Lagos','Lago','Lagosz'],['Buenos Aires','Buenos Air','Buenos Airees'],
 ['London','Londo','Lodnon'],['Singapore','Singap','Singpaore'],['Casablanca','Casabl','Casablacna'],
 ['Auckland','Auckl','Auckalnd'],['Yellowstone','Yellowst','Yellowsotne'],['Kilimanjaro','Kiliman','Kilimanajro'],
 ['Montreal','Montr','Montrealx'],['Jakarta','Jakar','Jakrata'],
]
const makeQuery=(q,i)=>({q,lang:i%2?'pl':'en'})
try {
 assert.equal(process.env.CATALOG_C3,'1')
 // Use a fresh Node process for this mode, before any warm-up.
 if(mode==='first'){
   for(const [i,[,,typo]] of fixture.entries()){
     const query=makeQuery(typo,i)
     const start=performance.now()
     const first=await text(query)
     const split=performance.now()
     const repeated=await text(query)
     const end=performance.now()
     assert.deepEqual(repeated,first)
     emit({typo,first:split-start,repeated:end-split})
   }
 } else {
 const {rows}=await db.$client.query(`with best as (
 select country_code,max(population) as pop from places group by country_code
 ) select distinct on (p.country_code) p.id,p.country_code as code,p.name,p.latitude,p.longitude
 from places p join best b on b.country_code=p.country_code and b.pop=p.population
 order by p.country_code,length(p.name) desc,p.id`)
 const coords=rows.map(({latitude,longitude},i)=>({id:String(i),latitude,longitude}))
 if(mode==='snapshot'){
   const {createHash}=await import('node:crypto')
   const digest=createHash('sha256')
   const record=x=>digest.update(JSON.stringify(x)+'\n')
   let top1=0,located=0
   for(const [i,r] of rows.entries()){
     const got=await text({q:r.name,country:r.code,lang:i%2?'en':'pl'})
     record(got)
     if(got[0]?.placeId===r.id)top1++
   }
   for(const [i,group] of fixture.entries()){
     for(const q of group) record(await text(makeQuery(q,i)))
   }
   for(const q of ['Łazienki','東京','القاهرة','北京市','Москва','Nowy Jork','São Paulo','Αθήνα','南極','Monachium']){
     record(await text({q,lang:'pl'}))
   }
   const pts=coords.concat([[0,180],[0,-180],[90,0],[-90,0],[0,0]].map(([latitude,longitude],i)=>({id:'edge'+i,latitude,longitude})))
   for(let i=0;i<pts.length;i+=100){
     const result=await gps(pts.slice(i,i+100))
     record(result)
     for(const [j,h] of result.entries())if(i+j<rows.length&&h.matches.some(m=>m.placeId===rows[i+j].id))located++
   }
   emit({scope:rows.length,top1,queries:rows.length+3*fixture.length+10,gps:pts.length,located,sha256:digest.digest('hex')})
 } else if(mode==='quality'){
   emit({scope:rows.length})
   let hits=0,exact=0,checks=0,missing=[],diff=[]
   for(const r of rows){
     if(r.name.trim().length<2)continue
     const query={q:r.name,country:r.code,lang:checks%2?'en':'pl'}
     const got=await text(query)
     const prev=await text(query,false)
     checks++
     if(got.some(x=>x.placeId===r.id))hits++
     else missing.push([r.code,r.id,r.name])
     if(got[0]?.placeId===r.id)exact++
     if(JSON.stringify(got)!==JSON.stringify(prev))diff.push(r.code)
   }
   emit({checks,hits,top1:exact,missing,diff})
   for(const [kind,words] of [['prefix',fixture.map(f=>f[1])],['typo',fixture.map(f=>f[2])],
     ['aliases',['Łazienki','Lazienki','Cracow','Nowy Jork','東京','東京都','القاهرة','北京市','Москва','München','Monachium','Zürich','São Paulo','Sao Paulo','Αθήνα','Cape Town','Table Mountain','Svalbard','Kilimanjaro','南極']]]){
     const errors=[],empty=[],matched=[]
     for(const [i,q] of words.entries()){
       const query=makeQuery(q,i)
       const got=await text(query)
       if(!got.length)empty.push(q)
       if(kind!=='aliases'){
         const full=await text(makeQuery(fixture[i][0],i))
         if(full.length&&got.some(x=>x.placeId===full[0].placeId))matched.push(q)
       }
       if(JSON.stringify(got)!==JSON.stringify(await text(query,false)))errors.push(q)
     }
     emit({kind,count:words.length,empty,errors,matched:matched.length,missed:kind==='aliases'?[]:words.filter(q=>!matched.includes(q))})
   }
   let located=0,changed=0
   const pts=coords.concat([[0,180],[0,-180],[90,0],[-90,0],[0,0]].map(([latitude,longitude],i)=>({id:'edge'+i,latitude,longitude})))
   for(let i=0;i<pts.length;i+=100){
     const batch=pts.slice(i,i+100),hits=await gps(batch),prev=await gps(batch,false)
     for(const [j,h] of hits.entries()){
        if(JSON.stringify(h)!==JSON.stringify(prev[j]))changed++
        if(i+j<rows.length && h.matches.some(m=>m.placeId===rows[i+j].id))located++
     }
   }
   emit({gps:pts.length,located,changed})
 } else {
   assert.equal(mode,'bench')
   const points=Array.from({length:100},(_,i)=>({...coords[(i*73)%coords.length],id:String(i)}))
   for(let round=1;round<=3;round++){
     for(const [kind,run] of [['prefix',i=>text(makeQuery(fixture[i%20][1],i))],['typo',i=>text(makeQuery(fixture[i%20][2],i))],['gps',()=>gps(points)]]){
       const samples=[]
       let empty=0
       async function clients(n,collect){
         await Promise.all(Array.from({length:5},async(_,c)=>{
           for(let j=0;j<n;j++){
             const start=performance.now()
             const result=await run((5*j+c)%20)
             if(collect){
               samples.push(performance.now()-start)
               if(!result.length)empty++
             }
           }
         }))
       }
       await clients(4,false)
       await clients(20,true)
       samples.sort((a,b)=>a-b)
       emit({round,kind,clients:5,n:samples.length,empty,p50:samples[49],p95:samples[94],max:samples[99]})
     }
   }
 }
 }
} finally {await db.$client.end()}
