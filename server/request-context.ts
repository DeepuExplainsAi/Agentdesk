import { AsyncLocalStorage } from 'node:async_hooks';
import type { Identity } from './auth';
export const actors = new AsyncLocalStorage<Identity>();
export const currentActor = () => actors.getStore();
