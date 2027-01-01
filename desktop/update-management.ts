// Spec file 04 (AUD-04-096-A): external management and unsupported builds. Self-update controls become manual upgrade
// instructions (containers, Linux system packages) or passive read-only badges (development builds, Host Manager
// supervision). Pure: the caller supplies the detected signals. Detection methods are the open part on the parent.
export function updateManagement(input: {
  container: boolean;
  linuxSystemPackage: boolean;
  devBuild: boolean;
  hostManaged: boolean;
}): 'self-update' | 'manual-instructions' | 'read-only' {
  if (input.hostManaged) return 'read-only';
  if (input.container || input.linuxSystemPackage) return 'manual-instructions';
  if (input.devBuild) return 'read-only';
  return 'self-update';
}
