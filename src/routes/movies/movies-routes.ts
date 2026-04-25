// import type { FastifyInstance, RouteOptions } from 'fastify';
// import { getExpirationDate } from '../../plugins/cache';
// import type { MovieSchema, MovieSchemaType } from '../../schemas/movies/data';
// import {
//   CreateMovieSchema,
//   FetchMoviesSchema,
//   type PaginatedSearchSchemaType
// } from '../../schemas/movies/http';
// import { API_ENDPOINTS } from '../../utils/constants/constants';
// import {
//   HttpMediaTypes,
//   HttpMethods,
//   HttpStatusCodes,
//   RouteTags
// } from '../../utils/constants/enums';
// import { addLinksToCollection } from '../../utils/hal-utils';
// import { acceptsHal, registerEndpointRoutes } from '../../utils/routing-utils';
// import { UserSchemaType } from '../../schemas/users/data';
// import { publishMessage } from '../../utils/pubsub';

// const endpoint = API_ENDPOINTS.MOVIES;
// const tags: RouteTags[] = [RouteTags.MOVIES] as const;
// const routes: RouteOptions[] = [
//   {
//     method: [HttpMethods.GET, HttpMethods.HEAD],
//     url: endpoint,
//     schema: { ...FetchMoviesSchema, tags: [...tags, RouteTags.CACHE] },
//     handler: async function fetchMovies(request, reply) {
//       const filter = request.query as PaginatedSearchSchemaType;

//       const movies = await this.dataStore.fetchMovies(filter);
//       const totalCount: number = await this.dataStore.countMovies(filter);

//       const page = filter.page ?? 1;
//       const pageSize = Math.min(movies.length, totalCount || 0);

//       const body = {
//         data: movies,
//         page,
//         pageSize,
//         totalCount
//       };

//       // === Publish Event to Pub/Sub for Real-time Dashboard ===
//       const event = {
//         eventType: "MOVIE_LIST_VIEW",
//         timestamp: new Date().toISOString(),

//         userId: request.user
//           ? (request.user as UserSchemaType).email || (request.user as any).id
//           : "anonymous",

//         username: (request.user as any)?.username || "anonymous",

//         action: "view_list",
//         resourceType: "movies",
//         resourceId: "list",

//         // Safe properties only (based on your PaginatedSearchSchemaType)
//         filter: {
//           filter: filter.filter || null,   // ← correct property name
//           sort: filter.sort || null,       // ← correct property name
//           page: page,
//           pageSize: pageSize
//         },

//         resultCount: totalCount,
//         platform: "web",
//         ipAddress: request.ip,
//         userAgent: request.headers["user-agent"]
//       };

//       // Publish asynchronously (non-blocking)
//       publishMessage(event).catch(err => {
//         console.error("Failed to publish MOVIE_LIST_VIEW event:", err);
//       });

//       console.log(`📤 Published event: MOVIE_LIST_VIEW (${totalCount} results)`);

//       // === Return Response ===
//       if (acceptsHal(request)) {
//         const resourceLinks = {
//           comments: { href: '{collection}/{resource}/comments' }
//         };
//         const halBody = addLinksToCollection<typeof MovieSchema>(request, body, {}, resourceLinks);

//         reply
//           .code(HttpStatusCodes.OK)
//           .header('Content-Type', HttpMediaTypes.HAL_JSON)
//           .send(halBody);
//       } else {
//         reply
//           .code(HttpStatusCodes.OK)
//           .expires(getExpirationDate())
//           .send(body);
//       }
//     }
//   } as const,

//   // POST endpoint remains unchanged
//   {
//     method: HttpMethods.POST,
//     url: endpoint,
//     schema: { ...CreateMovieSchema, tags },
//     handler: async function createMovie(request, reply) {
//       const body = request.body as MovieSchemaType;
//       const insertedId = await this.dataStore.createMovie(body);

//       reply
//         .headers({ location: insertedId })
//         .code(HttpStatusCodes.CREATED)
//         .send({ _id: insertedId });
//     }
//   } as const
// ];

// const moviesRoutes = async (fastify: FastifyInstance): Promise<void> => {
//   await registerEndpointRoutes(fastify, endpoint, routes);
// };

// export default moviesRoutes;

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
import { publishMovieEvent } from '../../utils/pubsub';   // ← Updated import

const endpoint = API_ENDPOINTS.MOVIES;
const tags: RouteTags[] = [RouteTags.MOVIES] as const;

const routes: RouteOptions[] = [
  {
    method: [HttpMethods.GET, HttpMethods.HEAD],
    url: endpoint,
    schema: { ...FetchMoviesSchema, tags: [...tags, RouteTags.CACHE] },
    handler: async function fetchMovies(request, reply) {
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

      // === Publish Structured Movie Event ===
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
      }).catch(err => {
        console.error("Failed to publish movie.list_viewed event:", err);
      });

      // === Return Response (unchanged) ===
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
    }
  } as const,

  // ==================== POST /movies ====================
  {
    method: HttpMethods.POST,
    url: endpoint,
    schema: { ...CreateMovieSchema, tags },
    handler: async function createMovie(request, reply) {
      const body = request.body as MovieSchemaType;
      const insertedId = await this.dataStore.createMovie(body);

      // Publish creation event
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
      }).catch(err => console.error("Failed to publish movie.created event:", err));

      reply
        .headers({ location: insertedId })
        .code(HttpStatusCodes.CREATED)
        .send({ _id: insertedId });
    }
  } as const
];

const moviesRoutes = async (fastify: FastifyInstance): Promise<void> => {
  await registerEndpointRoutes(fastify, endpoint, routes);
};

export default moviesRoutes;