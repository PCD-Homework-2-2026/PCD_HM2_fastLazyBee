// import type { FastifyInstance, RouteOptions } from 'fastify';
// import { LoginSchema } from '../../schemas/login/http';
// import type { UserSchemaType } from '../../schemas/users/data';
// import { API_ENDPOINTS } from '../../utils/constants/constants';
// import { HttpMethods, HttpStatusCodes, RouteTags } from '../../utils/constants/enums';
// import { registerEndpointRoutes } from '../../utils/routing-utils';

// const endpoint = API_ENDPOINTS.LOGIN;
// const tags: RouteTags[] = [RouteTags.AUTH] as const;

// const routes: RouteOptions[] = [
//   {
//     method: [HttpMethods.POST],
//     url: endpoint,
//     schema: { ...LoginSchema, tags },
//     handler: async function login(request, reply) {
//       const { email, password } = request.body as UserSchemaType;
//       const user = (await this.dataStore.checkUser(email, password)) as UserSchemaType;
//       const token = this.jwt.sign(user, { expiresIn: '1h' });
//       reply.code(HttpStatusCodes.OK).send({ token });
//     }
//   } as const
// ] as const;

// const authRoutes = async (fastify: FastifyInstance): Promise<void> => {
//   await registerEndpointRoutes(fastify, endpoint, routes);
// };

// export default authRoutes;

import type { FastifyInstance, RouteOptions } from 'fastify';
import { LoginSchema } from '../../schemas/login/http';
import type { UserSchemaType } from '../../schemas/users/data';
import { API_ENDPOINTS } from '../../utils/constants/constants';
import { HttpMethods, HttpStatusCodes, RouteTags } from '../../utils/constants/enums';
import { registerEndpointRoutes } from '../../utils/routing-utils';
import { publishMovieEvent } from '../../utils/pubsub';   // ← Added

const endpoint = API_ENDPOINTS.LOGIN;
const tags: RouteTags[] = [RouteTags.AUTH] as const;

const routes: RouteOptions[] = [
  {
    method: [HttpMethods.POST],
    url: endpoint,
    schema: { ...LoginSchema, tags },
    handler: async function login(request, reply) {
      const { email, password } = request.body as UserSchemaType;

      const user = (await this.dataStore.checkUser(email, password)) as UserSchemaType;

      const token = this.jwt.sign(user, { expiresIn: '1h' });

      // === Publish Login Event ===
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
      }).catch(err => {
        console.error("Failed to publish user.logged_in event:", err);
      });

      console.log(`🔐 Successful login: ${user.email}`);

      reply.code(HttpStatusCodes.OK).send({ token });
    }
  } as const
];

const authRoutes = async (fastify: FastifyInstance): Promise<void> => {
  await registerEndpointRoutes(fastify, endpoint, routes);
};

export default authRoutes;