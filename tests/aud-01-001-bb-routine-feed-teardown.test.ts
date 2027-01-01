import { it, expect } from 'vitest';
import { TeardownRegistry } from '../server/teardown-registry';
import { registerShutdownSteps, type ShutdownParts } from '../server/shutdown-steps';

// Spec file 01, section 8.9: Local Host (90) and Routine Feed & OAuth Redirect (104 to 105) are separate teardown
// entries. The calendar feed listener belongs to Routine Feed, so Local Host closes only the main server.
function parts(order: string[]): ShutdownParts {
  const mark = (name: string) => () => {
    order.push(name);
  };
  return {
    stopResourceMonitor: mark('resource'),
    browserClose: async () => {
      order.push('browser');
    },
    messagingClose: mark('messaging'),
    serverClose: mark('server'),
    calendarFeedClose: async () => {
      order.push('feed');
    },
    routinesClose: mark('routines'),
    workflowTriggersClose: mark('triggers'),
    workflowsClose: mark('workflows'),
    mailClose: mark('mail'),
    runtimeClose: mark('runtime'),
    runtimeSettle: async () => {
      order.push('runtime-settle');
    },
    depthClose: mark('depth'),
    operationsClose: mark('operations'),
    stopProcesses: mark('processes'),
    stopWalCheckpoints: async () => {
      order.push('wal-stop');
    },
    closeStore: mark('store'),
  };
}

it('closes the calendar feed in the Routine Feed step at priority 104, after Local Host', async () => {
  const order: string[] = [];
  const reg = new TeardownRegistry();
  registerShutdownSteps(reg, parts(order));
  const started = await reg.run();
  expect(started).toEqual([
    'Resource Monitor',
    'Embedded Browser',
    'Messaging Service',
    'Local Host',
    'Routine Flows',
    'Workflows',
    'Email',
    'Routine Feed',
    'Core Agent Service',
    'Process Launcher',
    'Final Database WAL Flush and Close',
  ]);
  expect(order).toEqual([
    'resource',
    'browser',
    'messaging',
    'server',
    'routines',
    'triggers',
    'workflows',
    'mail',
    'feed',
    'runtime',
    'depth',
    'operations',
    'runtime-settle',
    'processes',
    'wal-stop',
    'store',
  ]);
});

it('Local Host no longer closes the calendar feed', async () => {
  const order: string[] = [];
  const reg = new TeardownRegistry();
  registerShutdownSteps(reg, parts(order));
  await reg.run();
  expect(order.indexOf('server')).toBeLessThan(order.indexOf('feed'));
  expect(order.filter((n) => n === 'feed').length).toBe(1);
});
