// import type { FastifyInstance, RouteOptions } from 'fastify';
// import type { MovieSchema, MovieSchemaType } from '../../../schemas/movies/data';
// import {
//   type MovieIdObjectSchemaType,
//   DeleteMovieSchema,
//   FetchMovieSchema,
//   ReplaceMovieSchema,
//   UpdateMovieSchema
// } from '../../../schemas/movies/http';
// import { API_ENDPOINTS } from '../../../utils/constants/constants';
// import {
//   HttpMediaTypes,
//   HttpMethods,
//   HttpStatusCodes,
//   RouteTags
// } from '../../../utils/constants/enums';
// import { addLinksToResource } from '../../../utils/hal-utils';
// import { acceptsHal, registerEndpointRoutes } from '../../../utils/routing-utils';

// const endpoint = API_ENDPOINTS.MOVIE;
// const tags: RouteTags[] = [RouteTags.MOVIE] as const;

// const routes: RouteOptions[] = [
//   {
//     method: [HttpMethods.GET, HttpMethods.HEAD],
//     url: endpoint,
//     schema: { ...FetchMovieSchema, tags: [...tags, RouteTags.CACHE] },
//     handler: async function fetchMovie(request, reply) {
//       const params = request.params as MovieIdObjectSchemaType;
//       const movie = (await this.dataStore.fetchMovie(params.movie_id)) as MovieSchemaType;

//       if (acceptsHal(request)) {
//         const halMovie = addLinksToResource<typeof MovieSchema>(request, movie);
//         reply
//           .code(HttpStatusCodes.OK)
//           .header('Content-Type', HttpMediaTypes.HAL_JSON)
//           .send(halMovie);
//       } else {
//         reply.code(HttpStatusCodes.OK).send(movie);
//       }
//     }
//   } as const,
//   {
//     method: HttpMethods.PUT,
//     url: endpoint,
//     schema: { ...ReplaceMovieSchema, tags },
//     handler: async function replaceMovie(request, reply) {
//       const params = request.params as MovieIdObjectSchemaType;
//       const body = request.body as MovieSchemaType;
//       await this.dataStore.replaceMovie(params.movie_id, body);
//       reply.code(HttpStatusCodes.NO_CONTENT);
//     }
//   } as const,
//   {
//     method: HttpMethods.PATCH,
//     url: endpoint,
//     schema: { ...UpdateMovieSchema, tags },
//     handler: async function updateMovie(request, reply) {
//       const params = request.params as MovieIdObjectSchemaType;
//       const body = request.body as MovieSchemaType;
//       await this.dataStore.updateMovie(params.movie_id, body);
//       reply.code(HttpStatusCodes.NO_CONTENT);
//     }
//   } as const,
//   {
//     method: HttpMethods.DELETE,
//     url: endpoint,
//     schema: { ...DeleteMovieSchema, tags },
//     handler: async function deleteMovie(request, reply) {
//       const params = request.params as MovieIdObjectSchemaType;
//       await this.dataStore.deleteMovie(params.movie_id);
//       reply.code(HttpStatusCodes.NO_CONTENT);
//     }
//   }
// ];

// const movieRoutes = async (fastify: FastifyInstance): Promise<void> => {
//   await registerEndpointRoutes(fastify, endpoint, routes);
// };

// export default movieRoutes;

import type { FastifyInstance, RouteOptions } from 'fastify';
import type { MovieSchema, MovieSchemaType } from '../../../schemas/movies/data';
import {
  type MovieIdObjectSchemaType,
  DeleteMovieSchema,
  FetchMovieSchema,
  ReplaceMovieSchema,
  UpdateMovieSchema
} from '../../../schemas/movies/http';
import { API_ENDPOINTS } from '../../../utils/constants/constants';
import {
  HttpMediaTypes,
  HttpMethods,
  HttpStatusCodes,
  RouteTags
} from '../../../utils/constants/enums';
import { addLinksToResource } from '../../../utils/hal-utils';
import { acceptsHal, registerEndpointRoutes } from '../../../utils/routing-utils';
import { UserSchemaType } from '../../../schemas/users/data';
import { publishMovieEvent } from '../../../utils/pubsub';   // ← Important

const endpoint = API_ENDPOINTS.MOVIE;
const tags: RouteTags[] = [RouteTags.MOVIE] as const;

const routes: RouteOptions[] = [
  {
    method: [HttpMethods.GET, HttpMethods.HEAD],
    url: endpoint,
    schema: { ...FetchMovieSchema, tags: [...tags, RouteTags.CACHE] },
    handler: async function fetchMovie(request, reply) {
      const params = request.params as MovieIdObjectSchemaType;
      const movie = (await this.dataStore.fetchMovie(params.movie_id)) as MovieSchemaType;

      // === Publish "movie viewed" event ===
      await publishMovieEvent({
        eventType: "movie.viewed",
        resourceType: "movie",
        resourceId: params.movie_id,
        movie: {
          title: movie.title,
          year: movie.year,
          type: movie.type
        },
        actor: request.user
          ? {
            email: (request.user as UserSchemaType).email,
            isAuthenticated: true,
            userId: (request.user as any).id
          }
          : { isAuthenticated: false },
        request: {
          method: request.method,
          path: request.url
        }
      }).catch(err => console.error("Failed to publish movie.viewed event:", err));

      // Response
      if (acceptsHal(request)) {
        const halMovie = addLinksToResource<typeof MovieSchema>(request, movie);
        reply
          .code(HttpStatusCodes.OK)
          .header('Content-Type', HttpMediaTypes.HAL_JSON)
          .send(halMovie);
      } else {
        reply.code(HttpStatusCodes.OK).send(movie);
      }
    }
  } as const,

  {
    method: HttpMethods.PUT,
    url: endpoint,
    schema: { ...ReplaceMovieSchema, tags },
    handler: async function replaceMovie(request, reply) {
      const params = request.params as MovieIdObjectSchemaType;
      const body = request.body as MovieSchemaType;

      await this.dataStore.replaceMovie(params.movie_id, body);

      // === Publish "movie replaced" event ===
      await publishMovieEvent({
        eventType: "movie.replaced",
        resourceType: "movie",
        resourceId: params.movie_id,
        movie: { title: body.title, year: body.year, type: body.type },
        actor: request.user
          ? { email: (request.user as UserSchemaType).email, isAuthenticated: true }
          : { isAuthenticated: false },
        request: { method: request.method, path: request.url }
      }).catch(err => console.error("Failed to publish movie.replaced event:", err));

      reply.code(HttpStatusCodes.NO_CONTENT);
    }
  } as const,

  {
    method: HttpMethods.PATCH,
    url: endpoint,
    schema: { ...UpdateMovieSchema, tags },
    handler: async function updateMovie(request, reply) {
      const params = request.params as MovieIdObjectSchemaType;
      const body = request.body as MovieSchemaType;

      await this.dataStore.updateMovie(params.movie_id, body);

      // === Publish "movie updated" event ===
      await publishMovieEvent({
        eventType: "movie.updated",
        resourceType: "movie",
        resourceId: params.movie_id,
        movie: { title: body.title, year: body.year, type: body.type },
        actor: request.user
          ? { email: (request.user as UserSchemaType).email, isAuthenticated: true }
          : { isAuthenticated: false },
        request: { method: request.method, path: request.url }
      }).catch(err => console.error("Failed to publish movie.updated event:", err));

      reply.code(HttpStatusCodes.NO_CONTENT);
    }
  } as const,

  {
    method: HttpMethods.DELETE,
    url: endpoint,
    schema: { ...DeleteMovieSchema, tags },
    handler: async function deleteMovie(request, reply) {
      const params = request.params as MovieIdObjectSchemaType;

      await this.dataStore.deleteMovie(params.movie_id);

      // === Publish "movie deleted" event ===
      await publishMovieEvent({
        eventType: "movie.deleted",
        resourceType: "movie",
        resourceId: params.movie_id,
        actor: request.user
          ? { email: (request.user as UserSchemaType).email, isAuthenticated: true }
          : { isAuthenticated: false },
        request: { method: request.method, path: request.url }
      }).catch(err => console.error("Failed to publish movie.deleted event:", err));

      reply.code(HttpStatusCodes.NO_CONTENT);
    }
  } as const
];

const movieRoutes = async (fastify: FastifyInstance): Promise<void> => {
  await registerEndpointRoutes(fastify, endpoint, routes);
};

export default movieRoutes;