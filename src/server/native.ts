import {execFileSync} from 'node:child_process';import fs from 'node:fs';import path from 'node:path';import {fileURLToPath} from 'node:url';
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../..'),binary=path.join(root,'native_bin/ticket_fsm');
export function transitionAllowed(from:string,to:string){if(!fs.existsSync(binary))execFileSync('make',['-C',path.join(root,'native'),'all']);fs.chmodSync(binary,0o755);return execFileSync(binary,[from,to],{encoding:'utf8',timeout:2000}).trim()==='ALLOW';}
