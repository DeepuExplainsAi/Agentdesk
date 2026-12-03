import { z } from 'zod';
const id=z.string().min(1).max(120).regex(/^[a-zA-Z0-9-]+$/);
const name=z.string().trim().min(1).max(80);
const text=z.string().trim().min(1).max(100000);
const agentFields={name,title:z.string().max(200).default(''),instructions:z.string().max(32000).default(''),provider:z.string().max(120).default('demo'),model:z.string().max(120).default('demo-v1'),hue:z.number().min(0).max(360).default(245),shape:z.number().int().min(0).max(5).default(0),pinned:z.boolean().default(false),hidden:z.boolean().default(false),unread:z.boolean().default(false),muted:z.boolean().default(false),busyMode:z.enum(['queue','steer']).default('queue'),folder:z.string().max(80).default('')};
export const commandSchemas={
 'workspace.snapshot':z.object({}),
 'agent.create':z.object(agentFields),
 'agent.update':z.object({id,...Object.fromEntries(Object.entries(agentFields).map(([k,v])=>[k,v.optional()]))}),
 'agent.delete':z.object({id}),
 'agent.duplicate':z.object({id}),
} as const;
export type CommandName=keyof typeof commandSchemas;
export type CommandInput<K extends CommandName>=z.input<(typeof commandSchemas)[K]>;
export {id,name,text};
