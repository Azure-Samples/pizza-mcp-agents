import assert from 'node:assert/strict';
import { afterEach, test } from 'node:test';
import { HttpRequest } from '@azure/functions';
import { getUserInfo } from '../dist/src/auth.js';

const authSettings = ['REGISTRATION_API_TRUST_SWA', 'AZURE_FUNCTIONS_ENVIRONMENT', 'WEBSITE_SITE_NAME'];
const originalSettings = authSettings.map((name) => process.env[name]);

afterEach(() => {
  for (const [index, name] of authSettings.entries()) {
    const value = originalSettings[index];
    if (value === undefined) delete process.env[name];
    else process.env[name] = value;
  }
});

const authenticated = { userId: 'local-test-user', userRoles: ['anonymous', 'authenticated'] };

function requestWithPrincipal(json) {
  const headers = json === undefined ? {} : { 'x-ms-client-principal': Buffer.from(json).toString('base64') };
  return new HttpRequest({ method: 'GET', url: 'http://localhost/api/me/access-token', headers });
}

test('a standalone Azure deployment does not trust principal data', () => {
  delete process.env.REGISTRATION_API_TRUST_SWA;
  process.env.AZURE_FUNCTIONS_ENVIRONMENT = 'Development';
  process.env.WEBSITE_SITE_NAME = 'registration-api';

  assert.equal(getUserInfo(requestWithPrincipal(JSON.stringify(authenticated))), undefined);
});

test('the linked backend accepts only a valid authenticated principal', () => {
  process.env.REGISTRATION_API_TRUST_SWA = 'true';
  process.env.AZURE_FUNCTIONS_ENVIRONMENT = 'Production';

  assert.deepEqual(getUserInfo(requestWithPrincipal(JSON.stringify(authenticated))), { userId: authenticated.userId });
  for (const invalid of [
    undefined,
    'invalid JSON',
    JSON.stringify({ ...authenticated, userId: 123 }),
    JSON.stringify({ ...authenticated, userRoles: ['anonymous'] }),
  ]) {
    assert.equal(getUserInfo(requestWithPrincipal(invalid)), undefined);
  }
});

test('the local emulator can supply an authenticated principal without Azure provisioning', () => {
  delete process.env.REGISTRATION_API_TRUST_SWA;
  delete process.env.WEBSITE_SITE_NAME;
  process.env.AZURE_FUNCTIONS_ENVIRONMENT = 'Development';

  assert.deepEqual(getUserInfo(requestWithPrincipal(JSON.stringify(authenticated))), { userId: authenticated.userId });
});
