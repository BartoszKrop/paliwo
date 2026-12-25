import { PGlite } from "@electric-sql/pglite"; import http from "node:http"; import fs from "node:fs"; import path from "node:path";
const db = new PGlite(); await db.exec("create role anon; create role authenticated;");
const sql = fs.readFileSync("/home/claude/paliwo/docs/supabase.sql","utf8"); await db.exec(sql); await db.exec(sql);
const T={kod:"text",dane:"jsonb",znana:"bigint",ktora:"bigint"}, H={"access-control-allow-origin":"*","access-control-allow-headers":"*","content-type":"application/json"};
await db.exec("set role anon");
for (const q of ["select * from paliwo_dane","select * from paliwo_wersje","truncate paliwo_dane","select paliwo_sprawdz('x')"]) await db.query(q).then(()=>{console.log("LEAK",q);process.exit(1)},()=>{});
console.log("anon zablokowany");
http.createServer((q,s)=>{ if(q.method==="OPTIONS"){s.writeHead(200,H);return s.end()} let b="";q.on("data",d=>b+=d).on("end",async()=>{
 const f=q.url.split("/").pop(),a=JSON.parse(b),k=Object.keys(a);
 try{const r=await db.query(`select * from public.${f}(${k.map((x,i)=>`${x} => $${i+1}::${T[x]}`)})`,k.map(x=>T[x]==="jsonb"?JSON.stringify(a[x]):a[x]));
 const set=/wczytaj|lista/.test(f);s.writeHead(200,H);s.end(JSON.stringify(set?r.rows:Object.values(r.rows[0])[0]))}
 catch(e){s.writeHead(400,H);s.end(JSON.stringify({message:e.message}))}})}).listen(8124,()=>console.log("up"));
