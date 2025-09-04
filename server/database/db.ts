import { MongoClient, type MongoClientOptions, type Db } from 'mongodb';
import { log } from '../vite';

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb://localhost:27017/solar-calculator';

if (!MONGODB_URI) {
  throw new Error('Please define the MONGODB_URI environment variable');
}

// Define the shape of our cached connection
interface MongoCache {
  client: MongoClient | null;
  db: Db | null;
  promise: Promise<{ client: MongoClient; db: Db }> | null;
}

// Initialize the cache with the correct type
declare global {
  var mongo: MongoCache;
}

let cached = global.mongo;

if (!cached) {
  cached = global.mongo = { client: null, db: null, promise: null };
}

const options: MongoClientOptions = {
  maxPoolSize: 10,
  serverSelectionTimeoutMS: 5000,
  socketTimeoutMS: 45000,
};

export async function connectToDatabase() {
  // If we have a cached connection, return it
  if (cached.client && cached.db) {
    return { client: cached.client, db: cached.db };
  }

  // If we don't have a connection promise, create one
  if (!cached.promise) {
    const opts = {
      ...options,
      useNewUrlParser: true,
      useUnifiedTopology: true,
    };

    cached.promise = MongoClient.connect(MONGODB_URI, opts)
      .then((client) => {
        log('MongoDB connected successfully', 'database');
        const db = client.db();
        return { client, db };
      })
      .catch((error) => {
        log(`MongoDB connection error: ${error.message}`, 'database');
        throw error;
      });
  }

  try {
    const { client, db } = await cached.promise;
    cached.client = client;
    cached.db = db;
    return { client, db };
  } catch (error) {
    // Reset the promise on error to allow retries
    cached.promise = null;
    throw error;
  }
}

// Export a module-scoped MongoClient promise
export const dbClient = connectToDatabase();

export default {
  connectToDatabase,
  dbClient,
};
