// Spec file 02 (server.browserproxies.manage), AUD-00-174-C: add, edit and delete an address proxy.
// Sharing the local internet connection (peer egress bridge) is a separate clause and is not handled here.
import type { Store } from './db';
import type { Core } from './core';
import type { Secrets } from './secrets';
import { saveAddressProxy, deleteAddressProxy, type AddressProxyInput } from './browser-proxy-store';
import { currentActor } from './request-context';
import { PublicError } from './public-error';

export type ProxyManageInput =
  | ({ action: 'add' } & Omit<AddressProxyInput, 'proxyId'>)
  | ({ action: 'edit'; proxyId: string } & Omit<AddressProxyInput, 'proxyId'>)
  | { action: 'delete'; proxyId: string };

export function manageAddressProxy(
  store: Store,
  rowKey: Buffer,
  input: Exclude<ProxyManageInput, { action: 'delete' }>,
): { proxyId: string };
export function manageAddressProxy(store: Store, rowKey: Buffer, input: { action: 'delete'; proxyId: string }): object;
export function manageAddressProxy(store: Store, rowKey: Buffer, input: ProxyManageInput): object {
  if (input.action === 'delete') {
    deleteAddressProxy(store, input.proxyId);
    return {};
  }
  const { action: _action, ...fields } = input;
  const proxyId = saveAddressProxy(store, rowKey, {
    ...fields,
    proxyId: input.action === 'edit' ? input.proxyId : undefined,
  } as AddressProxyInput);
  return { proxyId };
}

export function registerBrowserProxyManage(core: Core, secrets: Secrets) {
  core.handlers.set('server.browserproxies.manage', (raw: Record<string, unknown>) => {
    if (currentActor() && currentActor()!.role !== 'owner') throw new PublicError('Owner role required');
    const input = raw as ProxyManageInput;
    try {
      const key = secrets.rowSealKey();
      return input.action === 'delete'
        ? manageAddressProxy(core.store, key, input)
        : manageAddressProxy(core.store, key, input);
    } catch (error) {
      throw new PublicError((error as Error).message);
    }
  });
}
