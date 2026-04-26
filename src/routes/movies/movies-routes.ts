import type { FastifyInstance, RouteOptions } from 'fastify';
import { getExpirationDate } from '../../plugins/cache';
import type { MovieSchema, MovieSchemaType } from '../../schemas/movies/data';
import {
  CreateMovieSchema,
  FetchMoviesSchema,
  type PaginatedSearchSchemaType
} from '../../schemas/movies/http';
import { API_ENDPOINTS } from '../../utils/constants/constants';
import {
  HttpMediaTypes,
  HttpMethods,
  HttpStatusCodes,
  RouteTags
} from '../../utils/constants/enums';
import { addLinksToCollection } from '../../utils/hal-utils';
import { acceptsHal, registerEndpointRoutes } from '../../utils/routing-utils';
import { UserSchemaType } from '../../schemas/users/data';
import { publishMovieEvent } from '../../utils/pubsub';

const endpoint = API_ENDPOINTS.MOVIES;
const tags: RouteTags[] = [RouteTags.MOVIES] as const;

const routes: RouteOptions[] = [
  {
    method: [HttpMethods.GET, HttpMethods.HEAD],
    url: endpoint,
    schema: { ...FetchMoviesSchema, tags: [...tags, RouteTags.CACHE] },
    handler: async function fetchMovies(request, reply) {
      try {
        const filter = request.query as PaginatedSearchSchemaType;

        const movies = await this.dataStore.fetchMovies(filter);
        const totalCount: number = await this.dataStore.countMovies(filter);

        const page = filter.page ?? 1;
        const pageSize = Math.min(movies.length, totalCount || 0);

        const body = {
          data: movies,
          page,
          pageSize,
          totalCount
        };

        await publishMovieEvent({
          eventType: "movie.list_viewed",
          resourceType: "movie",
          resourceId: "list",

          actor: request.user
            ? {
              email: (request.user as UserSchemaType).email,
              isAuthenticated: true,
              userId: (request.user as any).id || undefined
            }
            : { isAuthenticated: false },

          request: {
            method: request.method,
            path: request.url
          },

          metadata: {
            source: "fast-lazy-bee-api"
          }
        });

        if (acceptsHal(request)) {
          const resourceLinks = {
            comments: { href: '{collection}/{resource}/comments' }
          };
          const halBody = addLinksToCollection<typeof MovieSchema>(request, body, {}, resourceLinks);

          reply
            .code(HttpStatusCodes.OK)
            .header('Content-Type', HttpMediaTypes.HAL_JSON)
            .send(halBody);
        } else {
          reply
            .code(HttpStatusCodes.OK)
            .expires(getExpirationDate())
            .send(body);
        }

      } catch (error: any) {
        await publishMovieEvent({
          eventType: "error.occurred",
          resourceType: "movie",
          resourceId: "list",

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

        console.error("Error fetching movies:", error.message);
        throw error;
      }
    }
  } as const,

  {
    method: HttpMethods.POST,
    url: endpoint,
    schema: { ...CreateMovieSchema, tags },
    handler: async function createMovie(request, reply) {
      try {
        const body = request.body as MovieSchemaType;
        const insertedId = await this.dataStore.createMovie(body);

        await publishMovieEvent({
          eventType: "movie.created",
          resourceType: "movie",
          resourceId: insertedId,
          movie: {
            title: body.title,
            year: body.year,
            type: body.type
          },
          actor: request.user
            ? {
              email: (request.user as UserSchemaType).email,
              isAuthenticated: true
            }
            : { isAuthenticated: false },
          request: {
            method: request.method,
            path: request.url
          }
        });

        reply
          .headers({ location: insertedId })
          .code(HttpStatusCodes.CREATED)
          .send({ _id: insertedId });

      } catch (error: any) {
        await publishMovieEvent({
          eventType: "error.occurred",
          resourceType: "movie",
          resourceId: "unknown",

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

        console.error("Error creating movie:", error.message);
        throw error;
      }
    }
  } as const
];

const moviesRoutes = async (fastify: FastifyInstance): Promise<void> => {
  await registerEndpointRoutes(fastify, endpoint, routes);
};

export default moviesRoutes;