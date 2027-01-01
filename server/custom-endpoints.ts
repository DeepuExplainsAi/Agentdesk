// Spec file 03 row 160 (AUD-03-077-A): custom model endpoints. Metadata is plaintext in the store; the authentication
// secret is sealed in the secrets store under a provider- key (so the 64 KiB provider cap applies).
import type { Store } from './db';
import type { Secrets } from './secrets';

export const CUSTOM_WIRE_FORMATS = ['openai-chat'] as const;
const HEADER_LIMIT = 16;
const HEADER_NAME = /^[A-Za-z0-9-]{1,64}$/;
const FORBIDDEN_HEADERS = new Set(['authorization', 'proxy-authorization', 'cookie', 'host', 'content-length']);

export type CustomHeader = { name: string; value: string };
export type DeclaredModel = { id: string; contextWindow: number; maxOutput?: number };
export type CustomEndpoint = {
  id: string;
  baseUrl: string;
  title: string;
  wireFormat: (typeof CUSTOM_WIRE_FORMATS)[number];
  headers: CustomHeader[];
  declaredModels: DeclaredModel[];
};

const positiveInt = (value: unknown) => typeof value === 'number' && Number.isInteger(value) && value > 0;

/** Checks an endpoint record and returns it normalized (trailing slashes removed from the base address). */
export function validateCustomEndpoint(input: Omit<CustomEndpoint, 'wireFormat'> & { wireFormat: string }): CustomEndpoint {
  if (!input.id || input.id.length > 64) throw new Error('Endpoint identifier is required (up to 64 characters)');
  let url: URL;
  try {
    url = new URL(input.baseUrl);
  } catch {
    throw new Error('Endpoint base address is not a URL');
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') throw new Error('Endpoint base address must be http or https');
  if (!input.title || input.title.length > 80) throw new Error('Endpoint title is required (up to 80 characters)');
  if (!(CUSTOM_WIRE_FORMATS as readonly string[]).includes(input.wireFormat))
    throw new Error('Endpoint wire format is not supported');
  if (input.headers.length > HEADER_LIMIT) throw new Error(`Endpoint headers are limited to ${HEADER_LIMIT}`);
  const seen = new Set<string>();
  for (const header of input.headers) {
    if (!HEADER_NAME.test(header.name)) throw new Error('Endpoint header name is not valid');
    const lower = header.name.toLowerCase();
    if (FORBIDDEN_HEADERS.has(lower)) throw new Error('Endpoint header is reserved; use the sealed authentication secret');
    if (seen.has(lower)) throw new Error('Endpoint header names must be unique (duplicate)');
    seen.add(lower);
    if (header.value.length > 1024) throw new Error('Endpoint header value is too long');
  }
  if (!input.declaredModels.length) throw new Error('Endpoint needs at least one declared model');
  for (const model of input.declaredModels) {
    if (!model.id) throw new Error('Declared model needs an identifier');
    if (!positiveInt(model.contextWindow)) throw new Error('Declared model context window must be a positive integer');
    if (model.maxOutput !== undefined && !positiveInt(model.maxOutput))
      throw new Error('Declared model max output must be a positive integer');
  }
  return { ...input, wireFormat: 'openai-chat', baseUrl: url.toString().replace(/\/+$/, '') };
}

/** The sealed secret id for an endpoint's authentication. */
export function customEndpointSecretId(id: string): string {
  return 'provider-custom-' + id;
}

/** Stores the validated metadata and seals the authentication secret. */
export function saveCustomEndpoint(
  store: Store,
  secrets: Secrets,
  input: Omit<CustomEndpoint, 'wireFormat'> & { wireFormat: string },
  auth: string,
): CustomEndpoint {
  const endpoint = validateCustomEndpoint(input);
  secrets.set(customEndpointSecretId(endpoint.id), auth);
  store.put('customEndpoints', endpoint);
  return endpoint;
}

/** The stored metadata. The authentication secret is never part of the returned record. */
export function loadCustomEndpoint(store: Store, id: string): CustomEndpoint | undefined {
  return store.get<CustomEndpoint>('customEndpoints', id);
}
