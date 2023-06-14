import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';import type {Server as HttpServer} from 'node:http';import type {Socket,Server as SocketServer} from 'socket.io';import {z} from 'zod';
import {openDatabase,type Database} from './database.js';import {runtime,uid,audit,fail,type Route,type Principal} from './runtime.js';import {transitionAllowed} from './native.js';import {attachHub,WatchSchema} from './realtime.js';
const ROOT=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..');
const Status=z.enum(['OPEN','WAITING_CUSTOMER','RESOLVED']);type Ticket={id:string;status:z.infer<typeof Status>;revision:number;remaining_ms:string;due_at:string|null};
export async function createService(injected?:Database,clock:()=>number=Date.now){
 const db=injected??await openDatabase();await db.exec(fs.readFileSync(path.join(ROOT,'db/schema.sql'),'utf8'));
