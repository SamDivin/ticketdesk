import {beforeAll,afterAll,describe,it,expect} from 'vitest';import request from 'supertest';import express from 'express';import {createServer,type Server} from 'node:http';import {io,type Socket} from 'socket.io-client';import {createService} from '../src/server/service.js';import {transitionAllowed} from '../src/server/native.js';
let service:Awaited<ReturnType<typeof createService>>,host:express.Express,server:Server,origin:string,emma:string,leo:string,now=Date.UTC(2023,5,1,9);
const base='/apps/ticketdesk/api';const sockets:Socket[]=[];
const read=()=>request(host).get(base+'/tickets/TD-1048').set('Authorization','Bearer '+emma);
const patch=(status:string,revision:number)=>request(host).patch(base+'/tickets/TD-1048/status').set('Authorization','Bearer '+emma).send({status,expectedRevision:revision});
function event<T=any>(socket:Socket,name:string,predicate:(value:T)=>boolean=()=>true):Promise<T>{return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{socket.off(name,listener);reject(Error('Timed out: '+name));},4000);function listener(value:T){if(predicate(value)){clearTimeout(timer);socket.off(name,listener);resolve(value);}}socket.on(name,listener);});}
async function connect(token?:string){const socket=io(origin,{path:'/apps/ticketdesk/socket.io',transports:['websocket'],auth:token?{token}:{},forceNew:true,reconnection:false});sockets.push(socket);await event(socket,'connect');return socket;}
beforeAll(async()=>{service=await createService(undefined,()=>now);host=express();host.use('/apps/ticketdesk',service.app);server=createServer(host);service.attachRealtime(server);await new Promise<void>(r=>server.listen(0,'127.0.0.1',r));origin='http://127.0.0.1:'+(server.address() as any).port;for(const id of ['emma','leo']){const r=await request(host).post(base+'/session').set('X-Requested-With','progression').send({userId:id,password:'demo-progress2023',channel:'mobile'});expect(r.status).toBe(201);if(id==='emma')emma=r.body.token;else leo=r.body.token;}},30000);
afterAll(async()=>{sockets.forEach(s=>s.disconnect());await service?.dispose();await new Promise<void>(r=>server.close(()=>r()));});
describe('Deterministic ticket ownership',()=>{
 it('matches all nine C++20 transition cells',()=>{const states=['OPEN','WAITING_CUSTOMER','RESOLVED'],matrix=[[false,true,true],[true,false,true],[true,false,false]];states.forEach((a,i)=>states.forEach((b,j)=>expect(transitionAllowed(a,b)).toBe(matrix[i][j])));});
 it('requires authentication and pauses/resumes SLA without resetting it',async()=>{
  expect((await request(host).get(base+'/tickets')).status).toBe(401);
  let r=await read();expect(r.body.ticket.status).toBe('OPEN');
  now+=600000;let p=await patch('WAITING_CUSTOMER',r.body.ticket.revision);expect(p.status).toBe(200);
  r=await read();expect(Number(r.body.ticket.remaining_ms)).toBe(480000);expect(r.body.ticket.due_at).toBeNull();
  now+=3600000;p=await patch('OPEN',r.body.ticket.revision);expect(p.status).toBe(200);r=await read();expect(new Date(r.body.ticket.due_at).getTime()-now).toBe(480000);
 });
 it('rejects simultaneous stale replies instead of silently accepting both',async()=>{
  const r=await read(),revision=r.body.ticket.revision;
  const replies=await Promise.all([emma,leo].map((token,i)=>request(host).post(base+'/tickets/TD-1048/messages').set('Authorization','Bearer '+token).send({kind:'REPLY',body:'Coordinated response '+i,expectedRevision:revision})));
  expect(replies.map(x=>x.status).sort()).toEqual([201,409]);expect((await read()).body.messages).toHaveLength(1);
  const next=await read();const note=await request(host).post(base+'/tickets/TD-1048/messages').set('Authorization','Bearer '+emma).send({kind:'INTERNAL_NOTE',body:'Private agent handover.',expectedRevision:next.body.ticket.revision});expect(note.status).toBe(201);
  await expect(service.db.query("UPDATE ticket_messages SET body='rewrite'")).rejects.toThrow(/MESSAGE_IMMUTABLE/);
 });
 it('enforces resolution transitions at native and SQL layers',async()=>{
  let r=await read();expect((await patch('RESOLVED',r.body.ticket.revision)).status).toBe(200);r=await read();
  expect((await patch('WAITING_CUSTOMER',r.body.ticket.revision)).body.error).toBe('INVALID_TRANSITION');
  expect((await request(host).post(base+'/tickets/TD-1048/messages').set('Authorization','Bearer '+emma).send({kind:'REPLY',body:'Should not send',expectedRevision:r.body.ticket.revision})).body.error).toBe('REOPEN_BEFORE_REPLY');
  await expect(service.db.query("UPDATE tickets SET status='WAITING_CUSTOMER' WHERE id='TD-1048'")).rejects.toThrow(/INVALID_TICKET_TRANSITION/);
  expect((await patch('OPEN',r.body.ticket.revision)).status).toBe(200);
  await expect(service.db.query('DELETE FROM activity')).rejects.toThrow(/AUDIT_IMMUTABLE/);
 });
});
describe('Authenticated real-time collision awareness',()=>{
 it('rejects an unauthenticated Socket.IO handshake',async()=>{const socket=io(origin,{path:'/apps/ticketdesk/socket.io',transports:['websocket'],forceNew:true,reconnection:false});sockets.push(socket);const error=await event<Error>(socket,'connect_error');expect(error.message).toBe('AUTHENTICATION_REQUIRED');socket.disconnect();});
 it('warns both viewers, publishes composing state, emits committed updates and cleans up disconnects',async()=>{
  const a=await connect(emma),b=await connect(leo);
  const ack=(socket:Socket,data:unknown)=>new Promise<any>(r=>socket.emit('watch',data,r));
  expect((await ack(a,{ticketId:'TD-1048',mode:'viewing'})).ok).toBe(true);
  const collision=event<any>(a,'presence',p=>p.collision);
  await ack(b,{ticketId:'TD-1048',mode:'viewing'});expect((await collision).agents).toHaveLength(2);
  const composing=event<any>(a,'presence',p=>p.agents.some((x:any)=>x.id==='leo'&&x.mode==='composing'));
  await ack(b,{ticketId:'TD-1048',mode:'composing'});expect((await composing).collision).toBe(true);
  const update=event<any>(a,'ticket:changed');const current=await read();await patch('WAITING_CUSTOMER',current.body.ticket.revision);expect((await update).ticketId).toBe('TD-1048');
  const cleanup=event<any>(a,'presence',p=>!p.collision&&p.agents.length===1);b.disconnect();expect((await cleanup).agents[0].id).toBe('emma');a.disconnect();
 });
});
