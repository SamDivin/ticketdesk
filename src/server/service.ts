import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import type {Server as HttpServer} from 'node:http';import type {Socket,Server as SocketServer} from 'socket.io';import {z} from 'zod';
import {openDatabase,type Database} from './database.js';import {runtime,uid,audit,fail,type Route,type Principal} from './runtime.js';import {transitionAllowed} from './native.js';import {attachHub,WatchSchema} from './realtime.js';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const Status=z.enum(['OPEN','WAITING_CUSTOMER','RESOLVED']);type Ticket={id:string;status:z.infer<typeof Status>;revision:number;remaining_ms:string;due_at:string|null};
export async function createService(injected?:Database,clock:()=>number=Date.now){
 const db=injected??await openDatabase();await db.exec(fs.readFileSync(path.join(ROOT,'db/schema.sql'),'utf8'));
 const samples=[['TD-1048','Unable to update billing details','Amara Uwase','Account','HIGH',18],['TD-1047','Delivery address needs a correction','Eric Mugisha','Orders','NORMAL',42],['TD-1046','Team invite never arrived','Inès Keza','Workspace','NORMAL',75],['TD-1045','A question about the annual plan','Paul Ishimwe','Billing','LOW',120]];
 for(const [id,subject,name,category,priority,minutes] of samples)await db.query('INSERT INTO tickets(id,subject,customer_name,category,priority,remaining_ms,due_at) VALUES ($1,$2,$3,$4,$5,$6,$7) ON CONFLICT DO NOTHING',[id,subject,name,category,priority,Number(minutes)*60000,new Date(clock()+Number(minutes)*60000).toISOString()]);
 let io:SocketServer|null=null,detach:(()=>void)|null=null;
 const presence=new Map<string,{ticketId:string;user:Principal;mode:'viewing'|'composing';seen:number}>();
 function publishPresence(ticketId:string){if(!io)return;const unique=new Map<string,{id:string;name:string;mode:string}>();for(const p of presence.values())if(p.ticketId===ticketId){const old=unique.get(p.user.id);unique.set(p.user.id,{id:p.user.id,name:p.user.name,mode:old?.mode==='composing'?'composing':p.mode});}const agents=[...unique.values()];io.to(ticketId).emit('presence',{ticketId,agents,collision:agents.length>1});}
 function broadcast(id:string){io?.emit('ticket:changed',{ticketId:id});}
 const routes:Route[]=[
