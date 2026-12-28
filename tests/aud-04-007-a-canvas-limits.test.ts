import { it, expect } from 'vitest';
import { canvasGraphAllowed, canvasNodeAllowed, inkStrokeAllowed, CANVAS_LIMITS } from '../server/canvas-limits';

// AUD-04-007-A: visual workflow canvas limits. At most 200 nodes and 400 edges, 32 structured fields per node, 20000
// characters of node text, 500 ink strokes of at most 2000 points, a 160-character title, a 32000-character step input,
// a 64000-character webhook payload, a serialized graph of at most 1048576 bytes, and 50 runs per history page.
it('names the canvas limits from the spec', () => {
  expect(CANVAS_LIMITS).toEqual({
    nodes: 200,
    edges: 400,
    fieldsPerNode: 32,
    nodeTextChars: 20_000,
    inkStrokes: 500,
    pointsPerStroke: 2_000,
    titleChars: 160,
    stepInputChars: 32_000,
    webhookPayloadChars: 64_000,
    graphBytes: 1_048_576,
    runsPerPage: 50,
  });
});

it('limits a graph to 200 nodes, 400 edges and 1 MiB serialized', () => {
  const ok = { nodes: 200, edges: 400, serializedBytes: 1_048_576, title: 't' };
  expect(canvasGraphAllowed(ok)).toBe(true);
  expect(canvasGraphAllowed({ ...ok, nodes: 201 })).toBe(false);
  expect(canvasGraphAllowed({ ...ok, edges: 401 })).toBe(false);
  expect(canvasGraphAllowed({ ...ok, serializedBytes: 1_048_577 })).toBe(false);
  expect(canvasGraphAllowed({ ...ok, title: 't'.repeat(161) })).toBe(false);
});

it('limits a node to 32 fields and 20000 characters of text, and a step input to 32000 characters', () => {
  expect(canvasNodeAllowed({ fields: 32, textChars: 20_000, stepInputChars: 32_000, webhookPayloadChars: 64_000 })).toBe(true);
  expect(canvasNodeAllowed({ fields: 33, textChars: 0, stepInputChars: 0, webhookPayloadChars: 0 })).toBe(false);
  expect(canvasNodeAllowed({ fields: 0, textChars: 20_001, stepInputChars: 0, webhookPayloadChars: 0 })).toBe(false);
  expect(canvasNodeAllowed({ fields: 0, textChars: 0, stepInputChars: 32_001, webhookPayloadChars: 0 })).toBe(false);
  expect(canvasNodeAllowed({ fields: 0, textChars: 0, stepInputChars: 0, webhookPayloadChars: 64_001 })).toBe(false);
});

it('limits ink to 500 strokes of at most 2000 points', () => {
  expect(inkStrokeAllowed({ strokesSoFar: 499, points: 2_000 })).toBe(true);
  expect(inkStrokeAllowed({ strokesSoFar: 500, points: 1 })).toBe(false);
  expect(inkStrokeAllowed({ strokesSoFar: 0, points: 2_001 })).toBe(false);
});
