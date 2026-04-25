import { PubSub } from '@google-cloud/pubsub';
import { randomUUID } from 'crypto';
import type { MovieEvent } from '../utils/events';

const pubSubClient = new PubSub();

const projectId = process.env.GCP_PROJECT_ID || 'pcdhomework2-494020';
const topicId = process.env.PUBSUB_TOPIC || 'movie-access-events';
const topicName = `projects/${projectId}/topics/${topicId}`;


export async function publishMessage(message: Record<string, any>): Promise<void> {
    try {
        const messageBuffer = Buffer.from(JSON.stringify(message));
        const messageId = await pubSubClient.topic(topicName).publishMessage({ data: messageBuffer });
        console.log(`Message ${messageId} published to ${topicName}`);
    } catch (error) {
        console.error('Error publishing message to Pub/Sub:', error);
    }
}

export async function publishMovieEvent(baseEvent: Omit<MovieEvent, 'eventId' | 'occurredAt'>): Promise<void> {
    const fullEvent: MovieEvent = {
        eventId: randomUUID(),
        occurredAt: new Date().toISOString(),
        ...baseEvent,
        metadata: {
            source: "fast-lazy-bee-api",
            ...baseEvent.metadata
        }
    };

    await publishMessage(fullEvent);
}