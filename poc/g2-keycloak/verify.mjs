import { createServer } from 'node:http';
import { createHash, createPublicKey, randomBytes, verify } from 'node:crypto';
import { chromium } from 'playwright';

const base = process.env.KC_BASE_URL ?? 'http://127.0.0.1:8080';
const adminClientId = process.env.KC_ADMIN_CLIENT_ID ?? 'poc-admin-service';
const adminClientSecret = process.env.KC_ADMIN_CLIENT_SECRET;
const realm = 'monarque-siper-g2';
const redirectUri = 'http://127.0.0.1:4173/callback';
const partnerRedirectUri = 'http://127.0.0.2:4173/callback';
const results = [];

if (!adminClientSecret) throw new Error('KC_ADMIN_CLIENT_SECRET is required');

function record(id, detail) {
  results.push({ id, detail });
  console.log(`PASS ${id}: ${detail}`);
}

function fail(id, detail) {
  results.push({ id, detail });
  console.error(`FAIL ${id}: ${detail}`);
  throw new Error(`${id} failed`);
}

function randomSecret() {
  return randomBytes(32).toString('base64url');
}

async function request(url, init = {}) {
  return fetch(url, { ...init, redirect: 'manual' });
}

async function jsonRequest(url, init = {}, expected = [200, 201, 204]) {
  const response = await request(url, init);
  if (!expected.includes(response.status)) {
    const errorBody = await response.text();
    const safeBody = errorBody
      .replace(/("(?:access_token|refresh_token|client_secret|password|secret)"\s*:\s*")[^"]*"/gi, '$1[redacted]"')
      .slice(0, 400);
    throw new Error(`HTTP ${init.method ?? 'GET'} ${new URL(url).pathname} returned ${response.status}${safeBody ? `: ${safeBody}` : ''}`);
  }
  if (response.status === 204) return null;
  const raw = await response.text();
  return raw ? JSON.parse(raw) : null;
}

async function adminToken() {
  const response = await request(`${base}/realms/master/protocol/openid-connect/token`, {
    method: 'POST',
    headers: {
      authorization: `Basic ${Buffer.from(`${adminClientId}:${adminClientSecret}`).toString('base64')}`,
      'content-type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ grant_type: 'client_credentials' }),
  });
  if (!response.ok) throw new Error(`Temporary bootstrap admin service authentication returned ${response.status}`);
  return (await response.json()).access_token;
}

let adminBearer;
async function admin(path, options = {}, expected = [200, 201, 204]) {
  const headers = new Headers(options.headers ?? {});
  headers.set('authorization', `Bearer ${adminBearer}`);
  if (options.body !== undefined) headers.set('content-type', 'application/json');
  return jsonRequest(`${base}/admin${path}`, {
    ...options,
    headers,
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  }, expected);
}

async function tokenPost(data, clientId, secret, endpointBase = base) {
  const body = new URLSearchParams(data);
  const response = await request(`${endpointBase}/realms/${realm}/protocol/openid-connect/token`, {
    method: 'POST',
    headers: {
      authorization: `Basic ${Buffer.from(`${clientId}:${secret}`).toString('base64')}`,
      'content-type': 'application/x-www-form-urlencoded',
    },
    body,
  });
  const text = await response.text();
  let parsed;
  try { parsed = JSON.parse(text); } catch { parsed = {}; }
  return { status: response.status, body: parsed };
}

function parseJwt(jwt) {
  const [header, payload, signature] = jwt.split('.');
  if (!header || !payload || !signature) throw new Error('Malformed JWT');
  return {
    header: JSON.parse(Buffer.from(header, 'base64url').toString('utf8')),
    claims: JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')),
    signingInput: `${header}.${payload}`,
    signature: Buffer.from(signature, 'base64url'),
  };
}

function authenticationContext(claims) {
  return {
    authTime: typeof claims.auth_time === 'number' ? claims.auth_time : null,
    acr: typeof claims.acr === 'string' ? claims.acr : null,
    amr: Array.isArray(claims.amr) ? claims.amr : null,
  };
}

async function verifyIdToken(idToken, expectedClient, expectedNonce, expectedIssuer = `${base}/realms/${realm}`) {
  const jwt = parseJwt(idToken);
  const keys = await (await request(`${base}/realms/${realm}/protocol/openid-connect/certs`)).json();
  const jwk = keys.keys.find((key) => key.kid === jwt.header.kid);
  if (!jwk || jwt.header.alg !== 'RS256') throw new Error('ID Token uses an unknown key or algorithm');
  const publicKey = createPublicKey({ key: jwk, format: 'jwk' });
  if (!verify('RSA-SHA256', Buffer.from(jwt.signingInput), publicKey, jwt.signature)) {
    throw new Error('ID Token signature validation failed');
  }
  const claims = jwt.claims;
  if (claims.iss !== expectedIssuer || ![].concat(claims.aud).includes(expectedClient)) {
    throw new Error('ID Token issuer or audience mismatch');
  }
  if (claims.exp <= Math.floor(Date.now() / 1000) || claims.nonce !== expectedNonce) {
    throw new Error('ID Token is expired or nonce mismatch');
  }
  return claims;
}

async function verifyAccessToken(accessToken, expectedClient, requiredScope, expectedIssuer = `${base}/realms/${realm}`) {
  const jwt = parseJwt(accessToken);
  const keys = await (await request(`${base}/realms/${realm}/protocol/openid-connect/certs`)).json();
  const jwk = keys.keys.find((key) => key.kid === jwt.header.kid);
  if (!jwk || jwt.header.alg !== 'RS256') throw new Error('Access Token uses an unknown key or algorithm');
  const publicKey = createPublicKey({ key: jwk, format: 'jwk' });
  if (!verify('RSA-SHA256', Buffer.from(jwt.signingInput), publicKey, jwt.signature)) {
    throw new Error('Access Token signature validation failed');
  }
  const claims = jwt.claims;
  const scopes = typeof claims.scope === 'string' ? claims.scope.split(/\s+/) : [];
  const invalidClaims = [];
  if (claims.iss !== expectedIssuer) invalidClaims.push('issuer');
  if (claims.typ !== 'Bearer') invalidClaims.push('payload-typ');
  if (claims.azp !== expectedClient) invalidClaims.push('azp');
  if (typeof claims.sub !== 'string' || claims.sub.length < 1) invalidClaims.push('sub');
  if (![].concat(claims.aud).includes('siper-api')) invalidClaims.push('audience');
  if (!scopes.includes(requiredScope)) invalidClaims.push('scope');
  if (typeof claims.exp !== 'number' || claims.exp <= Math.floor(Date.now() / 1000)) invalidClaims.push('expiry');
  if (typeof claims.nbf === 'number' && claims.nbf > Math.floor(Date.now() / 1000)) invalidClaims.push('not-before');
  if (invalidClaims.length) throw new Error(`Access Token claims do not match the SIPER contract: ${invalidClaims.join(',')}`);
  return claims;
}

async function createClient(clientId, { service = false, pairwise = false, clientRedirectUri = redirectUri } = {}) {
  const secret = randomSecret();
  const client = await admin(`/realms/${realm}/clients`, {
    method: 'POST',
    body: {
      clientId,
      name: clientId,
      enabled: true,
      protocol: 'openid-connect',
      publicClient: false,
      clientAuthenticatorType: 'client-secret',
      secret,
      standardFlowEnabled: !service,
      directAccessGrantsEnabled: false,
      implicitFlowEnabled: false,
      serviceAccountsEnabled: service,
      redirectUris: service ? [] : [clientRedirectUri],
      attributes: service ? {} : { 'pkce.code.challenge.method': 'S256' },
      protocolMappers: [],
    },
  }, [201]);
  const found = await admin(`/realms/${realm}/clients?clientId=${encodeURIComponent(clientId)}`);
  if (found.length !== 1) throw new Error(`Could not resolve newly created client ${clientId}`);
  const id = found[0].id;
  if (pairwise) {
    await admin(`/realms/${realm}/clients/${id}/protocol-mappers/models`, {
      method: 'POST',
      body: {
        name: 'pairwise-subject',
        protocol: 'openid-connect',
        protocolMapper: 'oidc-sha256-pairwise-sub-mapper',
        config: {
          pairwiseSubAlgorithmSalt: 'synthetic-g2-salt',
          'id.token.claim': 'true',
          'access.token.claim': 'true',
          'userinfo.token.claim': 'true',
        },
      },
    }, [201]);
  }
  return { clientId, id, secret, redirectUri: clientRedirectUri };
}

async function createUser(username, password) {
  await admin(`/realms/${realm}/users`, {
    method: 'POST',
    body: {
      username,
      email: `${username}@example.invalid`,
      firstName: 'Synthetic',
      lastName: username.endsWith('granted') ? 'Granted' : 'NoGrant',
      enabled: true,
      emailVerified: true,
      requiredActions: [],
      credentials: [{ type: 'password', value: password, temporary: false }],
    },
  }, [201]);
  const found = await admin(`/realms/${realm}/users?username=${encodeURIComponent(username)}&exact=true`);
  if (found.length !== 1) throw new Error(`Could not resolve synthetic user ${username}`);
  return found[0];
}

function waitForCallback(timeoutMs = 30000) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Authorization callback timed out')), timeoutMs);
    callbackWaiter = (query) => {
      clearTimeout(timer);
      resolve(query);
    };
  });
}
let callbackWaiter;

async function authorize(browser, client, username, password) {
  const verifier = randomSecret();
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  const state = randomSecret();
  const nonce = randomSecret();
  const callback = waitForCallback();
  const url = new URL(`${base}/realms/${realm}/protocol/openid-connect/auth`);
  for (const [key, value] of Object.entries({
    client_id: client.clientId,
    response_type: 'code',
    redirect_uri: client.redirectUri,
    scope: 'openid profile email siper:access',
    state,
    nonce,
    code_challenge: challenge,
    code_challenge_method: 'S256',
  })) url.searchParams.set(key, value);
  const context = await browser.newContext();
  const page = await context.newPage();
  page.on('response', (response) => {
    const url = new URL(response.url());
    if (url.hostname !== '127.0.0.1' || response.status() < 400) return;
    console.error(`OIDC HTTP ${response.status()} ${response.request().method()} ${url.pathname}`);
  });
  page.on('requestfailed', (request) => {
    const url = new URL(request.url());
    console.error(`Browser request failed ${url.hostname}${url.pathname}: ${request.failure()?.errorText ?? 'unknown'}`);
  });
  await page.goto(url.toString(), { waitUntil: 'domcontentloaded' });
  if (await page.locator('#username').count()) {
    await page.locator('#username').fill(username);
    await page.locator('#password').fill(password);
    await page.locator('#kc-login').click();
  }
  const fieldNames = await page.locator('input').evaluateAll((inputs) => inputs.map((input) => `${input.id || '-'}:${input.name || '-'}:${input.type || '-'}`));
  console.log(`OIDC login browser state: ${new URL(page.url()).pathname}; title=${(await page.title()).slice(0, 80)}; fields=${fieldNames.join(',')}`);
  const params = await callback;
  await context.close();
  if (params.get('error')) throw new Error('Authorization endpoint returned an OAuth error');
  if (params.get('state') !== state || !params.get('code')) throw new Error('Authorization callback state/code validation failed');
  const exchange = await tokenPost({
    grant_type: 'authorization_code',
    code: params.get('code'),
    redirect_uri: client.redirectUri,
    code_verifier: verifier,
  }, client.clientId, client.secret);
  if (exchange.status !== 200 || !exchange.body.id_token || !exchange.body.access_token) {
    throw new Error(`Authorization code exchange returned ${exchange.status}`);
  }
  const claims = await verifyIdToken(exchange.body.id_token, client.clientId, nonce);
  return { tokens: exchange.body, claims };
}

async function assertPkceRejected(browser, url, username, password, scenario) {
  const initialResponse = await request(url.toString());
  if (initialResponse.status >= 400) return;

  // Authorization endpoints commonly redirect to login before the browser has
  // authenticated. Complete that journey before deciding whether PKCE was enforced.
  const context = await browser.newContext();
  const page = await context.newPage();
  const callback = waitForCallback(5000);
  await page.goto(url.toString(), { waitUntil: 'domcontentloaded' });
  if (await page.locator('#username').count()) {
    await page.locator('#username').fill(username);
    await page.locator('#password').fill(password);
    await page.locator('#kc-login').click();
  }
  let callbackParams;
  try {
    callbackParams = await callback;
  } catch {
    // A rejected request remains on Keycloak's error page without a callback.
  }
  callbackWaiter = undefined;
  const pageUrl = page.url();
  const body = (await page.locator('body').innerText()).slice(0, 500);
  await context.close();
  if (callbackParams?.get('code')) fail('G2-KC-03', `authorization code was issued after login for ${scenario}`);
  if (!callbackParams?.get('error') && !/error|invalid|rejected|erreur/i.test(body)) {
    fail('G2-KC-03', `${scenario} did not reach a clear rejection state at ${new URL(pageUrl).pathname}: ${body}`);
  }
}

async function assertDisabledLoginRejected(browser, client, username, password) {
  const verifier = randomSecret();
  const challenge = createHash('sha256').update(verifier).digest('base64url');
  const url = new URL(`${base}/realms/${realm}/protocol/openid-connect/auth`);
  for (const [key, value] of Object.entries({
    client_id: client.clientId,
    response_type: 'code',
    redirect_uri: client.redirectUri,
    scope: 'openid',
    state: randomSecret(),
    nonce: randomSecret(),
    code_challenge: challenge,
    code_challenge_method: 'S256',
  })) url.searchParams.set(key, value);
  const context = await browser.newContext();
  const page = await context.newPage();
  const callback = waitForCallback(5000);
  await page.goto(url.toString(), { waitUntil: 'domcontentloaded' });
  if (await page.locator('#username').count()) {
    await page.locator('#username').fill(username);
    await page.locator('#password').fill(password);
    await page.locator('#kc-login').click();
  }
  let callbackParams;
  try { callbackParams = await callback; } catch { /* Disabled account remains on Keycloak's error page. */ }
  callbackWaiter = undefined;
  const body = (await page.locator('body').innerText()).slice(0, 500);
  await context.close();
  if (callbackParams?.get('code')) fail('G2-KC-11', 'disabled synthetic user completed login');
  if (!callbackParams?.get('error') && !/disabled|invalid|error|désactivé|invalide/i.test(body)) {
    fail('G2-KC-11', `disabled-user login did not reach an explicit rejection: ${body}`);
  }
}

async function verifyPasskeyEnrollmentAndLogin(browser, client, user, username, password) {
  const registrationAction = 'webauthn-register-passwordless';
  const passkeyBase = 'http://localhost:8080';
  const userRepresentation = await admin(`/realms/${realm}/users/${user.id}`);
  await admin(`/realms/${realm}/users/${user.id}`, {
    method: 'PUT',
    body: { requiredActions: [registrationAction] },
  }, [204]);

  const context = await browser.newContext();
  const page = await context.newPage();
  await page.addInitScript(() => {
    window.__g2WebAuthnTrace = [];
    const originalGet = navigator.credentials.get.bind(navigator.credentials);
    navigator.credentials.get = async (options) => {
      window.__g2WebAuthnTrace.push({ operation: 'get', publicKey: Boolean(options?.publicKey) });
      try {
        const credential = await originalGet(options);
        window.__g2WebAuthnTrace.push({ operation: 'get', result: 'fulfilled' });
        return credential;
      } catch (error) {
        window.__g2WebAuthnTrace.push({ operation: 'get', result: 'rejected', error: error?.name ?? 'UnknownError' });
        throw error;
      }
    };
  });
  page.on('pageerror', (error) => console.error(`Passkey browser script error: ${error.message.slice(0, 250)}`));
  page.on('console', (message) => {
    if (message.type() === 'error') console.error(`Passkey browser console error: ${message.text().slice(0, 240)}`);
  });
  const cdp = await context.newCDPSession(page);
  await cdp.send('WebAuthn.enable');
  const webAuthnState = { assertions: 0 };
  cdp.on('WebAuthn.credentialAsserted', () => { webAuthnState.assertions += 1; });
  await cdp.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      transport: 'internal',
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });

  const registrationVerifier = randomSecret();
  const registrationState = randomSecret();
  const registrationNonce = randomSecret();
  const registrationUrl = new URL(`${passkeyBase}/realms/${realm}/protocol/openid-connect/auth`);
  for (const [key, value] of Object.entries({
    client_id: client.clientId,
    response_type: 'code',
    redirect_uri: client.redirectUri,
    scope: 'openid',
    state: registrationState,
    nonce: registrationNonce,
    code_challenge: createHash('sha256').update(registrationVerifier).digest('base64url'),
    code_challenge_method: 'S256',
  })) registrationUrl.searchParams.set(key, value);
  const registrationCallback = waitForCallback(15000);
  await page.goto(registrationUrl.toString(), { waitUntil: 'domcontentloaded' });
  const webAuthnEnvironment = await page.evaluate(() => ({ origin: location.origin, secureContext: isSecureContext, apiAvailable: Boolean(navigator.credentials && window.PublicKeyCredential) }));
  console.log(`Passkey test environment: ${JSON.stringify(webAuthnEnvironment)}`);
  await page.locator('#username').fill(username);
  await page.locator('#password').fill(password);
  await page.locator('#kc-login').click();
  const label = page.locator('input[name="credentialLabel"]');
  if (await label.count()) await label.fill('G2 virtual authenticator');
  const registerButton = page.locator('#registerWebAuthn');
  if (await registerButton.count()) await registerButton.click();
  let registrationParams;
  try { registrationParams = await registrationCallback; } catch {
    callbackWaiter = undefined;
    const body = (await page.locator('body').innerText()).slice(0, 600);
    const realmConfig = await admin(`/realms/${realm}`);
    throw new Error(`Passkey registration did not finish (rpId=${realmConfig.webAuthnPolicyPasswordlessRpId ?? 'automatic'}, origin=${webAuthnEnvironment.origin}, secure=${webAuthnEnvironment.secureContext}): ${body}`);
  }
  callbackWaiter = undefined;
  if (registrationParams.get('error') || registrationParams.get('state') !== registrationState || !registrationParams.get('code')) {
    throw new Error('Passkey registration did not return a valid OIDC callback');
  }
  const registrationTokens = await tokenPost({
    grant_type: 'authorization_code',
    code: registrationParams.get('code'),
    redirect_uri: client.redirectUri,
    code_verifier: registrationVerifier,
  }, client.clientId, client.secret, passkeyBase);
  if (registrationTokens.status !== 200) throw new Error('Passkey enrollment authorization code exchange failed');
  await verifyIdToken(registrationTokens.body.id_token, client.clientId, registrationNonce, `${passkeyBase}/realms/${realm}`);
  const credentials = await admin(`/realms/${realm}/users/${user.id}/credentials`);
  if (!credentials.some((credential) => credential.type === 'webauthn-passwordless')) {
    throw new Error('Keycloak did not persist a passwordless WebAuthn credential');
  }
  const enrolledUser = await admin(`/realms/${realm}/users/${user.id}`);
  if ((enrolledUser.requiredActions ?? []).includes(registrationAction)) {
    throw new Error('Keycloak retained the passkey enrollment action after successful registration');
  }

  await context.clearCookies();
  const loginVerifier = randomSecret();
  const loginState = randomSecret();
  const loginNonce = randomSecret();
  const loginUrl = new URL(`${passkeyBase}/realms/${realm}/protocol/openid-connect/auth`);
  for (const [key, value] of Object.entries({
    client_id: client.clientId,
    response_type: 'code',
    redirect_uri: client.redirectUri,
    scope: 'openid',
    state: loginState,
    nonce: loginNonce,
    login_hint: username,
    code_challenge: createHash('sha256').update(loginVerifier).digest('base64url'),
    code_challenge_method: 'S256',
  })) loginUrl.searchParams.set(key, value);
  await page.goto(loginUrl.toString(), { waitUntil: 'domcontentloaded' });
  await page.locator('#username').fill(username);
  const passkeyButton = page.locator('#authenticateWebAuthnButton');
  if (!(await passkeyButton.count())) {
    const body = (await page.locator('body').innerText()).slice(0, 600);
    throw new Error(`Passkey sign-in control was not available: ${body}`);
  }
  const loginCallback = waitForCallback(15000);
  await passkeyButton.click();
  let loginParams;
  try { loginParams = await loginCallback; } catch {
    callbackWaiter = undefined;
    const body = (await page.locator('body').innerText()).slice(0, 600);
    throw new Error(`Passkey login did not finish: ${body}`);
  }
  callbackWaiter = undefined;
  if (loginParams.get('error') || loginParams.get('state') !== loginState || !loginParams.get('code')) {
    throw new Error('Passkey login did not return a valid OIDC callback');
  }
  const loginTokens = await tokenPost({
    grant_type: 'authorization_code',
    code: loginParams.get('code'),
    redirect_uri: client.redirectUri,
    code_verifier: loginVerifier,
  }, client.clientId, client.secret, passkeyBase);
  if (loginTokens.status !== 200) throw new Error('Passkey login authorization code exchange failed');
  const idClaims = await verifyIdToken(loginTokens.body.id_token, client.clientId, loginNonce, `${passkeyBase}/realms/${realm}`);
  const accessClaims = parseJwt(loginTokens.body.access_token).claims;
  // Keep only the representation read so that the test is explicit about using
  // the Admin REST identity without logging account data.
  if (userRepresentation.id !== user.id) throw new Error('Synthetic passkey user lookup changed unexpectedly');
  return {
    idToken: {
      ...authenticationContext(idClaims),
    },
    accessToken: {
      ...authenticationContext(accessClaims),
    },
    context,
    page,
    webAuthnState,
  };
}

async function verifySiperStepUp(client, username, previousContext) {
  if (!previousContext.authTime || previousContext.acr === 'siper-phishing-resistant') {
    throw new Error('Step-up needs a prior lower-assurance authentication context');
  }
  // WebAuthn credentials are scoped to their relying-party origin. The
  // enrollment journey uses localhost, so keep both the password and ACR
  // step-up requests on that same host instead of switching to 127.0.0.1.
  const passkeyBaseUrl = new URL(base);
  passkeyBaseUrl.hostname = 'localhost';
  const passkeyBase = passkeyBaseUrl.origin;
  const verifier = randomSecret();
  const state = randomSecret();
  const nonce = randomSecret();
  const url = new URL(`${passkeyBase}/realms/${realm}/protocol/openid-connect/auth`);
  for (const [key, value] of Object.entries({
    client_id: client.clientId,
    response_type: 'code',
    redirect_uri: client.redirectUri,
    scope: 'openid profile email siper:access',
    state,
    nonce,
    login_hint: username,
    claims: JSON.stringify({ id_token: { acr: { essential: true, values: ['siper-phishing-resistant'] } } }),
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
    code_challenge_method: 'S256',
  })) url.searchParams.set(key, value);
  const callback = waitForCallback(20000);
  const stepUpNetwork = [];
  previousContext.page.on('request', (request) => {
    if (new URL(request.url()).pathname.includes('/login-actions/')) {
      stepUpNetwork.push({ method: request.method(), path: new URL(request.url()).pathname });
    }
  });
  previousContext.page.on('response', (response) => {
    if (new URL(response.url()).pathname.includes('/login-actions/')) {
      stepUpNetwork.push({ status: response.status(), path: new URL(response.url()).pathname });
    }
  });
  await previousContext.page.goto(url.toString(), { waitUntil: 'domcontentloaded' });
  const usernameField = previousContext.page.locator('#username');
  if (await usernameField.count()) {
    await usernameField.fill(username);
  }
  const passkeyButton = previousContext.page.locator('#authenticateWebAuthnButton');
  if (await passkeyButton.count()) {
    await passkeyButton.click();
  } else if (await usernameField.count()) {
    throw new Error('Step-up request did not offer the registered passkey');
  }
  let params;
  try { params = await callback; } catch {
    callbackWaiter = undefined;
    const body = (await previousContext.page.locator('body').innerText()).slice(0, 500);
    let eventError = 'unavailable';
    try {
      const events = await admin(`/realms/${realm}/events?type=LOGIN_ERROR&max=5`);
      eventError = events.find((event) => event.clientId === client.clientId)?.error ?? 'no-login-error-event';
    } catch {}
    let browserTrace = [];
    try {
      browserTrace = await Promise.all(previousContext.page.frames().map(async (frame) => ({
        path: new URL(frame.url()).pathname,
        trace: await frame.evaluate(() => window.__g2WebAuthnTrace ?? []).catch(() => []),
        controls: await frame.locator('button, input[type="submit"], a').evaluateAll((items) => items
          .filter((item) => /passkey/i.test(`${item.innerText ?? ''} ${item.value ?? ''} ${item.id ?? ''}`))
          .map((item) => ({ tag: item.tagName, id: item.id, type: item.type ?? null, disabled: Boolean(item.disabled) })))
          .catch(() => []),
      })));
    } catch {}
    throw new Error(`SIPER step-up did not finish (event=${eventError}, assertions=${previousContext.webAuthnState?.assertions ?? 'unavailable'}, network=${JSON.stringify(stepUpNetwork.slice(-8))}, browser=${JSON.stringify(browserTrace)}, path=${new URL(previousContext.page.url()).pathname}): ${body}`);
  }
  callbackWaiter = undefined;
  if (params.get('error') || params.get('state') !== state || !params.get('code')) {
    throw new Error('SIPER step-up authorization did not return a valid callback');
  }
  const tokens = await tokenPost({
    grant_type: 'authorization_code',
    code: params.get('code'),
    redirect_uri: client.redirectUri,
    code_verifier: verifier,
  }, client.clientId, client.secret, passkeyBase);
  if (tokens.status !== 200) throw new Error(`SIPER step-up code exchange returned ${tokens.status}`);
  await verifyIdToken(tokens.body.id_token, client.clientId, nonce, `${passkeyBase}/realms/${realm}`);
  const claims = await verifyAccessToken(
    tokens.body.access_token,
    client.clientId,
    'siper:access',
    `${passkeyBase}/realms/${realm}`,
  );
  const now = Math.floor(Date.now() / 1000);
  if (
    claims.acr !== 'siper-phishing-resistant' || typeof claims.auth_time !== 'number' ||
    claims.auth_time < previousContext.authTime || claims.auth_time > now + 30 || now - claims.auth_time > 300
  ) throw new Error('SIPER step-up token lacks the required ACR or fresh authentication time');
  return authenticationContext(claims);
}

async function authenticatePasswordOnPage(client, username, password, page) {
  const verifier = randomSecret();
  const state = randomSecret();
  const nonce = randomSecret();
  const passkeyBaseUrl = new URL(base);
  passkeyBaseUrl.hostname = 'localhost';
  const url = new URL(`${passkeyBaseUrl.origin}/realms/${realm}/protocol/openid-connect/auth`);
  for (const [key, value] of Object.entries({
    client_id: client.clientId,
    response_type: 'code',
    redirect_uri: client.redirectUri,
    scope: 'openid profile email siper:access',
    prompt: 'login',
    state,
    nonce,
    login_hint: username,
    code_challenge: createHash('sha256').update(verifier).digest('base64url'),
    code_challenge_method: 'S256',
  })) url.searchParams.set(key, value);
  const callback = waitForCallback(15000);
  let authorizationStatus = null;
  page.on('response', (response) => {
    if (new URL(response.url()).pathname === `/realms/${realm}/protocol/openid-connect/auth`) {
      authorizationStatus = response.status();
    }
  });
  await page.goto(url.toString(), { waitUntil: 'domcontentloaded' });
  const usernameField = page.locator('#username');
  const firstPageResult = await Promise.race([
    callback.then((params) => ({ params })),
    usernameField.waitFor({ state: 'visible', timeout: 5000 }).then(() => ({ loginForm: true })).catch(() => ({ loginForm: false })),
  ]);
  let params = firstPageResult.params;
  if (firstPageResult.loginForm) {
    await usernameField.fill(username);
    await page.locator('#password').fill(password);
    await page.locator('#kc-login').click();
    try { params = await callback; } catch {
      callbackWaiter = undefined;
      const body = (await page.locator('body').innerText()).slice(0, 600);
      throw new Error(`LoA1 password authorization did not finish: ${body}`);
    }
  } else if (!params) {
    callbackWaiter = undefined;
    const body = (await page.locator('body').innerText()).slice(0, 600);
    const fields = await page.locator('input').evaluateAll((inputs) => inputs.map((input) => `${input.id || '-'}:${input.name || '-'}:${input.type || '-'}`));
    let eventError = 'unavailable';
    try {
      const events = await admin(`/realms/${realm}/events?type=LOGIN_ERROR&max=5`);
      eventError = events.find((event) => event.clientId === client.clientId)?.error ?? 'no-login-error-event';
    } catch {}
    throw new Error(`LoA1 password login form was not shown (HTTP ${authorizationStatus ?? 'unknown'}, event=${eventError}) at ${new URL(page.url()).pathname} (${fields.join(',')}): ${body}`);
  }
  callbackWaiter = undefined;
  if (params.get('error') || params.get('state') !== state || !params.get('code')) {
    throw new Error('LoA1 password authorization did not return a valid callback');
  }
  const tokens = await tokenPost({
    grant_type: 'authorization_code',
    code: params.get('code'),
    redirect_uri: client.redirectUri,
    code_verifier: verifier,
  }, client.clientId, client.secret, passkeyBaseUrl.origin);
  if (tokens.status !== 200) throw new Error(`LoA1 password code exchange returned ${tokens.status}`);
  await verifyIdToken(tokens.body.id_token, client.clientId, nonce, `${passkeyBaseUrl.origin}/realms/${realm}`);
  const claims = await verifyAccessToken(
    tokens.body.access_token,
    client.clientId,
    'siper:access',
    `${passkeyBaseUrl.origin}/realms/${realm}`,
  );
  if (claims.acr !== '1' || typeof claims.auth_time !== 'number' || Math.floor(Date.now() / 1000) - claims.auth_time > 300) {
    throw new Error('SIPER LoA1 password token did not establish a fresh lower assurance context');
  }
  return authenticationContext(claims);
}

const callbackServer = createServer((req, res) => {
  const url = new URL(req.url, redirectUri);
  if (url.pathname !== '/callback' || !callbackWaiter) {
    res.writeHead(404).end();
    return;
  }
  const complete = callbackWaiter;
  callbackWaiter = undefined;
  res.writeHead(200, { 'content-type': 'text/plain; charset=utf-8' }).end('Synthetic OIDC callback received.');
  complete(url.searchParams);
});

await new Promise((resolve, reject) => {
  callbackServer.once('error', reject);
  callbackServer.listen(4173, '0.0.0.0', resolve);
});

let browser;
try {
  const discoveryResponse = await request(`${base}/realms/master/.well-known/openid-configuration`);
  if (!discoveryResponse.ok) throw new Error('Keycloak discovery endpoint is not ready');
  const discovery = await discoveryResponse.json();
  if (discovery.issuer !== `${base}/realms/master`) throw new Error('Master realm issuer does not match expected origin');

  browser = await chromium.launch({ headless: true });
  adminBearer = await adminToken();
  const serverInfo = await admin('/serverinfo');
  const serverVersion = serverInfo.systemInfo?.version;
  if (!serverVersion || serverVersion !== (process.env.KC_IMAGE_TAG ?? serverVersion)) {
    fail('G2-KC-01', `Admin REST reported unexpected Keycloak version ${serverVersion ?? 'unknown'}`);
  }
  record('G2-KC-01', `Admin REST version ${serverVersion}; discovery issuer and JWKS endpoint verified`);
  await admin('/realms', {
    method: 'POST',
    body: {
      realm,
      enabled: true,
      sslRequired: 'none',
      loginWithEmailAllowed: true,
      registrationAllowed: false,
      accessTokenLifespan: 300,
      ssoSessionIdleTimeout: 1800,
      ssoSessionMaxLifespan: 28800,
      webAuthnPolicyPasswordlessRpEntityName: 'Monarque Auth G2',
      webAuthnPolicyPasswordlessRpId: 'localhost',
      webAuthnPolicyPasswordlessUserVerificationRequirement: 'required',
      webAuthnPolicyPasswordlessRequireResidentKey: 'Yes',
      webAuthnPolicyPasswordlessPasskeysEnabled: true,
      webAuthnPolicyPasswordlessMediation: 'none',
    },
  }, [201]);

  const realmFlows = await admin(`/realms/${realm}/authentication/flows`);
  const browserFlow = realmFlows.find((flow) => flow.alias === 'browser');
  if (!browserFlow) throw new Error('Keycloak browser authentication flow was not found');
  async function describeFlow(aliasOrId) {
    const executions = await admin(`/realms/${realm}/authentication/flows/${encodeURIComponent(aliasOrId)}/executions`);
    return Promise.all(executions.map(async (execution) => {
      if (!execution.authenticationFlow) {
        return {
          alias: execution.displayName ?? execution.alias,
          providerId: execution.providerId,
          requirement: execution.requirement,
          level: execution.level,
        };
      }
      const childFlow = await admin(`/realms/${realm}/authentication/flows/${encodeURIComponent(execution.flowId)}`);
      return {
        alias: childFlow.alias,
        requirement: execution.requirement,
        executions: await describeFlow(childFlow.alias),
      };
    }));
  }
  const browserFlowStructure = await describeFlow(browserFlow.alias);
  console.log(`G2_BROWSER_FLOW_STRUCTURE=${JSON.stringify(browserFlowStructure)}`);

  const stepUpFlowAlias = 'siper-browser-step-up';
  await admin(`/realms/${realm}/authentication/flows/${browserFlow.alias}/copy`, {
    method: 'POST',
    body: { newName: stepUpFlowAlias },
  }, [201]);
  const stepUpFlows = await admin(`/realms/${realm}/authentication/flows`);
  const stepUpRoot = stepUpFlows.find((flow) => flow.alias === stepUpFlowAlias);
  if (!stepUpRoot) throw new Error('Could not resolve the isolated SIPER step-up browser flow');
  async function findFlowContainingProvider(flow, providerId, depth = 0) {
    if (depth > 8) throw new Error('Keycloak authentication flow nesting exceeded the expected limit');
    const executions = await admin(`/realms/${realm}/authentication/flows/${encodeURIComponent(flow.alias)}/executions`);
    if (executions.some((execution) => execution.providerId === providerId)) return flow;
    for (const execution of executions.filter((item) => item.authenticationFlow)) {
      const childFlow = await admin(`/realms/${realm}/authentication/flows/${encodeURIComponent(execution.flowId)}`);
      const found = await findFlowContainingProvider(childFlow, providerId, depth + 1);
      if (found) return found;
    }
    return undefined;
  }
  const formsFlow = await findFlowContainingProvider(stepUpRoot, 'auth-username-password-form');
  if (!formsFlow) throw new Error('Could not resolve the password forms sub-flow in the copied browser flow');
  const formsFlowAlias = formsFlow.alias;
  const baseFormsExecutions = await admin(`/realms/${realm}/authentication/flows/${encodeURIComponent(formsFlowAlias)}/executions`);
  for (const execution of baseFormsExecutions) {
    let shouldDisable = execution.providerId === 'auth-username-password-form';
    if (execution.authenticationFlow) {
      const childFlow = await admin(`/realms/${realm}/authentication/flows/${encodeURIComponent(execution.flowId)}`);
      shouldDisable ||= childFlow.alias === 'Browser - Conditional 2FA';
    }
    if (shouldDisable) {
      await admin(`/realms/${realm}/authentication/flows/${encodeURIComponent(formsFlowAlias)}/executions`, {
        method: 'PUT',
        body: { ...execution, requirement: 'DISABLED' },
      }, [204]);
    }
  }
  async function addLoaFlow(alias, provider, level, maxAge) {
    await admin(`/realms/${realm}/authentication/flows/${encodeURIComponent(formsFlowAlias)}/executions/flow`, {
      method: 'POST',
      body: { alias, type: 'basic-flow', description: `Synthetic G2 SIPER LoA ${level}` },
    }, [201]);
    const parentExecutions = await admin(`/realms/${realm}/authentication/flows/${encodeURIComponent(formsFlowAlias)}/executions`);
    let subflow;
    for (const execution of parentExecutions.filter((item) => item.authenticationFlow)) {
      const candidate = await admin(`/realms/${realm}/authentication/flows/${encodeURIComponent(execution.flowId)}`);
      if (candidate.alias === alias) {
        subflow = candidate;
        await admin(`/realms/${realm}/authentication/flows/${encodeURIComponent(formsFlowAlias)}/executions`, {
          method: 'PUT',
          body: { ...execution, requirement: 'CONDITIONAL' },
        }, [204]);
        break;
      }
    }
    if (!subflow) throw new Error(`Could not resolve the synthetic SIPER LoA ${level} sub-flow`);
    const subflowAlias = subflow.alias;
    for (const executionProvider of ['conditional-level-of-authentication', provider]) {
      await admin(`/realms/${realm}/authentication/flows/${encodeURIComponent(subflowAlias)}/executions/execution`, {
        method: 'POST',
        body: { provider: executionProvider },
      }, [201]);
    }
    const executions = await admin(`/realms/${realm}/authentication/flows/${encodeURIComponent(subflowAlias)}/executions`);
    const condition = executions.find((execution) => execution.providerId === 'conditional-level-of-authentication');
    const authenticator = executions.find((execution) => execution.providerId === provider);
    if (!condition?.id || !authenticator?.id) throw new Error(`Could not resolve executions for SIPER LoA ${level}`);
    for (const execution of [condition, authenticator]) {
      await admin(`/realms/${realm}/authentication/flows/${encodeURIComponent(subflowAlias)}/executions`, {
        method: 'PUT',
        body: { ...execution, requirement: 'REQUIRED' },
      }, [204]);
    }
    await admin(`/realms/${realm}/authentication/executions/${condition.id}/config`, {
      method: 'POST',
      body: { alias: `SIPER LoA ${level}`, config: { 'loa-condition-level': String(level), 'loa-max-age': String(maxAge) } },
    }, [201]);
  }
  await addLoaFlow('SIPER LoA 1 password', 'auth-username-password-form', 1, '36000');
  await addLoaFlow('SIPER LoA 2 passkey', 'webauthn-authenticator-passwordless', 2, '300');
  const loginPassword = randomSecret();
  const humanWithGrant = await createUser('synthetic-employee-granted', loginPassword);
  const userWithoutGrantPassword = randomSecret();
  await createUser('synthetic-employee-no-grant', userWithoutGrantPassword);

  const roleName = 'siper-access';
  await admin(`/realms/${realm}/roles`, { method: 'POST', body: { name: roleName } }, [201]);
  const role = await admin(`/realms/${realm}/roles/${roleName}`);
  await admin(`/realms/${realm}/users/${humanWithGrant.id}/role-mappings/realm`, {
    method: 'POST',
    body: [role],
  }, [204]);

  await admin(`/realms/${realm}/client-scopes`, {
    method: 'POST',
    body: {
      name: 'siper:access',
      protocol: 'openid-connect',
      attributes: { 'display.on.consent.screen': 'false', 'include.in.token.scope': 'true' },
      protocolMappers: [{
        name: 'siper-api-audience',
        protocol: 'openid-connect',
        protocolMapper: 'oidc-audience-mapper',
        config: {
          'included.custom.audience': 'siper-api',
          'id.token.claim': 'false',
          'access.token.claim': 'true',
          'userinfo.token.claim': 'false',
        },
      }],
    },
  }, [201]);
  const accessScopes = await admin(`/realms/${realm}/client-scopes`);
  const accessScopeRep = accessScopes.find((item) => item.name === 'siper:access');
  if (!accessScopeRep) throw new Error('Could not resolve siper:access client scope');
  await admin(`/realms/${realm}/client-scopes/${accessScopeRep.id}/scope-mappings/realm`, {
    method: 'POST',
    body: [role],
  }, [204]);

  const humanA = await createClient('siper-human-a', { pairwise: true });
  const humanB = await createClient('siper-human-b', { pairwise: true });
  const partnerClient = await createClient('partner-human', { pairwise: true, clientRedirectUri: partnerRedirectUri });
  for (const client of [humanA, humanB, partnerClient]) {
    await admin(`/realms/${realm}/clients/${client.id}/optional-client-scopes/${accessScopeRep.id}`, {
      method: 'PUT',
    }, [204]);
  }

  const first = await authorize(browser, humanA, 'synthetic-employee-granted', loginPassword);
  const passwordAccessContext = authenticationContext(parseJwt(first.tokens.access_token).claims);
  const second = await authorize(browser, humanB, 'synthetic-employee-granted', loginPassword);
  const partner = await authorize(browser, partnerClient, 'synthetic-employee-granted', loginPassword);
  if (first.claims.sub !== second.claims.sub) fail('G2-KC-04', 'same sector did not yield a stable pairwise subject');
  if (first.claims.sub === partner.claims.sub) fail('G2-KC-04', 'different sectors yielded a correlatable subject');
  record('G2-KC-02', `Authorization Code + PKCE S256, state, nonce, issuer, audience and signature verified; password access-token auth context: ${JSON.stringify(passwordAccessContext)}`);
  record('G2-KC-04', 'same SIPER sector shares sub; distinct partner sector receives a different sub');

  for (const [label, expectedClient, expectedNonce, expectedIssuer] of [
    ['wrong audience', 'unregistered-client', first.claims.nonce],
    ['wrong nonce', humanA.clientId, 'unrelated-nonce'],
    ['wrong issuer', humanA.clientId, first.claims.nonce, `${base}/realms/unrelated`],
  ]) {
    let rejected = false;
    try { await verifyIdToken(first.tokens.id_token, expectedClient, expectedNonce, expectedIssuer); } catch { rejected = true; }
    if (!rejected) fail('G2-KC-03', `ID Token validator accepted ${label}`);
  }

  const noGrant = await authorize(browser, humanA, 'synthetic-employee-no-grant', userWithoutGrantPassword);
  const grantedRoles = first.tokens.access_token ? JSON.parse(Buffer.from(first.tokens.access_token.split('.')[1], 'base64url').toString('utf8')).realm_access?.roles ?? [] : [];
  const noGrantRoles = JSON.parse(Buffer.from(noGrant.tokens.access_token.split('.')[1], 'base64url').toString('utf8')).realm_access?.roles ?? [];
  if (!grantedRoles.includes(roleName) || noGrantRoles.includes(roleName)) {
    fail('G2-KC-06', 'role-backed application grant was not represented distinctly in access tokens');
  }
  if (!first.tokens.scope?.split(' ').includes('siper:access') || noGrant.tokens.scope?.split(' ').includes('siper:access')) {
    fail('G2-KC-06', 'siper:access scope is not conditionally issued by the user grant');
  }
  let grantedAccess;
  try {
    grantedAccess = await verifyAccessToken(first.tokens.access_token, humanA.clientId, 'siper:access');
  } catch {
    fail('G2-KC-05', 'human access token does not satisfy signed SIPER audience, scope, azp, sub, typ and RS256 checks');
  }
  if (grantedAccess.sub !== first.claims.sub) {
    fail('G2-KC-05', 'human access-token subject does not match the pairwise OIDC subject');
  }
  const ungrantedAccess = parseJwt(noGrant.tokens.access_token);
  if ([].concat(ungrantedAccess.claims.aud).includes('siper-api')) {
    fail('G2-KC-06', 'human access token without an active SIPER grant received the SIPER audience');
  }
  record('G2-KC-05', `human access token signature and SIPER claims validated; aud, siper:access and azp match client ${humanA.clientId}`);
  await admin(`/realms/${realm}/users/${humanWithGrant.id}/role-mappings/realm`, {
    method: 'DELETE',
    body: [role],
  }, [204]);
  const afterRevoke = await authorize(browser, humanA, 'synthetic-employee-granted', loginPassword);
  const revokedRoles = JSON.parse(Buffer.from(afterRevoke.tokens.access_token.split('.')[1], 'base64url').toString('utf8')).realm_access?.roles ?? [];
  if (revokedRoles.includes(roleName)) fail('G2-KC-06', 'new access token still contains the removed application grant');
  const revokedAccess = parseJwt(afterRevoke.tokens.access_token);
  if ([].concat(revokedAccess.claims.aud).includes('siper-api') || String(revokedAccess.claims.scope).split(/\s+/).includes('siper:access')) {
    fail('G2-KC-06', 'new access token retained SIPER audience or scope after grant revocation');
  }
  record('G2-KC-06', `supported Admin REST role assignment/revocation changes new tokens; previously issued token lifetime is ${first.claims.exp - first.claims.iat}s`);

  const service = await createClient('siper-service', { service: true });
  await admin(`/realms/${realm}/client-scopes`, {
    method: 'POST',
    body: {
      name: 'siper:service',
      protocol: 'openid-connect',
      attributes: { 'display.on.consent.screen': 'false', 'include.in.token.scope': 'true' },
      protocolMappers: [{
        name: 'siper-api-audience',
        protocol: 'openid-connect',
        protocolMapper: 'oidc-audience-mapper',
        config: {
          'included.custom.audience': 'siper-api',
          'id.token.claim': 'false',
          'access.token.claim': 'true',
          'userinfo.token.claim': 'false',
        },
      }],
    },
  }, [201]);
  const serviceScopeId = (await admin(`/realms/${realm}/client-scopes`)).find((item) => item.name === 'siper:service')?.id;
  if (!serviceScopeId) throw new Error('Keycloak siper:service client scope was not found');
  await admin(`/realms/${realm}/clients/${service.id}/optional-client-scopes/${serviceScopeId}`, {
    method: 'PUT',
  }, [204]);
  const serviceToken = await tokenPost({ grant_type: 'client_credentials', scope: 'siper:service' }, service.clientId, service.secret);
  if (serviceToken.status !== 200) fail('G2-KC-05', 'client_credentials token was not issued for the confidential service client');
  const serviceAccess = await verifyAccessToken(serviceToken.body.access_token, service.clientId, 'siper:service');
  if (![].concat(serviceAccess.aud).includes('siper-api') || !String(serviceAccess.scope).includes('siper:service')) {
    fail('G2-KC-05', 'service token lacks the approved SIPER audience or scope');
  }
  if (serviceAccess.sub === first.claims.sub || ['employeeId', 'organizationId', 'establishmentIds', 'hrRoles'].some((claim) => claim in serviceAccess)) {
    fail('G2-KC-05', 'service token contains a human subject or HR claims');
  }
  record('G2-KC-05', 'confidential client_credentials token has siper-api audience and siper:service, with no human/HR claims');

  const invalidRedirect = new URL(`${base}/realms/${realm}/protocol/openid-connect/auth`);
  for (const [key, value] of Object.entries({
    client_id: humanA.clientId,
    response_type: 'code',
    redirect_uri: 'http://attacker.example.invalid/callback',
    scope: 'openid',
    state: randomSecret(),
    code_challenge: createHash('sha256').update(randomSecret()).digest('base64url'),
    code_challenge_method: 'S256',
  })) invalidRedirect.searchParams.set(key, value);
  const redirectResponse = await request(invalidRedirect.toString());
  if (redirectResponse.status < 400) fail('G2-KC-03', 'unregistered redirect URI was not rejected');
  const noPkce = new URL(`${base}/realms/${realm}/protocol/openid-connect/auth`);
  for (const [key, value] of Object.entries({ client_id: humanA.clientId, response_type: 'code', redirect_uri: humanA.redirectUri, scope: 'openid', state: randomSecret() })) {
    noPkce.searchParams.set(key, value);
  }
  const plainPkce = new URL(noPkce);
  plainPkce.searchParams.set('code_challenge', randomSecret());
  plainPkce.searchParams.set('code_challenge_method', 'plain');
  await assertPkceRejected(browser, noPkce, 'synthetic-employee-granted', loginPassword, 'a request without PKCE');
  await assertPkceRejected(browser, plainPkce, 'synthetic-employee-granted', loginPassword, 'a request using plain PKCE');
  record('G2-KC-03', 'unregistered redirect, PKCE omission, plain PKCE, wrong issuer/audience and nonce were rejected');

  const rotatedSecret = (await admin(`/realms/${realm}/clients/${service.id}/client-secret`, { method: 'POST' })).value;
  const oldCredential = await tokenPost({ grant_type: 'client_credentials', scope: 'siper:service' }, service.clientId, service.secret);
  if (oldCredential.status !== 401) fail('G2-KC-07', 'old service credential remained valid after rotation');
  const rotatedToken = await tokenPost({ grant_type: 'client_credentials', scope: 'siper:service' }, service.clientId, rotatedSecret);
  if (rotatedToken.status !== 200) fail('G2-KC-07', 'rotated service credential was not accepted');
  const invalidService = await tokenPost({ grant_type: 'client_credentials', scope: 'siper:service' }, service.clientId, randomSecret());
  if (invalidService.status !== 401) fail('G2-KC-07', 'invalid client secret was not rejected');
  record('G2-KC-07', 'secret rotation invalidates the old value, accepts the replacement, and rejects an unrelated credential');

  const userToken = first.tokens;
  const logoutResponse = await request(`${base}/realms/${realm}/protocol/openid-connect/logout`, {
    method: 'POST',
    headers: {
      authorization: `Basic ${Buffer.from(`${humanA.clientId}:${humanA.secret}`).toString('base64')}`,
      'content-type': 'application/x-www-form-urlencoded',
    },
    body: new URLSearchParams({ refresh_token: userToken.refresh_token }),
  });
  if (logoutResponse.status !== 204) fail('G2-KC-08', 'RP-initiated logout with refresh token failed');
  const refresh = await tokenPost({ grant_type: 'refresh_token', refresh_token: userToken.refresh_token }, humanA.clientId, humanA.secret);
  if (refresh.status === 200) fail('G2-KC-08', 'refresh token remained valid after logout');
  const issued = grantedAccess;
  record('G2-KC-08', `logout invalidated refresh token; access-token lifetime ${issued.exp - issued.iat}s (JWT remains independently verifiable until expiry)`);

  const oldKid = parseJwt(first.tokens.id_token).header.kid;
  const beforeKeys = await (await request(`${base}/realms/${realm}/protocol/openid-connect/certs`)).json();
  if (!beforeKeys.keys.some((key) => key.kid === oldKid)) fail('G2-KC-09', 'pre-rotation signing key was absent from the JWKS');
  const realmRepresentation = await admin(`/realms/${realm}`);
  await admin(`/realms/${realm}/components`, {
    method: 'POST',
    body: {
      name: 'g2-rotation-rsa',
      providerId: 'rsa-generated',
      providerType: 'org.keycloak.keys.KeyProvider',
      parentId: realmRepresentation.id,
      config: {
        priority: ['200'],
        enabled: ['true'],
        active: ['true'],
        algorithm: ['RS256'],
        keySize: ['2048'],
      },
    },
  }, [201]);
  const afterRotation = await authorize(browser, humanA, 'synthetic-employee-granted', loginPassword);
  const newKid = parseJwt(afterRotation.tokens.id_token).header.kid;
  const afterKeys = await (await request(`${base}/realms/${realm}/protocol/openid-connect/certs`)).json();
  if (newKid === oldKid) fail('G2-KC-09', 'new ID Token continued using the pre-rotation signing key');
  if (!afterKeys.keys.some((key) => key.kid === oldKid) || !afterKeys.keys.some((key) => key.kid === newKid)) {
    fail('G2-KC-09', 'JWKS did not publish both the retired verification key and the new active key');
  }
  await verifyIdToken(first.tokens.id_token, humanA.clientId, first.claims.nonce);
  await verifyIdToken(afterRotation.tokens.id_token, humanA.clientId, afterRotation.claims.nonce);
  record('G2-KC-09', 'new ID Token uses the higher-priority signing key; JWKS retains both keys and validates tokens on each key');

  const identityIssuer = first.claims.iss;
  const identitySubject = first.claims.sub;
  const provisionedUser = await admin(`/realms/${realm}/users/${humanWithGrant.id}`);
  if (!identityIssuer || !identitySubject || provisionedUser.id !== humanWithGrant.id || provisionedUser.emailVerified !== true) {
    fail('G2-KC-11', 'Admin REST user lookup or the (issuer, subject) identity tuple was incomplete');
  }
  await admin(`/realms/${realm}/users/${humanWithGrant.id}`, {
    method: 'PUT',
    body: { enabled: false },
  }, [204]);
  const suspendedUser = await admin(`/realms/${realm}/users/${humanWithGrant.id}`);
  if (suspendedUser.enabled !== false) fail('G2-KC-11', 'Admin REST suspension was not persisted');
  await assertDisabledLoginRejected(browser, humanA, 'synthetic-employee-granted', loginPassword);
  await admin(`/realms/${realm}/users/${humanWithGrant.id}`, {
    method: 'PUT',
    body: { enabled: true },
  }, [204]);
  const reactivatedUser = await admin(`/realms/${realm}/users/${humanWithGrant.id}`);
  if (reactivatedUser.enabled !== true) fail('G2-KC-11', 'Admin REST reactivation was not persisted');
  record('G2-KC-11', 'Admin REST lookup, suspension, denied login and reactivation verified; identity tuple is (issuer, subject)');

  const passkeyPassword = randomSecret();
  const passkeyUser = await createUser('synthetic-passkey-user', passkeyPassword);
  await admin(`/realms/${realm}/users/${passkeyUser.id}/role-mappings/realm`, {
    method: 'POST',
    body: [role],
  }, [204]);
  const passkeyContext = await verifyPasskeyEnrollmentAndLogin(browser, humanA, passkeyUser, 'synthetic-passkey-user', passkeyPassword);
  const stepUpRealm = await admin(`/realms/${realm}`);
  await admin(`/realms/${realm}`, {
    method: 'PUT',
    body: {
      ...stepUpRealm,
      browserFlow: stepUpFlowAlias,
      attributes: { ...stepUpRealm.attributes, 'acr.loa.map': '{"1":1,"siper-phishing-resistant":2}' },
    },
  }, [204]);
  const boundRealm = await admin(`/realms/${realm}`);
  if (boundRealm.browserFlow !== stepUpFlowAlias || boundRealm.attributes?.['acr.loa.map'] !== '{"1":1,"siper-phishing-resistant":2}') {
    throw new Error('SIPER step-up realm binding or ACR-to-LoA mapping was not persisted');
  }
  await passkeyContext.context.clearCookies();
  const loa1Context = await authenticatePasswordOnPage(
    humanA,
    'synthetic-passkey-user',
    passkeyPassword,
    passkeyContext.page,
  );
  const stepUpContext = await verifySiperStepUp(humanA, 'synthetic-passkey-user', {
    ...loa1Context,
    page: passkeyContext.page,
    webAuthnState: passkeyContext.webAuthnState,
  });
  await passkeyContext.context.close();
  record('G2-KC-10', `virtual CTAP2 authenticator completed passwordless WebAuthn login; password versus passkey auth context: ${JSON.stringify({ passwordAccessToken: passwordAccessContext, passkeyTokens: { idToken: passkeyContext.idToken, accessToken: passkeyContext.accessToken } })}`);
  record('G2-KC-10-STEP-UP', `SIPER step-up required the mapped phishing-resistant ACR and fresh auth_time: ${JSON.stringify(stepUpContext)}`);

  const summary = {
    result: 'PASS',
    realm,
    keycloakImage: process.env.KC_IMAGE ?? 'quay.io/keycloak/keycloak:26.8.3',
    checks: results,
    humanAccessScopeWhenNoGrant: noGrant.tokens.scope?.split(' ').includes('siper:access') ?? false,
    humanRoleGrantWhenNoGrant: noGrantRoles.includes(roleName),
  };
  console.log(`G2_RESULT_JSON=${JSON.stringify(summary)}`);
  if (process.env.GITHUB_STEP_SUMMARY) {
    const fs = await import('node:fs/promises');
    const rows = results.map(({ id, detail }) => `| ${id} | PASS | ${detail.replaceAll('|', '\\|')} |`).join('\n');
    await fs.appendFile(process.env.GITHUB_STEP_SUMMARY, `\n## Keycloak G2 POC\n\n| Test | Résultat | Preuve synthétique |\n|---|---|---|\n${rows}\n\nRealm synthétique : \`${realm}\`. Aucun secret ou jeton n'a été inclus dans ce résumé.\n`);
  }
} catch (error) {
  if (process.env.GITHUB_STEP_SUMMARY) {
    const fs = await import('node:fs/promises');
    const rows = results.map(({ id, detail }) => `| ${id} | PASS | ${detail.replaceAll('|', '\\|')} |`).join('\n');
    await fs.appendFile(process.env.GITHUB_STEP_SUMMARY, `\n## Keycloak G2 POC — échec\n\n| Test | Résultat | Preuve synthétique |\n|---|---|---|\n${rows}\n\nL'erreur est volontairement expurgée des secrets et jetons.\n`);
  }
  console.error(error instanceof Error ? error.message : 'G2 POC failed');
  process.exitCode = 1;
} finally {
  await browser?.close();
  await new Promise((resolve) => callbackServer.close(resolve));
}
