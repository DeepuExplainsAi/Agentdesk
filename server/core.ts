import { randomUUID } from 'node:crypto';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { EventEmitter } from 'node:events';
import { commandSchemas, type CommandName } from '../shared/contracts';
import type { Agent, Snapshot, Settings } from '../shared/types';
import { Store } from './db';
export const uid=(prefix:string)=>`${prefix}-${randomUUID()}`;
export const defaultSettings:Settings={workspaceName:'My workspace',profileName:'You',sendShortcut:'enter',showSteps:false,compactActions:true,analytics:false,readAloud:false,speechSpeed:'1',notifications:false,preview:true,movingFaces:true,accent:'#7771f6',bubbleStyle:'Solid'};
export class Core {
 readonly events=new EventEmitter();
 constructor(readonly store:Store){}
 require<T>(collection:string,id:string):T {const value=this.store.get<T>(collection,id);if(!value)throw new Error(`${collection} not found`);return value;}
 changed(){this.events.emit('change');}
 snapshot():Snapshot {const s=this.store;return {agents:s.all('agents'),messages:s.db.prepare('SELECT data FROM messages ORDER BY created_at,id').all().map(r=>JSON.parse(r.data as string)),deliveries:s.db.prepare('SELECT data FROM deliveries ORDER BY queue_order,created_at,id').all().map(r=>JSON.parse(r.data as string)),channels:s.all('channels'),threads:s.all('threads'),routines:s.all('routines'),memories:s.all('memories'),skills:s.all('skills'),providers:s.all('providers'),workflows:s.all('workflows'),runs:s.all('runs'),vault:s.all('vaultMetadata'),browserTabs:s.all('browserTabs'),settings:{...defaultSettings,...s.get<any>('settings','preferences')},demoSeeded:!!s.get('settings','demoSeeded')};}
 async execute(command:string,raw:unknown={}):Promise<any>{
  const schema=commandSchemas[command as CommandName];if(!schema)throw new Error('Unknown command');
  const input:any=schema.parse(raw);let result:unknown;
  switch(command){
   case 'workspace.snapshot':return this.snapshot();
   case 'agent.create': {const now=Date.now();const agent:Agent={...input,id:uid('agent'),status:'idle',createdAt:now,updatedAt:now};mkdirSync(join(this.store.dir,'Agents',agent.id),{recursive:true,mode:0o700});result=this.store.put('agents',agent);break;}
   case 'agent.update': {const old=this.require<Agent>('agents',input.id);result=this.store.put('agents',{...old,...input,updatedAt:Date.now()});break;}
   case 'agent.duplicate': {const old=this.require<Agent>('agents',input.id);return this.execute('agent.create',{...old,name:`${old.name.slice(0,70)} copy`,pinned:false,hidden:false});}
   case 'agent.delete': {this.require('agents',input.id);this.store.remove('agents',input.id);result={ok:true};break;}
  }
  this.changed();return result;
 }
}
