import type { WorkflowEdge, WorkflowRun } from './types';

/** Callers supply newest-first successful runs from their eligible scope. */
export function workflowInputs(edges: WorkflowEdge[], runs: WorkflowRun[]) {
  const steps = runs.flatMap((run) => run.steps);
  const inputs = edges.map((edge) => ({
    edge,
    step: steps.find((step) => step.nodeId === edge.from),
  }));
  return {
    missing: inputs.some(({ step }) => !step),
    eligible: inputs.flatMap(({ edge, step }) =>
      step?.status === 'done' && (!edge.branch || step.branch === edge.branch) ? [step.output] : [],
    ),
  };
}
