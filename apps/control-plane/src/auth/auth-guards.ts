import {
  CanActivate,
  createParamDecorator,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { FastifyRequest } from 'fastify';
import { AccessTokenVerifier, type AuthenticatedPrincipal } from './access-token-verifier.js';
import { ActorStatusService } from './actor-status.service.js';

const REQUIRED_SCOPES = Symbol('REQUIRED_SCOPES');

export const RequireScopes = (...scopes: string[]) => SetMetadata(REQUIRED_SCOPES, scopes);

export const CurrentPrincipal = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthenticatedPrincipal => {
    const request = context.switchToHttp().getRequest<FastifyRequest>();
    const principal = request.authPrincipal;
    if (!principal) {
      throw new UnauthorizedException();
    }
    return principal;
  },
);

function readBearerToken(header: unknown): string | null {
  if (typeof header !== 'string') {
    return null;
  }

  const match = /^Bearer ([A-Za-z0-9._~+/-]+=*)$/i.exec(header);
  return match?.[1] ?? null;
}

@Injectable()
export class AccessTokenGuard implements CanActivate {
  constructor(
    private readonly verifier: AccessTokenVerifier,
    private readonly actorStatus: ActorStatusService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<FastifyRequest>();
    const token = readBearerToken(request.headers.authorization);
    if (!token) {
      throw new UnauthorizedException();
    }

    const principal = await this.verifier.verify(token);
    if (!(await this.actorStatus.isActive(principal.issuer, principal.subject))) {
      throw new UnauthorizedException();
    }

    request.authPrincipal = principal;
    return true;
  }
}

@Injectable()
export class ScopeGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requiredScopes = this.reflector.getAllAndOverride<string[]>(REQUIRED_SCOPES, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!requiredScopes?.length) {
      return true;
    }

    const request = context.switchToHttp().getRequest<FastifyRequest>();
    const principal = request.authPrincipal;
    if (!principal) {
      throw new UnauthorizedException();
    }
    if (!requiredScopes.every((scope) => principal.scopes.includes(scope))) {
      throw new ForbiddenException();
    }
    return true;
  }
}
