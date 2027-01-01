// Palette of workflow node kinds shown in the editor. One entry for every kind in the graph contract.
import type { WorkflowNode } from '../../shared/types';
import type { IconName } from './Icon';

export const workflowKinds: {
  kind: WorkflowNode['kind'];
  icon: IconName;
  name: string;
  hint: string;
  color: string;
}[] = [
  {
    kind: 'trigger',
    icon: 'zap',
    name: 'Trigger',
    hint: 'Give your workflow a starting point',
    color: 'var(--color-c8af76)',
  },
  {
    kind: 'prompt',
    icon: 'file',
    name: 'Prompt',
    hint: 'Set the scene with a little context',
    color: 'var(--color-a89dc9)',
  },
  {
    kind: 'agent',
    icon: 'bot',
    name: 'Agent',
    hint: 'Let a teammate take the next step',
    color: 'var(--color-b89ed8)',
  },
  {
    kind: 'model',
    icon: 'sparkles',
    name: 'Model',
    hint: 'Generate a reply without tools',
    color: 'var(--color-89aac6)',
  },
  {
    kind: 'condition',
    icon: 'branch',
    name: 'Condition',
    hint: 'Choose a path based on the result',
    color: 'var(--color-c39380)',
  },
  {
    kind: 'approval',
    icon: 'shield',
    name: 'Approval',
    hint: 'Pause for a human perspective',
    color: 'var(--color-b3a078)',
  },
  {
    kind: 'output',
    icon: 'send',
    name: 'Output',
    hint: 'Bring it all together',
    color: 'var(--color-8cb49c)',
  },
  {
    kind: 'loop',
    name: 'Loop',
    icon: 'refresh',
    color: 'var(--accent)',
    hint: 'Repeat a bounded body graph up to 10 times.',
  },
  {
    kind: 'group',
    name: 'Group',
    icon: 'folder',
    color: 'var(--accent)',
    hint: 'Run a nested body graph.',
  },
  {
    kind: 'note',
    icon: 'edit',
    name: 'Note',
    hint: 'Leave a thought on the canvas',
    color: 'var(--color-b5a46d)',
  },
  {
    kind: 'asset',
    icon: 'file',
    name: 'Static asset',
    hint: 'Output a fixed asset reference',
    color: 'var(--color-8cb49c)',
  },
  {
    kind: 'image',
    icon: 'sparkles',
    name: 'Image',
    hint: 'Generate an image with a connected image provider',
    color: 'var(--accent)',
  },
];
