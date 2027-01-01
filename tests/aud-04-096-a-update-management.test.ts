// AUD-04-096-A: external management and unsupported builds. Self-update becomes manual upgrade instructions for
// containers and Linux system packages, and a passive read-only badge for development builds and Host Manager supervision.
import { describe, it, expect } from 'vitest';
import { updateManagement } from '../desktop/update-management';

describe('update management classification', () => {
  it('keeps self-update for a plain packaged install', () => {
    expect(updateManagement({ container: false, linuxSystemPackage: false, devBuild: false, hostManaged: false })).toBe(
      'self-update',
    );
  });

  it('gives manual upgrade instructions inside a container', () => {
    expect(updateManagement({ container: true, linuxSystemPackage: false, devBuild: false, hostManaged: false })).toBe(
      'manual-instructions',
    );
  });

  it('gives manual upgrade instructions for a Linux system package install', () => {
    expect(updateManagement({ container: false, linuxSystemPackage: true, devBuild: false, hostManaged: false })).toBe(
      'manual-instructions',
    );
  });

  it('shows a read-only badge for a development build', () => {
    expect(updateManagement({ container: false, linuxSystemPackage: false, devBuild: true, hostManaged: false })).toBe(
      'read-only',
    );
  });

  it('shows a read-only badge under Host Manager supervision, whatever else is true', () => {
    expect(updateManagement({ container: true, linuxSystemPackage: true, devBuild: true, hostManaged: true })).toBe(
      'read-only',
    );
  });
});
