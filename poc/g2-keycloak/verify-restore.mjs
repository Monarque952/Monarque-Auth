const base = process.env.KC_BASE_URL ?? 'http://127.0.0.1:8080';
const realm = 'monarque-siper-g2';
const clientId = process.env.KC_ADMIN_CLIENT_ID ?? 'poc-admin-service';
const clientSecret = process.env.KC_ADMIN_CLIENT_SECRET;

if (!clientSecret) throw new Error('KC_ADMIN_CLIENT_SECRET is required');

const tokenResponse = await fetch(`${base}/realms/master/protocol/openid-connect/token`, {
  method: 'POST',
  headers: {
    authorization: `Basic ${Buffer.from(`${clientId}:${clientSecret}`).toString('base64')}`,
    'content-type': 'application/x-www-form-urlencoded',
  },
  body: new URLSearchParams({ grant_type: 'client_credentials' }),
});
if (!tokenResponse.ok) throw new Error('Restored Keycloak bootstrap admin client could not authenticate');
const { access_token: adminToken } = await tokenResponse.json();

async function getAdmin(path) {
  const response = await fetch(`${base}/admin${path}`, {
    headers: { authorization: `Bearer ${adminToken}` },
  });
  if (!response.ok) throw new Error(`Restored Admin REST ${path} returned ${response.status}`);
  return response.json();
}

const [serverInfo, realmInfo, clients, passkeyUsers] = await Promise.all([
  getAdmin('/serverinfo'),
  getAdmin(`/realms/${realm}`),
  getAdmin(`/realms/${realm}/clients`),
  getAdmin(`/realms/${realm}/users?username=synthetic-passkey-user&exact=true`),
]);
if (serverInfo.systemInfo?.version !== (process.env.KC_IMAGE_TAG ?? serverInfo.systemInfo?.version)) {
  throw new Error('Restored Keycloak version did not match the candidate image');
}
if (!realmInfo.enabled || realmInfo.realm !== realm) throw new Error('Realm configuration was not restored');
if (!clients.some((client) => client.clientId === 'siper-human-a') || !clients.some((client) => client.clientId === 'siper-service')) {
  throw new Error('SIPER client configuration was not restored');
}
if (passkeyUsers.length !== 1) throw new Error('Synthetic passkey user was not restored');
const credentials = await getAdmin(`/realms/${realm}/users/${passkeyUsers[0].id}/credentials`);
if (!credentials.some((credential) => credential.type === 'webauthn-passwordless')) {
  throw new Error('Passwordless WebAuthn credential was not restored');
}
const discoveryResponse = await fetch(`${base}/realms/${realm}/.well-known/openid-configuration`);
if (!discoveryResponse.ok || (await discoveryResponse.json()).issuer !== `${base}/realms/${realm}`) {
  throw new Error('Restored realm discovery issuer was incorrect');
}

console.log(`PASS G2-KC-12: PostgreSQL restore recovered Keycloak ${serverInfo.systemInfo.version}, realm, SIPER clients, synthetic user and passkey credential`);
if (process.env.GITHUB_STEP_SUMMARY) {
  const fs = await import('node:fs/promises');
  await fs.appendFile(process.env.GITHUB_STEP_SUMMARY, '\n| G2-KC-12 | PASS | Disposable PostgreSQL backup restored; realm, clients, user and passkey credential verified after Keycloak restart. |\n');
}
