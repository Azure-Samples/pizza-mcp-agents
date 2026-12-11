import { createHash, randomUUID } from 'node:crypto';
import { app, type HttpRequest, type InvocationContext } from '@azure/functions';
import { UserDbService } from '../user-db-service.js';
import { getUserInfo } from '../auth.js';

app.http('access-token', {
  methods: ['GET'],
  authLevel: 'anonymous',
  route: 'me/access-token',
  async handler(request: HttpRequest, context: InvocationContext) {
    try {
      const userInfo = getUserInfo(request);
      if (!userInfo) {
        return {
          status: 401,
          jsonBody: { error: 'Unauthorized' },
        };
      }

      const { userId } = userInfo;
      const hash = createHash('sha256').update(userId).digest('base64');

      const db = await UserDbService.getInstance();
      let user = await db.getUserByHash(hash);
      if (!user) {
        // Create new user with unique accessToken
        const accessToken = randomUUID();
        user = await db.createUser(hash, accessToken);
      }

      return {
        headers: { 'Cache-Control': 'no-store' },
        jsonBody: { accessToken: user.accessToken },
      };
    } catch (error) {
      context.error('Error in access-token handler', error);
      return {
        status: 500,
        jsonBody: { error: 'Internal Server Error' },
      };
    }
  },
});
