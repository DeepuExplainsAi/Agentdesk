// AUD-04-007-A: visual workflow canvas limits. Pure validators.
export const CANVAS_LIMITS = {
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
} as const;

export function canvasGraphAllowed(input: {
  nodes: number;
  edges: number;
  serializedBytes: number;
  title: string;
}): boolean {
  const L = CANVAS_LIMITS;
  return (
    input.nodes <= L.nodes &&
    input.edges <= L.edges &&
    input.serializedBytes <= L.graphBytes &&
    input.title.length <= L.titleChars
  );
}

export function canvasNodeAllowed(input: {
  fields: number;
  textChars: number;
  stepInputChars: number;
  webhookPayloadChars: number;
}): boolean {
  const L = CANVAS_LIMITS;
  return (
    input.fields <= L.fieldsPerNode &&
    input.textChars <= L.nodeTextChars &&
    input.stepInputChars <= L.stepInputChars &&
    input.webhookPayloadChars <= L.webhookPayloadChars
  );
}

/** strokesSoFar counts the strokes already on the canvas; a new stroke is refused once the 500 cap is reached. */
export function inkStrokeAllowed(input: { strokesSoFar: number; points: number }): boolean {
  return input.strokesSoFar < CANVAS_LIMITS.inkStrokes && input.points <= CANVAS_LIMITS.pointsPerStroke;
}
