// Pass/fail rules for the settings sweep. A section passes only if it opened, measured controls,
// and produced a screenshot. Every section must be covered at every scale.
export function coverageFailures(coverage) {
  const out = [];
  for (const c of coverage) {
    const pct = Math.round(c.scale * 100);
    if (!c.opened) out.push(`${pct}% ${c.section}: did not open`);
    else if (c.controls === 0) out.push(`${pct}% ${c.section}: no controls measured`);
    else if (!c.screenshot) out.push(`${pct}% ${c.section}: no screenshot`);
  }
  return out;
}
export function missingCoverage(coverage, sections, scales) {
  const out = [];
  for (const section of sections)
    for (const scale of scales)
      if (!coverage.some((c) => c.section === section && c.scale === scale))
        out.push(`${section} at ${Math.round(scale * 100)}%`);
  return out;
}
