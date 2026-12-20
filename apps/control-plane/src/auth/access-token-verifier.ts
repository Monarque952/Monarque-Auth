import { UnauthorizedException, ServiceUnavailableException } from '@nestjs/common';
import { jwtVerify, type JWTVerifyGetKey } from 'jose';

export interface AuthenticatedPrincipal {
  issuer: string;
  subject: string;
  scopes: readonly string[];
  authTime?: number;
  acr?: string;
}

export class AccessTokenVerifier {
  constructor(
    private readonly issuer: string | null,
    private readonly audience: string | null,
    private readonly getKey: JWTVerifyGetKey | null,
  ) {}

  async verify(token: string): Promise<AuthenticatedPrincipal> {
    if (!this.issuer || !this.audience || !this.getKey) {
      throw new ServiceUnavailableException('Authentication is not configured');
    }

    let payload;
    try {
      ({ payload } = await jwtVerify(token, this.getKey, {
        issuer: this.issuer,
        audience: this.audience,
        algorithms: ['RS256'],
        clockTolerance: 5,
        maxTokenAge: '5m',
      }));
    } catch (error) {
      const code =
        typeof error === 'object' && error !== null && 'code' in error
          ? String(error.code)
          : null;
      if (
        error instanceof TypeError ||
        code === 'ERR_JWKS_TIMEOUT' ||
        code === 'ERR_JOSE_GENERIC'
      ) {
        throw new ServiceUnavailableException('Identity provider keys are unavailable');
      }
      throw new UnauthorizedException('Invalid access token');
    }

    if (
      payload.typ !== 'Bearer' ||
      typeof payload.iss !== 'string' ||
      typeof payload.sub !== 'string' ||
      payload.sub.length < 1 ||
      payload.sub.length > 512
    ) {
      throw new UnauthorizedException('Invalid access token');
    }

    const scopes =
      typeof payload.scope === 'string'
        ? [...new Set(payload.scope.split(/\s+/).filter(Boolean))]
        : [];
    const principal: AuthenticatedPrincipal = {
      issuer: payload.iss,
      subject: payload.sub,
      scopes,
    };

    if (typeof payload.auth_time === 'number' && Number.isFinite(payload.auth_time)) {
      principal.authTime = payload.auth_time;
    }
    if (typeof payload.acr === 'string') {
      principal.acr = payload.acr;
    }

    return principal;
  }
}
