import { type HttpRequest } from '@azure/functions';

export function getUserInfo(request: HttpRequest): { userId: string } | undefined {
  const isLocalEmulator = process.env.AZURE_FUNCTIONS_ENVIRONMENT === 'Development' && !process.env.WEBSITE_SITE_NAME;
  if (!isLocalEmulator && process.env.REGISTRATION_API_TRUST_SWA !== 'true') {
    return undefined;
  }

  const header = request.headers.get('x-ms-client-principal');
  if (!header) {
    return undefined;
  }

  try {
    const principal: unknown = JSON.parse(Buffer.from(header, 'base64').toString('utf8'));
    if (
      typeof principal === 'object' &&
      principal !== null &&
      'userId' in principal &&
      typeof principal.userId === 'string' &&
      principal.userId.trim() !== '' &&
      'userRoles' in principal &&
      Array.isArray(principal.userRoles) &&
      principal.userRoles.includes('authenticated')
    ) {
      return { userId: principal.userId };
    }
    return undefined;
  } catch (error) {
    if (!(error instanceof SyntaxError)) {
      throw error;
    }
    return undefined;
  }
}
