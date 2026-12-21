import { createServer } from 'node:http';
import { createHash, createPublicKey, randomBytes, randomUUID, verify } from 'node:crypto';
import { spawn } from 'node:child_process';
import { chromium } from 'playwright';

const base = process.env.KC_BASE_URL ?? 'http://127.0.0.1:8080';
const controlPlane = process.env.CONTROL_PLANE_URL ?? 'http://127.0.0.1:3000';
const databaseUrl = process.env.CONTROL_PLANE_DATABASE_URL;
const adminClientId = process.env.KC_ADMIN_CLIENT_ID ?? 'g6-bootstrap-admin';
const adminClientSecret = process.env.KC_ADMIN_CLIENT_SECRET;
const realm = 'monarque-siper-g6';
const issuer = `${base}/realms/${realm}`;
const controlAudience = 'monarque-auth-control-plane';
const redirectUri = 'http://127.0.0.1:4173/callback';
const roleName = 'siper-access';
const identityId = randomUUID();
const checks = [];

if (!adminClientSecret || !databaseUrl) throw new Error('G6 requires KC_ADMIN_CLIENT_SECRET and CONTROL_PLANE_DATABASE_URL');

function pass(id, detail) {
  checks.push({ id, status: 'PASS', detail });
  console.log(`PASS ${id}: ${detail}`);
}

function fail(id, detail) {
  checks.push({ id, status: 'FAIL', detail });
  throw new Error(`${id}: ${detail}`);
}

function secret() { return randomBytes(32).toString('base64url'); }

async function request(url, init = {}) {
  return fetch(url, { ...init, redirect: 'manual' });
}

async function jsonRequest(url, init = {}, expected = [200, 201, 204]) {
  const response = await request(url, init);
  if (!expected.includes(response.status)) {
    const body = (await response.text())
      .replace(/(access_token|refresh_token|client_secret|password|secret)[=:][^\s,;]+/gi, '$1=[redacted]')
      .slice(0, 300);
    throw new Error(`${init.method ?? 'GET'} ${new URL(url).pathname} returned ${response.status}${body ? `: ${body}` : ''}`);
  }
  if (response.status === 204) return null;
  const raw = await response.text();
  return raw ? JSON.parse(raw) : null;
}

async function tokenForAdmin() {
  const response = await request(`${base}/realms/master/protocol/openid-connect/token`, {
    method: 'POST',
    headers: {
      authorization: `Basic ${Buffer.from(`${adminClientId}:${adminClientSecret}`).toString('base64')}`,
      'content-type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ grant_type: 'client_credentials' }),
  });
  if (!response.ok) throw new Error(`bootstrap admin authentication returned ${response.status}`);
  return (await response.json()).access_token;
}

let adminBearer;
async function admin(path, init = {}, expected = [200, 201, 204]) {
  const headers = new Headers(init.headers ?? {});
  headers.set('authorization', `Bearer ${adminBearer}`);
  if (init.body !== undefined) headers.set('content-type', 'application/json');
  return jsonRequest(`${base}/admin${path}`, {
    ...init,
    headers,
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  }, expected);
}

async function createScope(name, audience = null) {
  const protocolMappers = audience ? [{
    name: `${name}-audience`,
    protocol: 'openid-connect',
    protocolMapper: 'oidc-audience-mapper',
    config: {
      'included.custom.audience': audience,
      'id.token.claim': 'false',
      'access.token.claim': 'true',
      'userinfo.token.claim': 'false',
    },
  }] : [];
  await admin(`/realms/${realm}/client-scopes`, {
    method: 'POST',
    body: {
      name,
      protocol: 'openid-connect',
      attributes: { 'display.on.consent.screen': 'false', 'include.in.token.scope': 'true' },
      protocolMappers,
    },
  }, [201]);
  const scopes = await admin(`/realms/${realm}/client-scopes`);
  const scope = scopes.find((item) => item.name === name);
  if (!scope) throw new Error(`Could not resolve client scope ${name}`);
  return scope;
}

async function createClient(clientId, { service = false } = {}) {
  const clientSecret = secret();
  const representation = {
    clientId,
    name: clientId,
    enabled: true,
    protocol: 'openid-connect',
    publicClient: false,
    clientAuthenticatorType: 'client-secret',
    secret: clientSecret,
    standardFlowEnabled: !service,
    serviceAccountsEnabled: service,
    directAccessGrantsEnabled: false,
    implicitFlowEnabled: false,
    redirectUris: service ? [] : [redirectUri],
    attributes: service ? {} : { 'pkce.code.challenge.method': 'S256' },
  };
  await admin(`/realms/${realm}/clients`, { method: 'POST', body: representation }, [201]);
  const clients = await admin(`/realms/${realm}/clients?clientId=${encodeURIComponent(clientId)}`);
  if (clients.length !== 1) throw new Error(`Could not resolve client ${clientId}`);
  return { id: clients[0].id, clientId, clientSecret };
}

async function attachScope(client, scope) {
  await admin(`/realms/${realm}/clients/${client.id}/optional-client-scopes/${scope.id}`, { method: 'PUT' }, [204]);
}

async function createUser(username, password) {
  await admin(`/realms/${realm}/users`, {
    method: 'POST',
    body: {
      username,
      email: `${username}@example.invalid`,
      firstName: 'Synthetic',
      lastName: 'G6',
      enabled: true,
      emailVerified: true,
      requiredActions: [],
      credentials: [{ type: 'password', value: password, temporary: false }],
    },
  }, [201]);
  const users = await admin(`/realms/${realm}/users?username=${encodeURIComponent(username)}&exact=true`);
  if (users.length !== 1) throw new Error(`Could not resolve user ${username}`);
  return users[0];
}

function parseJwt(token) {
  const [encodedHeader, encodedClaims, encodedSignature] = token.split('.');
  if (!encodedHeader || !encodedClaims || !encodedSignature) throw new Error('Malformed JWT');
  return {
    header: JSON.parse(Buffer.from(encodedHeader, 'base64url').toString('utf8')),
    claims: JSON.parse(Buffer.from(encodedClaims, 'base64url').toString('utf8')),
    signingInput: `${encodedHeader}.${encodedClaims}`,
    signature: Buffer.from(encodedSignature, 'base64url'),
  };
}

async function verifyAccessToken(token, expectedScope, expectedAudience) {
  const jwt = parseJwt(token);
  const keys = await (await request(`${issuer}/protocol/openid-connect/certs`)).json();
  const jwk = keys.keys.find((key) => key.kid === jwt.header.kid);
  if (!jwk || jwt.header.alg !== 'RS256') throw new Error('JWT key or algorithm mismatch');
  const publicKey = createPublicKey({ key: jwk, format: 'jwk' });
  if (!verify('RSA-SHA256', Buffer.from(jwt.signingInput), publicKey, jwt.signature)) throw new Error('JWT signature invalid');
  const claims = jwt.claims;
  const scopes = typeof claims.scope === 'string' ? claims.scope.split(/\s+/).filter(Boolean) : [];
  if (claims.iss !== issuer || claims.typ !== 'Bearer' || claims.azp === undefined || typeof claims.sub !== 'string' || !scopes.includes(expectedScope)) {
    throw new Error('JWT SIPER claims mismatch');
  }
  if (![].concat(claims.aud).includes(expectedAudience) || claims.exp <= Math.floor(Date.now() / 1000)) {
    throw new Error('JWT audience or expiry mismatch');
  }
  return { jwt, scopes };
}

async function tokenPost(client, data) {
  const response = await request(`${issuer}/protocol/openid-connect/token`, {
    method: 'POST',
    headers: {
      authorization: `Basic ${Buffer.from(`${client.clientId}:${client.clientSecret}`).toString('base64')}`,
      'content-type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams(data),
  });
  const raw = await response.text();
  let body = {};
  try { body = JSON.parse(raw); } catch { /* sanitized diagnostic below */ }
  return { status: response.status, body };
}

let callbackServer;
let callbackWaiter;
function waitForCallback() {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('OIDC callback timed out')), 30_000);
    callbackWaiter = (url) => { clearTimeout(timer); resolve(url); };
  });
}

async function authorize(browser, client, username, password, scope) {
  const verifier = secret();
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  const state = secret();
  const nonce = secret();
  const callback = waitForCallback();
  const url = new URL(`${issuer}/protocol/openid-connect/auth`);
  for (const [key, value] of Object.entries({
    client_id: client.clientId,
    response_type: 'code',
    redirect_uri: redirectUri,
    scope,
    state,
    nonce,
    code_challenge: challenge,
    code_challenge_method: 'S256',
  })) url.searchParams.set(key, value);
  const context = await browser.newContext({ ignoreHTTPSErrors: true });
  const page = await context.newPage();
  await page.goto(url.toString(), { waitUntil: 'domcontentloaded' });
  if (await page.locator('#username').count()) {
    await page.locator('#username').fill(username);
    await page.locator('#password').fill(password);
    await page.locator('#kc-login').click();
  }
  const callbackUrl = await callback;
  await context.close();
  if (callbackUrl.searchParams.get('state') !== state) throw new Error('OIDC state mismatch');
  const code = callbackUrl.searchParams.get('code');
  if (!code) throw new Error(`OIDC authorization failed: ${callbackUrl.searchParams.get('error') ?? 'no code'}`);
  const exchanged = await tokenPost(client, {
    grant_type: 'authorization_code',
    code,
    redirect_uri: redirectUri,
    code_verifier: verifier,
  });
  if (exchanged.status !== 200 || typeof exchanged.body.access_token !== 'string') throw new Error('OIDC code exchange failed');
  const access = parseJwt(exchanged.body.access_token);
  if (access.claims.nonce !== undefined && access.claims.nonce !== nonce) throw new Error('OIDC nonce context mismatch');
  return exchanged.body;
}

async function controlRequest(token, path, init = {}, expected = []) {
  const response = await fetch(`${controlPlane}${path}`, {
    ...init,
    headers: { authorization: `Bearer ${token}`, ...(init.headers ?? {}) },
  });
  const raw = await response.text();
  if (expected.length && !expected.includes(response.status)) throw new Error(`Control plane ${init.method ?? 'GET'} ${path} returned ${response.status}: ${raw.slice(0, 160)}`);
  return { status: response.status, body: raw ? JSON.parse(raw) : null };
}

function runPsql(sql) {
  return new Promise((resolve, reject) => {
    const child = spawn('psql', [databaseUrl, '-v', 'ON_ERROR_STOP=1', '-c', sql], { stdio: ['ignore', 'pipe', 'pipe'] });
    let stderr = '';
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    child.on('error', reject);
    child.on('close', (code) => code === 0 ? resolve() : reject(new Error(`psql failed: ${stderr.slice(0, 240)}`)));
  });
}

async function main() {
  adminBearer = await tokenForAdmin();
  await admin(`/realms`, { method: 'POST', body: { realm, enabled: true, displayName: 'Synthetic SIPER G6' } }, [201]);
  const role = { name: roleName };
  await admin(`/realms/${realm}/roles`, { method: 'POST', body: role }, [201]);
  const roleRepresentation = await admin(`/realms/${realm}/roles/${roleName}`);
  const siperScope = await createScope('siper:access', 'siper-api');
  await admin(`/realms/${realm}/client-scopes/${siperScope.id}/scope-mappings/realm`, { method: 'POST', body: [roleRepresentation] }, [204]);
  const controlAudienceScope = await createScope('auth:control:audience', controlAudience);
  const controlReadScope = await createScope('auth:control:read');
  const controlWriteScope = await createScope('auth:control:write');
  const controlCriticalScope = await createScope('auth:control:critical');
  const human = await createClient('siper-g6-human');
  for (const scope of [siperScope, controlAudienceScope, controlReadScope, controlWriteScope, controlCriticalScope]) await attachScope(human, scope);
  const service = await createClient('siper-g6-service', { service: true });
  const serviceScope = await createScope('siper:service', 'siper-api');
  await attachScope(service, serviceScope);
  const username = 'synthetic-g6-operator';
  const password = secret();
  const user = await createUser(username, password);
  await admin(`/realms/${realm}/users/${user.id}/role-mappings/realm`, { method: 'POST', body: [roleRepresentation] }, [204]);
  const browser = await chromium.launch({ headless: true });
  const humanScope = 'openid profile email siper:access auth:control:audience auth:control:read auth:control:write auth:control:critical';
  let humanTokens;
  try {
    humanTokens = await authorize(browser, human, username, password, humanScope);
    const humanAccess = await verifyAccessToken(humanTokens.access_token, 'siper:access', 'siper-api');
    if (!humanAccess.scopes.includes('auth:control:read')) fail('G6-AUTH-01', 'human token omitted control read scope');
    pass('G6-AUTH-01', 'Authorization Code + PKCE S256 issued a signed human token with SIPER audience/scope and control-plane scopes');
    const controlSubject = humanAccess.jwt.claims.sub;
    const escapedIssuer = issuer.replaceAll("'", "''");
    const escapedSubject = controlSubject.replaceAll("'", "''");
    await runPsql(`INSERT INTO monarque_identity (id, status) VALUES ('${identityId}', 'active'); INSERT INTO external_subject (id, monarque_identity_id, issuer, subject, trust_level, status, linked_at) VALUES ('${randomUUID()}', '${identityId}', '${escapedIssuer}', '${escapedSubject}', 'local', 'active', now());`);
    const listed = await controlRequest(humanTokens.access_token, '/control/api/v1/identities?limit=10', {}, [200]);
    if (!Array.isArray(listed.body?.items)) fail('G6-AUTH-02', 'control-plane HTTP response did not expose the protected identity list');
    pass('G6-AUTH-02', 'protected Full API accepts the validated human token without a frontend');
    const critical = await controlRequest(humanTokens.access_token, `/control/api/v1/applications/${randomUUID()}/approve`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'idempotency-key': `g6-${randomUUID()}`, 'x-correlation-id': `g6-${randomUUID()}` },
      body: JSON.stringify({ reason: 'Synthetic G6 step-up negative test' }),
    });
    if (critical.status !== 403) fail('G6-AUTH-03', `missing phishing-resistant step-up was accepted with HTTP ${critical.status}`);
    pass('G6-AUTH-03', 'critical control-plane mutation rejects a password-only token without step-up');
    const reducedTokens = await authorize(browser, human, username, password, 'openid profile email auth:control:audience auth:control:write auth:control:critical');
    const reduced = await verifyAccessToken(reducedTokens.access_token, 'auth:control:write', controlAudience);
    if (reduced.scopes.includes('auth:control:read')) fail('G6-AUTH-04', 'token unexpectedly received an unrequested control scope');
    const denied = await controlRequest(reducedTokens.access_token, '/control/api/v1/identities?limit=10');
    if (denied.status !== 403) fail('G6-AUTH-04', `missing control read scope returned HTTP ${denied.status}`);
    pass('G6-AUTH-04', 'scope omission is denied by the headless API');
    const serviceToken = await tokenPost(service, { grant_type: 'client_credentials', scope: 'siper:service' });
    if (serviceToken.status !== 200 || typeof serviceToken.body.access_token !== 'string') fail('G6-M2M-01', 'client_credentials token was not issued');
    const serviceAccess = await verifyAccessToken(serviceToken.body.access_token, 'siper:service', 'siper-api');
    if ('email' in serviceAccess.jwt.claims || 'organizationId' in serviceAccess.jwt.claims || 'establishmentIds' in serviceAccess.jwt.claims) fail('G6-M2M-01', 'service token contains human or HR claims');
    pass('G6-M2M-01', 'confidential client_credentials token has only the SIPER service contract and no human/HR claims');
    await admin(`/realms/${realm}/users/${user.id}/role-mappings/realm`, { method: 'DELETE', body: [roleRepresentation] }, [204]);
    const afterRevoke = await authorize(browser, human, username, password, humanScope);
    const revoked = await verifyAccessToken(afterRevoke.access_token, 'auth:control:read', controlAudience);
    if (revoked.scopes.includes('siper:access') || [].concat(revoked.jwt.claims.aud).includes('siper-api')) fail('G6-GRANT-01', 'revoked SIPER grant remained in a newly issued token');
    pass('G6-GRANT-01', 'removing the SIPER role removes the SIPER scope and audience from newly issued tokens');
    await runPsql(`UPDATE monarque_identity SET status = 'suspended', suspended_at = now(), updated_at = now() WHERE id = '${identityId}';`);
    const suspended = await controlRequest(humanTokens.access_token, '/control/api/v1/identities?limit=10');
    if (suspended.status !== 401) fail('G6-GRANT-02', `suspended control-plane identity returned HTTP ${suspended.status}`);
    pass('G6-GRANT-02', 'suspension of the mapped global identity denies subsequent protected API access');
  } finally {
    await browser.close();
  }
}

try {
  callbackServer = createServer((req, res) => {
    const url = new URL(req.url ?? '/', 'http://127.0.0.1:4173');
    if (url.pathname !== '/callback' || !callbackWaiter) { res.writeHead(404); res.end(); return; }
    const waiter = callbackWaiter;
    callbackWaiter = null;
    res.writeHead(200, { 'content-type': 'text/plain' });
    res.end('Synthetic G6 callback received.');
    waiter(url);
  });
  await new Promise((resolve) => callbackServer.listen(4173, '127.0.0.1', resolve));
  await main();
  console.log(`G6_RESULT_JSON=${JSON.stringify({ realm, issuer, checks })}`);
} finally {
  if (adminBearer) await admin(`/realms/${realm}`, { method: 'DELETE' }, [204]).catch(() => undefined);
  await new Promise((resolve) => callbackServer?.close(() => resolve()));
}
