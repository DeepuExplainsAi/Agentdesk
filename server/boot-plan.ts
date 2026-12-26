// Spec file 01, row 001 (AUD-01-001-AZ): coordinator startup order. The plan is validated with the dependency
// service graph (AUD-01-001-B) before anything starts; a plan that is unknown or cyclic is refused.
import { startOrder, type ServiceNode } from './service-graph';

export const BOOT_PLAN: ServiceNode[] = [
  { name: 'database', dependsOn: [] },
  { name: 'settings', dependsOn: ['database'] },
  { name: 'ipc', dependsOn: ['settings'] },
  { name: 'window', dependsOn: ['settings', 'ipc'] },
  { name: 'session-turn', dependsOn: ['database', 'settings', 'ipc', 'window'] },
];

export function bootOrder(): string[] {
  return startOrder(BOOT_PLAN);
}
