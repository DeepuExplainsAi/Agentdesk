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

// Coverage key: the scope is part of the name, because the same tab name can appear in each scope.
export function sectionName(scope, section) {
  return `${scope} › ${section}`;
}

// A scope button opens when it flips the scope; any other section opens when its heading matches.
export const SCOPE_LABELS = ['Your settings', 'Local server settings'];
export function scopeSwitchOpened(section, scopeButtonText) {
  return SCOPE_LABELS.includes(section) && !scopeButtonText.includes(section);
}

// A section counts as opened only when its settings-nav button is the active one. The app rail
// has a button with the same name, and a heading behind the settings overlay can match too.
export function openedFromNav(section, activeNavText) {
  return activeNavText.trim() === section;
}
