import type { FastifyInstance, RouteOptions } from 'fastify';
import type { UserSchemaType } from '../../schemas/users/data';
import { CreateUserSchema } from '../../schemas/users/http';
import { API_ENDPOINTS } from '../../utils/constants/constants';
import { HttpMethods, HttpStatusCodes, RouteTags } from '../../utils/constants/enums';
import { registerEndpointRoutes } from '../../utils/routing-utils';
import { publishMovieEvent } from '../../utils/pubsub';

const endpoint = API_ENDPOINTS.USERS;
const tags: RouteTags[] = [RouteTags.USERS] as const;

const routes: RouteOptions[] = [
  {
    method: [HttpMethods.POST],
    url: endpoint,
    schema: { ...CreateUserSchema, tags: [...tags, RouteTags.AUTH] },
    handler: async function register(request, reply) {
      const user = request.body as UserSchemaType;

      try {
        await this.dataStore.registerUser(user);

        // Success Event
        await publishMovieEvent({
          eventType: "user.registered",
          resourceType: "user",
          resourceId: user.email || "unknown",

          actor: {
            email: user.email,
            name: user.name,
            isAuthenticated: false,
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

        console.log(`👤 New user registered: ${user.email}`);

        reply.code(HttpStatusCodes.CREATED).send({
          message: "User registered successfully",
          email: user.email
        });

      } catch (error: any) {
        await publishMovieEvent({
          eventType: "error.occurred",
          resourceType: "user",
          resourceId: user.email || "unknown",

          actor: {
            email: user.email,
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

        console.error(`Registration failed for ${user.email || 'unknown'}:`, error.message);

        throw error;
      }
    }
  } as const
];

const usersRoutes = async (fastify: FastifyInstance): Promise<void> => {
  await registerEndpointRoutes(fastify, endpoint, routes);
};

export default usersRoutes;
