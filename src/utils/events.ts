export type MovieEvent = {
    eventId: string;
    eventType:
    | "movie.list_viewed"
    | "movie.viewed"
    | "movie.created"
    | "movie.updated"
    | "movie.replaced"
    | "movie.deleted"
    | "movie.comment.created"
    | "movie.comment.viewed"
    | "user.registered"
    | "user.logged_in";

    occurredAt: string;

    resourceType: "movie" | "movie_comment" | "user";
    resourceId: string;

    movie?: {
        title: string;
        year: number;
        type: string;
    };

    actor?: {
        email?: string;
        name?: string;
        isAuthenticated: boolean;
        userId?: string;
    };

    request?: {
        method: string;
        path: string;
    };

    metadata?: {
        source: "fast-lazy-bee-api";
    };
};