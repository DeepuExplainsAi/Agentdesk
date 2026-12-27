// AUD-04-099-A: pre-flight checks that block remote desktop session startup with an actionable reason. Pure function.

export interface PreflightInput {
  hostOnline: boolean;
  binaryPresentAndValid: boolean;
  linuxNeedsCompatibleDisplay: boolean;
  linuxDisplayCompatible: boolean;
  screenRecordingGranted: boolean;
  accessibilityGranted: boolean;
  hostProtocolVersion: number;
  clientProtocolVersion: number;
  activeSessions: number;
  // 0.96.7 delta: host macOS major version, when the host runs macOS (selects the renamed label).
  macosMajor?: number;
  maxSessions: number;
}

export type PreflightBlock =
  | { code: 'host_offline'; guidance: string }
  | { code: 'binary_missing'; guidance: string }
  | { code: 'display_incompatible'; guidance: string }
  | { code: 'screen_recording_denied'; guidance: string }
  | { code: 'accessibility_denied'; guidance: string }
  | { code: 'protocol_mismatch'; update: 'host' | 'client'; guidance: string }
  | { code: 'session_slots_full'; guidance: string };

export function preflight(input: PreflightInput): PreflightBlock[] {
  const blocks: PreflightBlock[] = [];
  if (!input.hostOnline) {
    blocks.push({ code: 'host_offline', guidance: 'The host computer is offline. Turn it on and try again.' });
  }
  if (!input.binaryPresentAndValid) {
    blocks.push({
      code: 'binary_missing',
      guidance: 'The remote desktop component on the host is missing or damaged. Reinstall it on the host.',
    });
  }
  if (input.linuxNeedsCompatibleDisplay && !input.linuxDisplayCompatible) {
    blocks.push({
      code: 'display_incompatible',
      guidance: 'Unattended capture needs a compatible windowing display session on this Linux desktop.',
    });
  }
  if (!input.screenRecordingGranted) {
    blocks.push({
      code: 'screen_recording_denied',
      guidance: 'Grant screen recording permission to the host app in the operating system settings.',
    });
  }
  if (!input.accessibilityGranted) {
    blocks.push({
      code: 'accessibility_denied',
      guidance:
        input.macosMajor !== undefined && input.macosMajor >= 27
          ? 'Grant accessibility permission to the host app under System and App Protection Override in System Settings.'
          : 'Grant accessibility permission to the host app in the operating system settings.',
    });
  }
  if (input.hostProtocolVersion !== input.clientProtocolVersion) {
    const update = input.hostProtocolVersion < input.clientProtocolVersion ? 'host' : 'client';
    blocks.push({
      code: 'protocol_mismatch',
      update,
      guidance: `The ${update} must be updated so both sides use the same protocol version.`,
    });
  }
  if (input.activeSessions >= input.maxSessions) {
    blocks.push({ code: 'session_slots_full', guidance: 'All remote session slots on this host are in use.' });
  }
  return blocks;
}
