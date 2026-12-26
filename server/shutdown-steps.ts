// Spec file 01, section 8.9: the shutdown sequence registered in the priority-ordered teardown registry.
// Each step is named after its section 8.9 entry. Depth and Operations are not named there; they run with Core Agent Service (110).
import type { TeardownRegistry } from './teardown-registry';

export type ShutdownParts = {
  stopResourceMonitor: () => void;
  browserClose: () => Promise<void>;
  messagingClose: () => void;
  serverClose: () => void;
  calendarFeedClose: () => Promise<void>;
  routinesClose: () => void;
  workflowTriggersClose: () => void;
  workflowsClose: () => void;
  mailClose: () => void;
  runtimeClose: () => void;
  runtimeSettle: () => Promise<void>;
  depthClose: () => void;
  operationsClose: () => void;
  stopProcesses: () => void;
  stopWalCheckpoints: () => Promise<void>;
  closeStore: () => void;
};

export function registerShutdownSteps(reg: TeardownRegistry, parts: ShutdownParts): void {
  reg.register(9, 'Resource Monitor', async () => parts.stopResourceMonitor());
  reg.register(30, 'Embedded Browser', parts.browserClose);
  reg.register(85, 'Messaging Service', async () => parts.messagingClose());
  reg.register(90, 'Local Host', async () => parts.serverClose());
  reg.register(103, 'Routine Flows', async () => parts.routinesClose());
  reg.register(103.5, 'Workflows', async () => {
    parts.workflowTriggersClose();
    parts.workflowsClose();
  });
  reg.register(103.8, 'Email', async () => parts.mailClose());
  reg.register(104, 'Routine Feed', parts.calendarFeedClose);
  reg.register(110, 'Core Agent Service', async () => {
    parts.runtimeClose();
    parts.depthClose();
    parts.operationsClose();
    await parts.runtimeSettle();
  });
  reg.register(110.25, 'Process Launcher', async () => parts.stopProcesses());
  reg.register(130, 'Final Database WAL Flush and Close', async () => {
    await parts.stopWalCheckpoints();
    parts.closeStore();
  });
}
