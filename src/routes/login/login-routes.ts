import type { FastifyInstance, RouteOptions } from 'fastify';
import { LoginSchema } from '../../schemas/login/http';
import type { UserSchemaType } from '../../schemas/users/data';
import { API_ENDPOINTS } from '../../utils/constants/constants';
import { HttpMethods, HttpStatusCodes, RouteTags } from '../../utils/constants/enums';
import { registerEndpointRoutes } from '../../utils/routing-utils';
import { publishMovieEvent } from '../../utils/pubsub';

const endpoint = API_ENDPOINTS.LOGIN;
const tags: RouteTags[] = [RouteTags.AUTH] as const;

const routes: RouteOptions[] = [
  {
    method: [HttpMethods.POST],
    url: endpoint,
    schema: { ...LoginSchema, tags },
    handler: async function login(request, reply) {
      try {
        const { email, password } = request.body as UserSchemaType;

        const user = (await this.dataStore.checkUser(email, password)) as UserSchemaType;

        const token = this.jwt.sign(user, { expiresIn: '1h' });

        await publishMovieEvent({
          eventType: "user.logged_in",
          resourceType: "user",
          resourceId: user.email,

          actor: {
            email: user.email,
            name: user.name,
            isAuthenticated: true,
            userId: (user as any)._id || (user as any).id
          },

          request: {
            method: request.method,
            path: request.url
          },

          metadata: {
            source: "fast-lazy-bee-api"
          }
        });

        console.log(`Successful login: ${user.email}`);

        reply.code(HttpStatusCodes.OK).send({ token });

      } catch (error: any) {
        await publishMovieEvent({
          eventType: "error.occurred",
          resourceType: "user",
          resourceId: (request.body as any)?.email || "unknown",

          actor: {
            email: (request.body as any)?.email,
            isAuthenticated: false
          },

          request: {
            method: request.method,
            path: request.url
          },

          error: {
            message: "An error occurred"
          },

          metadata: {
            source: "fast-lazy-bee-api"
          }
        }).catch(console.error);

        console.error(`Login failed for ${(request.body as any)?.email || 'unknown'}:`, error.message);

        throw error;
      }
    }
  } as const
];

const authRoutes = async (fastify: FastifyInstance): Promise<void> => {
  await registerEndpointRoutes(fastify, endpoint, routes);
};

export default authRoutes;