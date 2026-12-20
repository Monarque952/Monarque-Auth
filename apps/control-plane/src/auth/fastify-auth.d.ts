import type { AuthenticatedPrincipal } from './access-token-verifier.js';

declare module 'fastify' {
  interface FastifyRequest {
    authPrincipal?: AuthenticatedPrincipal;
  }
}
