import type {Server as HttpServer} from 'node:http';import {Server, type Socket} from 'socket.io';import {z} from 'zod';import type {Principal} from './runtime.js';
type Handler={authenticate:(raw:string|undefined)=>Promise<Principal|null>;onConnection:(socket:Socket)=>void};
// One Engine.IO transport per host server; swapping an LRU app never closes the workbench HTTP server.
const hubs=new WeakMap<HttpServer,{io:Server;current:Handler|null}>();
export function attachHub(server:HttpServer,handler:Handler){
 let hub=hubs.get(server);
 if(!hub){const io=new Server(server,{path:'/apps/ticketdesk/socket.io',serveClient:false,maxHttpBufferSize:16384,cors:{origin:true,credentials:true},allowRequest:(req,done)=>{let allowed=true;try{if(req.headers.origin)allowed=new URL(req.headers.origin).host===req.headers.host;}catch{allowed=false;}done(null,allowed);}});hub={io,current:null};hubs.set(server,hub);const ref=hub;
  io.use(async(socket,next)=>{try{const raw=socket.handshake.auth?.token??socket.handshake.headers.cookie?.split(';').map(x=>x.trim()).find(x=>x.startsWith('ticketdesk_session='))?.split('=')[1];const user=await ref.current?.authenticate(typeof raw==='string'?raw:undefined);if(!user){next(Error('AUTHENTICATION_REQUIRED'));return;}socket.data.user=user;socket.data.rawToken=raw;socket.data.connectedAt=Date.now();next();}catch{next(Error('AUTHENTICATION_REQUIRED'));}});
  io.on('connection',socket=>ref.current?.onConnection(socket));
 }
 hub.current=handler;return {io:hub.io,detach:()=>{hub!.current=null;hub!.io.disconnectSockets(true);}};
}
export const WatchSchema=z.object({ticketId:z.string().min(1).max(100),mode:z.enum(['viewing','composing'])}).strict();
