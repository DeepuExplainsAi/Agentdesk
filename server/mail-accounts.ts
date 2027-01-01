// Spec file 03 row 171 (AUD-03-088-A): mail accounts (case-insensitive unique email, IMAP and SMTP settings, autoconfig preset,
// sealed password) and mail preferences (plaintext version 1). The account store is separate from the mail-config secret
// used by server/mail.ts; wiring the two together is a later slice.
import type { Store } from './db';
import type { Secrets } from './secrets';

export type ServerSettings = { host: string; port: number; tls: boolean };
export type MailAccountInput = {
  email: string;
  displayName: string;
  imap: ServerSettings;
  smtp: ServerSettings;
  autoconfigPreset?: string;
};
export type MailPreferences = {
  version: 1;
  enabled: boolean;
  defaultAccountId: string | null;
  colorTags: string[];
  senderRules: string[];
  domainRules: string[];
  folderIcons: Record<string, string>;
  folderOrder: string[];
};

const passwordId = (email: string) => `mail-account-password-${email}`;

function checkServer(settings: ServerSettings, name: string) {
  if (!settings.host) throw new Error(`${name} host is required`);
  if (!Number.isInteger(settings.port) || settings.port < 1 || settings.port > 65535) throw new Error(`${name} port must be 1 to 65535`);
  if (typeof settings.tls !== 'boolean') throw new Error(`${name} TLS must be true or false`);
}

export function addMailAccount(store: Store, secrets: Secrets, input: MailAccountInput, password: string): void {
  const email = input.email.trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+$/.test(email)) throw new Error('Email address is not valid');
  if (!input.displayName) throw new Error('Display name is required');
  checkServer(input.imap, 'IMAP');
  checkServer(input.smtp, 'SMTP');
  if (!password) throw new Error('Password is required');
  if (store.get('mailAccounts', email)) throw new Error('An account with this email already exists');
  secrets.set(passwordId(email), password);
  store.put('mailAccounts', {
    id: email,
    email,
    displayName: input.displayName,
    imap: input.imap,
    smtp: input.smtp,
    autoconfigPreset: input.autoconfigPreset ?? null,
  });
}

export function listMailAccounts(store: Store): Array<{ email: string; displayName: string }> {
  return (store.all<any>('mailAccounts') as any[]).map((a) => ({ email: a.email, displayName: a.displayName, imap: a.imap, smtp: a.smtp, autoconfigPreset: a.autoconfigPreset }));
}

export function mailAccountPassword(secrets: Secrets, email: string): string | undefined {
  return secrets.get(passwordId(email.toLowerCase()));
}

const DEFAULT_PREFERENCES: MailPreferences = {
  version: 1,
  enabled: false,
  defaultAccountId: null,
  colorTags: [],
  senderRules: [],
  domainRules: [],
  folderIcons: {},
  folderOrder: [],
};

export function loadMailPreferences(store: Store): MailPreferences {
  const row = store.get<any>('mailPreferences', 'preferences');
  if (!row) return { ...DEFAULT_PREFERENCES };
  const { id: _id, ...prefs } = row;
  return { ...DEFAULT_PREFERENCES, ...prefs };
}

export function saveMailPreferences(store: Store, prefs: Omit<MailPreferences, 'version'>): void {
  store.put('mailPreferences', {
    id: 'preferences',
    version: 1,
    enabled: prefs.enabled,
    defaultAccountId: prefs.defaultAccountId,
    colorTags: prefs.colorTags,
    senderRules: prefs.senderRules,
    domainRules: prefs.domainRules.map((d) => d.toLowerCase()),
    folderIcons: prefs.folderIcons,
    folderOrder: prefs.folderOrder,
  });
}
