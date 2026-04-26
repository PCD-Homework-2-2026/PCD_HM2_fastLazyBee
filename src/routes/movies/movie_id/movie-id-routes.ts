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
import { publishMovieEvent } from '../../../utils/pubsub';

const endpoint = API_ENDPOINTS.MOVIE;
const tags: RouteTags[] = [RouteTags.MOVIE] as const;

const routes: RouteOptions[] = [
  {
    method: [HttpMethods.GET, HttpMethods.HEAD],
    url: endpoint,
    schema: { ...FetchMovieSchema, tags: [...tags, RouteTags.CACHE] },
    handler: async function fetchMovie(request, reply) {
      try {
        const params = request.params as MovieIdObjectSchemaType;
        const movie = (await this.dataStore.fetchMovie(params.movie_id)) as MovieSchemaType;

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
        });

        if (acceptsHal(request)) {
          const halMovie = addLinksToResource<typeof MovieSchema>(request, movie);
          reply
            .code(HttpStatusCodes.OK)
            .header('Content-Type', HttpMediaTypes.HAL_JSON)
            .send(halMovie);
        } else {
          reply.code(HttpStatusCodes.OK).send(movie);
        }

      } catch (error: any) {
        await publishMovieEvent({
          eventType: "error.occurred",
          resourceType: "movie",
          resourceId: (request.params as any)?.movie_id || "unknown",

          actor: request.user
            ? { email: (request.user as UserSchemaType).email, isAuthenticated: true }
            : { isAuthenticated: false },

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

        console.error(`Error fetching movie:`, error.message);
        throw error;
      }
    }
  } as const,

  {
    method: HttpMethods.PUT,
    url: endpoint,
    schema: { ...ReplaceMovieSchema, tags },
    handler: async function replaceMovie(request, reply) {
      try {
        const params = request.params as MovieIdObjectSchemaType;
        const body = request.body as MovieSchemaType;

        await this.dataStore.replaceMovie(params.movie_id, body);

        await publishMovieEvent({
          eventType: "movie.replaced",
          resourceType: "movie",
          resourceId: params.movie_id,
          movie: { title: body.title, year: body.year, type: body.type },
          actor: request.user
            ? { email: (request.user as UserSchemaType).email, isAuthenticated: true }
            : { isAuthenticated: false },
          request: { method: request.method, path: request.url }
        });

        reply.code(HttpStatusCodes.NO_CONTENT);
      } catch (error: any) {
        await publishMovieEvent({
          eventType: "error.occurred",
          resourceType: "movie",
          resourceId: (request.params as any)?.movie_id || "unknown",
          actor: request.user
            ? { email: (request.user as UserSchemaType).email, isAuthenticated: true }
            : { isAuthenticated: false },
          request: { method: request.method, path: request.url },
          error: { message: "An error occurred" },
          metadata: { source: "fast-lazy-bee-api" }
        }).catch(console.error);

        throw error;
      }
    }
  } as const,

  {
    method: HttpMethods.PATCH,
    url: endpoint,
    schema: { ...UpdateMovieSchema, tags },
    handler: async function updateMovie(request, reply) {
      try {
        const params = request.params as MovieIdObjectSchemaType;
        const body = request.body as MovieSchemaType;

        await this.dataStore.updateMovie(params.movie_id, body);

        await publishMovieEvent({
          eventType: "movie.updated",
          resourceType: "movie",
          resourceId: params.movie_id,
          movie: { title: body.title, year: body.year, type: body.type },
          actor: request.user
            ? { email: (request.user as UserSchemaType).email, isAuthenticated: true }
            : { isAuthenticated: false },
          request: { method: request.method, path: request.url }
        });

        reply.code(HttpStatusCodes.NO_CONTENT);
      } catch (error: any) {
        await publishMovieEvent({
          eventType: "error.occurred",
          resourceType: "movie",
          resourceId: (request.params as any)?.movie_id || "unknown",
          actor: request.user
            ? { email: (request.user as UserSchemaType).email, isAuthenticated: true }
            : { isAuthenticated: false },
          request: { method: request.method, path: request.url },
          error: { message: "An error occurred" },
          metadata: { source: "fast-lazy-bee-api" }
        }).catch(console.error);

        throw error;
      }
    }
  } as const,

  {
    method: HttpMethods.DELETE,
    url: endpoint,
    schema: { ...DeleteMovieSchema, tags },
    handler: async function deleteMovie(request, reply) {
      try {
        const params = request.params as MovieIdObjectSchemaType;

        await this.dataStore.deleteMovie(params.movie_id);

        await publishMovieEvent({
          eventType: "movie.deleted",
          resourceType: "movie",
          resourceId: params.movie_id,
          actor: request.user
            ? { email: (request.user as UserSchemaType).email, isAuthenticated: true }
            : { isAuthenticated: false },
          request: { method: request.method, path: request.url }
        });

        reply.code(HttpStatusCodes.NO_CONTENT);
      } catch (error: any) {
        await publishMovieEvent({
          eventType: "error.occurred",
          resourceType: "movie",
          resourceId: (request.params as any)?.movie_id || "unknown",
          actor: request.user
            ? { email: (request.user as UserSchemaType).email, isAuthenticated: true }
            : { isAuthenticated: false },
          request: { method: request.method, path: request.url },
          error: { message: "An error occurred" },
          metadata: { source: "fast-lazy-bee-api" }
        }).catch(console.error);

        throw error;
      }
    }
  } as const
];

const movieRoutes = async (fastify: FastifyInstance): Promise<void> => {
  await registerEndpointRoutes(fastify, endpoint, routes);
};

export default movieRoutes;