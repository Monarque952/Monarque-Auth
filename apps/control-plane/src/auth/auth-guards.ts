import {
  CanActivate,
  applyDecorators,
  createParamDecorator,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  SetMetadata,
  UnauthorizedException,
  UseGuards,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { FastifyRequest } from 'fastify';
import { AccessTokenVerifier, type AuthenticatedPrincipal } from './access-token-verifier.js';
import { ActorStatusService } from './actor-status.service.js';

const REQUIRED_SCOPES = Symbol('REQUIRED_SCOPES');
const REQUIRED_STEP_UP = Symbol('REQUIRED_STEP_UP');

export const PHISHING_RESISTANT_STEP_UP_ACR = 'siper-phishing-resistant';
export const STEP_UP_MAX_AGE_SECONDS = 300;

export interface StepUpPolicy {
  acr: string;
  maxAgeSeconds: number;
}

export const RequireScopes = (...scopes: string[]) => SetMetadata(REQUIRED_SCOPES, scopes);
export const RequireStepUp = () => applyDecorators(
  SetMetadata(REQUIRED_STEP_UP, {
    acr: PHISHING_RESISTANT_STEP_UP_ACR,
    maxAgeSeconds: STEP_UP_MAX_AGE_SECONDS,
  } satisfies StepUpPolicy),
  UseGuards(StepUpGuard),
);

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

@Injectable()
export class StepUpGuard implements CanActivate {
  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const policy = this.reflector.getAllAndOverride<StepUpPolicy>(REQUIRED_STEP_UP, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (!policy) return true;

    const request = context.switchToHttp().getRequest<FastifyRequest>();
    const principal = request.authPrincipal;
    if (!principal) throw new UnauthorizedException();

    const now = Math.floor(Date.now() / 1000);
    const authTime = principal.authTime;
    if (
      principal.acr !== policy.acr ||
      authTime === undefined ||
      !Number.isInteger(authTime) ||
      authTime > now + 5 ||
      now - authTime > policy.maxAgeSeconds
    ) {
      throw new ForbiddenException();
    }

    return true;
  }
}
