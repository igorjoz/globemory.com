import { connect } from './server/build/server/db.js'
import { searchPlaces } from './server/build/server/catalog.js'
import {performance} from 'node:perf_hooks'
const uri=new URL(process.env.DATABASE_URL)
uri.searchParams.set('options','-c default_transaction_read_only=on -c statement_timeout=30000 -c max_parallel_workers_per_gather=0')
const db=connect(uri.toString())
try {
 const entries=JSON.parse(process.argv[2])
 for(const [index,[name,prefix,typo]] of entries.entries()){
   const lang=index%2?'pl':'en'
   const [target]=await searchPlaces(db,{q:name,lang},true)
   for(const q of [prefix,typo]){
     const t=performance.now()
     const list=await searchPlaces(db,{q,lang},true)
     const ms=performance.now()-t
     const {rows:[stats]}=await db.$client.query(`select count(*) tokens,coalesce(sum(cardinality(ids)),0) links,
      min(token) first, max(token) last from catalog_c3.place_tokens where token like $1`,[q.toLowerCase().split(' ')[0]+'%'])
     console.log(JSON.stringify({name,q,ms,top:list[0]?.name,wanted:target?.name,rank:list.findIndex(r=>r.placeId===target?.placeId)+1,...stats}))
   }
 }
} finally {await db.$client.end()}
