import { it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { TeardownRegistry } from '../server/teardown-registry';
import { registerShutdownSteps, type ShutdownParts } from '../server/shutdown-steps';

function parts(order: string[], overrides: Partial<ShutdownParts> = {}): ShutdownParts {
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
    ...overrides,
  };
}

// Spec file 01, section 8.9: teardown runs in ascending priority, and the database is the last step.
it('runs the shutdown steps in spec priority order with the database last', async () => {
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
  expect(order[order.length - 1]).toBe('store');
  expect(order.indexOf('wal-stop')).toBeLessThan(order.indexOf('store'));
});

it('still closes the database when a step hangs past its cap', async () => {
  const order: string[] = [];
  const reg = new TeardownRegistry({ stepTimeoutMs: 20, abandonedWaitMs: 50 });
  registerShutdownSteps(reg, parts(order, { browserClose: () => new Promise(() => {}) }));
  await reg.run();
  expect(reg.abandonedCount).toBe(1);
  expect(order[order.length - 1]).toBe('store');
});

it('index.ts runs the registered teardown instead of closing each part inline', () => {
  const src = readFileSync('server/index.ts', 'utf8');
  expect(src).toContain("from './shutdown-steps'");
  expect(src).toContain('registerShutdownSteps(');
  expect(src).toMatch(/await teardown\.run\(\)/);
  expect(src).not.toMatch(/\n  workflowTriggers\.close\(\);/);
});
