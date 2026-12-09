import { it, expect } from 'vitest';
import { permissionRequestId } from '../server/agent-tools';

// Provider tool-call ids can repeat across rounds of one turn. A permission request id built from
// the call id alone would return an earlier answer for a different call.
it('the same delivery and call id give a different permission request id each time', () => {
  const a = permissionRequestId('delivery-1', 'call_0');
  const b = permissionRequestId('delivery-1', 'call_0');
  expect(a).not.toBe(b);
  expect(a.startsWith('delivery-1-permission-call_0-')).toBe(true);
});
