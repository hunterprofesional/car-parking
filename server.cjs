'use strict';
// Gün Batımı Otobanı. The server forwards messages between a room owner and up to four guests.
const http=require('node:http'),fs=require('node:fs'),path=require('node:path');
const {WebSocketServer}=require('ws');
const html=fs.readFileSync(path.join(__dirname,'Gunbatimi-Otobani-Apex.html'),'utf8').replace('<head>','<head><meta name="otoban-relay" content="1">');
const server=http.createServer((req,res)=>{
 if(!['/','/index.html','/Gunbatimi-Otobani-Apex.html'].includes(req.url.split('?')[0])){res.writeHead(404);res.end();return}
 res.writeHead(200,{'content-type':'text/html; charset=utf-8','cache-control':'no-cache','X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY'});res.end(html)
});
const wss=new WebSocketServer({server,path:'/race',maxPayload:16384,perMessageDeflate:false});
const rooms=new Map();
const send=(s,v)=>{if(s?.readyState===1&&s.bufferedAmount<512000)s.send(JSON.stringify(v))};
function reject(s,reason){send(s,{op:'error',reason});s.close()}
let serial=0;
wss.on('connection',(s,req)=>{
 if(req.headers.origin){
  try{if(new URL(req.headers.origin).host!==req.headers.host)return s.close()}catch{return s.close()}
 }
 s.alive=true;s.on('pong',()=>s.alive=true);s.on('error',()=>s.terminate());
 const timeout=setTimeout(()=>s.close(),15000);
 let room=null,owner=false,id=++serial,rate=0,last=Date.now();
 s.on('message',buf=>{
  let m;try{m=JSON.parse(buf.toString())}catch{return s.close()}
  if(!m||typeof m!=='object')return s.close();
  if(Date.now()-last>=1000){rate=0;last=Date.now()}
  if(++rate>(owner?320:120))return s.close();
  if(!room){
   if(typeof m.code!=='string'||!/^[A-Z0-9]{6}$/.test(m.code))return reject(s,'missing');
   clearTimeout(timeout);
   if(m.op==='create'){
    if(rooms.has(m.code))return reject(s,'taken');
    owner=true;room={host:s,code:m.code,guests:new Map(),locked:false};rooms.set(m.code,room);
    send(s,{op:'created'});return
   }
   if(m.op!=='join')return s.close();
   const r=rooms.get(m.code);
   if(!r)return reject(s,'missing');
   if(r.locked)return reject(s,'locked');
   if(r.guests.size>=4)return reject(s,'full');
   room=r;r.guests.set(id,s);send(r.host,{op:'peer',id});send(s,{op:'peer',id:0});return
  }
  if(owner&&m.op==='lock'){room.locked=true;return}
  if(m.op==='close'){if(owner)room.guests.get(m.id)?.close();else s.close();return}
  if(m.op==='send'&&m.data&&typeof m.data==='object'){
   const dest=owner?room.guests.get(m.id):room.host;
   send(dest,{op:'data',id:owner?0:id,data:m.data})
  }
 });
 s.on('close',()=>{
  clearTimeout(timeout);if(!room)return;
  if(owner){
   rooms.delete(room.code);for(const q of room.guests.values())q.close()
  }else{room.guests.delete(id);send(room.host,{op:'gone',id})}
 })
});
setInterval(()=>{for(const s of wss.clients){if(!s.alive)s.terminate();else{s.alive=false;s.ping()}}},25000).unref();
const port=Number(process.env.PORT)||8080;
server.listen(port,process.env.HOST||'0.0.0.0',()=>console.log('Oyun hazır. Tarayıcıda http://localhost:'+port+' adresini açın.'));
