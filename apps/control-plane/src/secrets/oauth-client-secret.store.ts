import { Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

/**
 * Small process-bound adapter for the approved external secret boundary.
 * The control plane never persists or returns these values. Production can
 * replace the injected source with a secret-manager adapter without changing
 * the OAuth client lifecycle or database contract.
 */
@Injectable()
export class OAuthClientSecretStore {
  private readonly values: ReadonlyMap<string, string>;

  constructor(config: ConfigService) {
    const raw = config.get<string>('OAUTH_CLIENT_SECRETS_JSON');
    this.values = parseSecretMap(raw);
  }

  get(reference: string | null | undefined): string | null {
    if (!reference) return null;
    const value = this.values.get(reference);
    if (!value) return null;
    return value;
  }
}

function parseSecretMap(raw: string | undefined): ReadonlyMap<string, string> {
  if (!raw) return new Map();
  let parsed: unknown;
  try { parsed = JSON.parse(raw); } catch { throw new ServiceUnavailableException('OAuth client secret store is unavailable'); }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new ServiceUnavailableException('OAuth client secret store is unavailable');
  }
  const values = new Map<string, string>();
  for (const [reference, value] of Object.entries(parsed)) {
    if (!/^[-A-Za-z0-9._:/]{3,512}$/.test(reference) || typeof value !== 'string' || value.length < 16 || value.length > 512) {
      throw new ServiceUnavailableException('OAuth client secret store is unavailable');
    }
    values.set(reference, value);
  }
  return values;
}
