import fastifyMongo, { type FastifyMongodbOptions } from '@fastify/mongodb';
import type { FastifyInstance } from 'fastify';
import fp from 'fastify-plugin';
import setupMongoTestcontainers from '../utils/testing/setup-mongo-testcontainers';

const getMongoOptions = async (fastify: FastifyInstance): Promise<FastifyMongodbOptions> => {
  const commonOptions: FastifyMongodbOptions = {
    forceClose: true,
  };

  // For test environment
  if (fastify.config.NODE_ENV === 'test') {
    const mongoTestcontainersOptions = await setupMongoTestcontainers();
    return {
      ...commonOptions,
      ...mongoTestcontainersOptions
    };
  }

  // For production / development (Cloud Run)
  const mongoUrl = process.env.MONGO_URL || fastify.config.MONGO_URL;

  if (!mongoUrl) {
    console.warn('⚠️ MONGO_URL is not set. Running without MongoDB connection.');
    // Return empty options so the plugin doesn't crash the app
    return commonOptions;
  }

  return {
    ...commonOptions,
    url: mongoUrl,
    // Optional: better error handling
    retryWrites: true,
  };
};

const mongoPlugin = fp(
  async (fastify: FastifyInstance) => {
    const mongoOptions = await getMongoOptions(fastify);
    await fastify.register(fastifyMongo, mongoOptions);
  },
  { name: 'mongo', dependencies: ['server-config'] }
);

export default mongoPlugin;
