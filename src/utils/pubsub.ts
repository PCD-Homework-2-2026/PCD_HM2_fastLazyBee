// import { PubSub } from '@google-cloud/pubsub';

// // Initialize Pub/Sub client
// const pubSubClient = new PubSub();

// // Replace 'fast-lazy-bee' with your actual Google Cloud project ID if different
// const projectId = process.env.GCP_PROJECT_ID || 'pcdhomework2-494020'; // Replace with your Project ID if not using env
// const topicId = process.env.PUBSUB_TOPIC || 'movie-access-events'; // Replace with your Topic ID if not using env
// const topicName = `projects/${projectId}/topics/${topicId}`;

// /**
//  * Publishes a message to the specified Pub/Sub topic
//  * @param message - The message to publish
//  * @returns Promise<void>
//  */
// export async function publishMessage(message: Record<string, any>): Promise<void> {
//     try {
//         const messageBuffer = Buffer.from(JSON.stringify(message));
//         const messageId = await pubSubClient.topic(topicName).publishMessage({ data: messageBuffer });
//         console.log(`Message ${messageId} published to topic ${topicName}`);
//     } catch (error) {
//         console.error('Error publishing message to Pub/Sub:', error);
//         // Do not throw error to avoid disrupting the API response
//     }
// }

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