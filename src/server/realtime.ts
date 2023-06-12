import type {Server as HttpServer} from 'node:http';import {Server, type Socket} from 'socket.io';import {z} from 'zod';import type {Principal} from './runtime.js';
type Handler={authenticate:(raw:string|undefined)=>Promise<Principal|null>;onConnection:(socket:Socket)=>void};
// One Engine.IO transport per host server; swapping an LRU app never closes the workbench HTTP server.
const hubs=new WeakMap<HttpServer,{io:Server;current:Handler|null}>();
export function attachHub(server:HttpServer,handler:Handler){
 let hub=hubs.get(server);
