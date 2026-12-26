// Spec file 03 row 077 (AUD-03-077-B): saves a custom provider. The endpoint record (wire format, headers, declared models) is
// validated and stored by server/custom-endpoints.ts; the provider row lists the declared model ids so the existing provider
// screens and routing see the custom models.
import type { Core } from './core';
import type { Secrets } from './secrets';
import { saveCustomEndpoint } from './custom-endpoints';

export function registerCustomProviders(core: Core, secrets: Secrets) {
  core.handlers.set('provider.custom.save', (input) => {
    const endpoint = saveCustomEndpoint(
      core.store,
      secrets,
      {
        id: input.id,
        title: input.name,
        baseUrl: input.baseUrl,
        wireFormat: input.wireFormat,
        headers: input.headers,
        declaredModels: input.declaredModels,
      },
      input.apiKey ?? '',
    );
    const row = {
      id: endpoint.id,
      name: endpoint.title,
      kind: 'openai' as const,
      baseUrl: endpoint.baseUrl,
      models: endpoint.declaredModels.map((m) => m.id),
      enabled: true,
      hasKey: (input.apiKey ?? '').length > 0,
      disabledModels: [] as string[],
    };
    core.store.put('providers', row);
    return row;
  });
}
