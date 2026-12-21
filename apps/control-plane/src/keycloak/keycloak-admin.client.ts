import {
  ConflictException,
  Injectable,
  NotFoundException,
  ServiceUnavailableException,
} from '@nestjs/common';

export interface KeycloakAdminConfiguration {
  issuer: string | null;
  clientId: string | null;
  clientSecret: string | null;
}

export interface CreateKeycloakUserInput {
  email: string;
  username?: string | null;
}

export interface EnsureKeycloakClientInput {
  clientId: string;
  clientType: 'confidential_bff' | 'public_pkce' | 'confidential_service';
  grantType: 'authorization_code' | 'client_credentials';
  audience: string;
  redirectUris: readonly string[];
  allowedScopes?: readonly string[];
  clientSecret?: string | null;
}

interface RealmRoleRepresentation {
  id?: unknown;
  name?: unknown;
}

interface TokenResponse {
  access_token?: unknown;
  expires_in?: unknown;
}

interface CachedToken {
  value: string;
  expiresAt: number;
}

function issuerEndpoints(issuer: string) {
  try {
    const url = new URL(issuer);
    const match = /^(.*)\/realms\/([^/]+)\/?$/.exec(url.pathname);
    if (!match || url.username || url.password || url.search || url.hash) return null;
    const realmPath = `${match[1]}/realms/${match[2]}`;
    return {
      tokenUrl: `${url.origin}${realmPath}/protocol/openid-connect/token`,
      adminRealmUrl: `${url.origin}${match[1]}/admin/realms/${encodeURIComponent(decodeURIComponent(match[2]!))}`,
    };
  } catch {
    return null;
  }
}

@Injectable()
export class KeycloakAdminClient {
  private readonly endpoints: ReturnType<typeof issuerEndpoints>;
  private cachedToken: CachedToken | null = null;
  private tokenRequest: Promise<string> | null = null;

  constructor(
    private readonly configuration: KeycloakAdminConfiguration,
    private readonly fetcher: typeof fetch = fetch,
  ) {
    this.endpoints = configuration.issuer ? issuerEndpoints(configuration.issuer) : null;
  }

  get configuredIssuer(): string | null {
    return this.configuration.issuer;
  }

  async createUser(input: CreateKeycloakUserInput): Promise<{ id: string }> {
    const email = input.email.trim();
    const username = input.username?.trim() || email;
    if (
      email.length < 3 || email.length > 254 || !/^\S+@\S+\.\S+$/.test(email) ||
      username.length < 3 || username.length > 128 || /[\x00-\x20/\\]/.test(username)
    ) {
      throw new ConflictException('Invalid identity attributes');
    }

    const response = await this.adminRequest('users', {
      method: 'POST',
      body: JSON.stringify({
        username,
        email,
        emailVerified: false,
        enabled: true,
        requiredActions: ['VERIFY_EMAIL'],
      }),
    }, [201]);
    const location = response.headers.get('location');
    if (!location || !this.endpoints) throw new ServiceUnavailableException();
    try {
      const id = new URL(location, `${this.endpoints.adminRealmUrl}/`).pathname.split('/').at(-1);
      if (!id || !/^[A-Za-z0-9_-]{1,128}$/.test(id)) throw new Error();
      return { id };
    } catch {
      throw new ServiceUnavailableException();
    }
  }

  async sendVerificationEmail(userId: string): Promise<void> {
    await this.adminRequest(`users/${this.pathId(userId)}/execute-actions-email`, {
      method: 'PUT',
      body: JSON.stringify(['VERIFY_EMAIL']),
    }, [204]);
  }

  async deleteUser(userId: string): Promise<void> {
    await this.adminRequest(`users/${this.pathId(userId)}`, { method: 'DELETE' }, [204]);
  }

  async ensureClient(input: EnsureKeycloakClientInput): Promise<{ id: string }> {
    if (!/^[A-Za-z0-9._:-]{3,128}$/.test(input.clientId) || !/^[A-Za-z0-9._:-]{3,128}$/.test(input.audience)) {
      throw new ConflictException('Invalid OAuth client reference');
    }
    if (input.clientType === 'public_pkce') {
      if (input.grantType !== 'authorization_code' || input.redirectUris.length === 0) {
        throw new ConflictException('Public clients require authorization_code and redirect URIs');
      }
    } else if (typeof input.clientSecret !== 'string' || input.clientSecret.length < 16 || input.clientSecret.length > 512) {
      // Confidential credentials must be supplied by the approved external secret store.
      // Refusing here prevents a generated Keycloak secret from becoming inaccessible or lost.
      throw new ServiceUnavailableException('OAuth client secret store is not configured');
    }
    const existing = await this.findClient(input.clientId);
    if (existing) {
      await this.updateClient(existing.id, input);
      return existing;
    }
    const response = await this.adminRequest('clients', {
      method: 'POST',
      body: JSON.stringify(this.clientRepresentation(input)),
    }, [201]);
    const location = response.headers.get('location');
    if (!location) throw new ServiceUnavailableException('Identity provider returned no client reference');
    const id = this.referenceFromLocation(location);
    if (!id) throw new ServiceUnavailableException('Identity provider returned an invalid client reference');
    return { id };
  }

  async setClientEnabled(clientId: string, enabled: boolean): Promise<void> {
    await this.adminRequest(`clients/${this.pathId(clientId)}`, {
      method: 'PUT',
      body: JSON.stringify({ enabled }),
    }, [204]);
  }

  async setClientEnabledByClientId(clientId: string, enabled: boolean): Promise<boolean> {
    const existing = await this.findClient(clientId);
    if (!existing) return false;
    await this.setClientEnabled(existing.id, enabled);
    return true;
  }

  async setUserEnabled(userId: string, enabled: boolean): Promise<void> {
    await this.adminRequest(`users/${this.pathId(userId)}`, {
      method: 'PUT',
      body: JSON.stringify({ enabled }),
    }, [204]);
  }

  async revokeUserSessions(userId: string): Promise<void> {
    await this.adminRequest(`users/${this.pathId(userId)}/logout`, { method: 'POST' }, [204]);
  }

  async setRealmRole(userId: string, roleName: string, enabled: boolean): Promise<void> {
    if (!/^[A-Za-z0-9._:-]{1,128}$/.test(roleName)) throw new ConflictException('Invalid realm role reference');
    const roleResponse = await this.adminRequest(`roles/${encodeURIComponent(roleName)}`, { method: 'GET' }, [200]);
    let role: RealmRoleRepresentation;
    try {
      role = await roleResponse.json() as RealmRoleRepresentation;
    } catch {
      throw new ServiceUnavailableException('Identity provider returned an invalid role');
    }
    if (typeof role.id !== 'string' || typeof role.name !== 'string' || role.name !== roleName) {
      throw new ServiceUnavailableException('Identity provider returned an invalid role');
    }
    const path = `users/${this.pathId(userId)}/role-mappings/realm`;
    const body = JSON.stringify([{ id: role.id, name: role.name }]);
    await this.adminRequest(path, { method: enabled ? 'POST' : 'DELETE', body }, [204]);
  }

  private pathId(value: string): string {
    if (!/^[A-Za-z0-9_-]{1,128}$/.test(value)) throw new ConflictException('Invalid identity reference');
    return encodeURIComponent(value);
  }

  private async findClient(clientId: string): Promise<{ id: string } | null> {
    const response = await this.adminRequest(`clients?clientId=${encodeURIComponent(clientId)}`, { method: 'GET' }, [200]);
    let clients: unknown;
    try { clients = await response.json(); } catch { throw new ServiceUnavailableException('Identity provider returned an invalid client list'); }
    if (!Array.isArray(clients)) throw new ServiceUnavailableException('Identity provider returned an invalid client list');
    const match = clients.find((client) => typeof client === 'object' && client !== null && 'id' in client && 'clientId' in client && client.clientId === clientId);
    if (!match || typeof match !== 'object' || typeof match.id !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(match.id)) return null;
    return { id: match.id };
  }

  private async updateClient(id: string, input: EnsureKeycloakClientInput): Promise<void> {
    await this.adminRequest(`clients/${this.pathId(id)}`, {
      method: 'PUT',
      body: JSON.stringify(this.clientRepresentation(input)),
    }, [204]);
  }

  private clientRepresentation(input: EnsureKeycloakClientInput) {
    const confidential = input.clientType !== 'public_pkce';
    return {
      clientId: input.clientId,
      enabled: true,
      protocol: 'openid-connect',
      publicClient: !confidential,
      clientAuthenticatorType: confidential ? 'client-secret' : undefined,
      secret: confidential ? input.clientSecret : undefined,
      standardFlowEnabled: input.grantType === 'authorization_code',
      serviceAccountsEnabled: input.grantType === 'client_credentials',
      directAccessGrantsEnabled: false,
      redirectUris: [...input.redirectUris],
      optionalClientScopes: (input.allowedScopes ?? []).filter((scope) => scope.startsWith('siper:')),
      attributes: { 'pkce.code.challenge.method': 'S256' },
      protocolMappers: [{
        name: `audience-${input.audience}`,
        protocol: 'openid-connect',
        protocolMapper: 'oidc-audience-mapper',
        consentRequired: false,
        config: { 'included.custom.audience': input.audience, 'access.token.claim': 'true', 'id.token.claim': 'false' },
      }],
    };
  }

  private referenceFromLocation(location: string): string | null {
    try {
      const id = new URL(location, `${this.endpoints?.adminRealmUrl ?? 'https://invalid.example'}/`).pathname.split('/').at(-1);
      return id && /^[A-Za-z0-9_-]{1,128}$/.test(id) ? id : null;
    } catch { return null; }
  }

  private async adminRequest(path: string, init: RequestInit, expectedStatuses: readonly number[]) {
    if (!this.endpoints) throw new ServiceUnavailableException('Identity provider is not configured');
    for (let attempt = 0; attempt < 2; attempt++) {
      const token = await this.accessToken();
      let response: Response;
      try {
        response = await this.fetcher(`${this.endpoints.adminRealmUrl}/${path}`, {
          ...init,
          headers: {
            accept: 'application/json',
            authorization: `Bearer ${token}`,
            ...(init.body ? { 'content-type': 'application/json' } : {}),
            ...init.headers,
          },
          signal: AbortSignal.timeout(5_000),
        });
      } catch {
        throw new ServiceUnavailableException('Identity provider is unavailable');
      }

      if (response.status === 401 && attempt === 0) {
        this.cachedToken = null;
        continue;
      }
      if (expectedStatuses.includes(response.status)) return response;
      if (response.status === 404) throw new NotFoundException();
      if (response.status === 400 || response.status === 409) {
        throw new ConflictException('Identity provider rejected the requested change');
      }
      throw new ServiceUnavailableException('Identity provider rejected the administrative request');
    }
    throw new ServiceUnavailableException('Identity provider rejected the administrative request');
  }

  private async accessToken(): Promise<string> {
    if (!this.endpoints || !this.configuration.clientId || !this.configuration.clientSecret) {
      throw new ServiceUnavailableException('Identity provider administration is not configured');
    }
    if (this.cachedToken && this.cachedToken.expiresAt > Date.now() + 5_000) {
      return this.cachedToken.value;
    }
    if (!this.tokenRequest) {
      this.tokenRequest = this.requestToken();
    }
    try {
      return await this.tokenRequest;
    } finally {
      this.tokenRequest = null;
    }
  }

  private async requestToken(): Promise<string> {
    const endpoints = this.endpoints;
    const clientId = this.configuration.clientId;
    const clientSecret = this.configuration.clientSecret;
    if (!endpoints || !clientId || !clientSecret) {
      throw new ServiceUnavailableException('Identity provider administration is not configured');
    }
    let response: Response;
    try {
      response = await this.fetcher(endpoints.tokenUrl, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded', accept: 'application/json' },
        body: new URLSearchParams({
          grant_type: 'client_credentials',
          client_id: clientId,
          client_secret: clientSecret,
        }),
        signal: AbortSignal.timeout(5_000),
      });
    } catch {
      throw new ServiceUnavailableException('Identity provider is unavailable');
    }
    if (!response.ok) throw new ServiceUnavailableException('Identity provider rejected service authentication');

    let token: TokenResponse;
    try {
      token = await response.json() as TokenResponse;
    } catch {
      throw new ServiceUnavailableException('Identity provider returned an invalid service token');
    }
    if (
      typeof token.access_token !== 'string' || token.access_token.length < 16 ||
      typeof token.expires_in !== 'number' || !Number.isFinite(token.expires_in) || token.expires_in <= 0
    ) {
      throw new ServiceUnavailableException('Identity provider returned an invalid service token');
    }
    this.cachedToken = {
      value: token.access_token,
      expiresAt: Date.now() + token.expires_in * 1_000,
    };
    return token.access_token;
  }
}
