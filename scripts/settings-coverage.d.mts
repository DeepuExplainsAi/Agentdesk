export type Coverage = { section: string; scale: number; opened: boolean; controls: number; screenshot: string };
export function coverageFailures(coverage: Coverage[]): string[];
export function missingCoverage(coverage: Coverage[], sections: string[], scales: number[]): string[];
export function sectionName(scope: string, section: string): string;
export function scopeSwitchOpened(section: string, scopeButtonText: string): boolean;
export const SCOPE_LABELS: string[];
export function openedFromNav(section: string, activeNavText: string): boolean;
