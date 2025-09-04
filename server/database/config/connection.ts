import { MongoClient, type MongoClientOptions } from 'mongodb';
import { log } from '../../vite';

// Define the type for our MongoDB cache
interface MongoCache {
  client: MongoClient | null;
  promise: Promise<MongoClient> | null;
}

// Extend the global type to include our MongoDB cache
declare global {
  // eslint-disable-next-line no-var
  var _mongoClientPromise: Promise<MongoClient> | undefined;
  var mongo: MongoCache;
}

// Ensure the MONGODB_URI is set
const MONGODB_URI = process.env.MONGODB_URI as string;
const DB_NAME = process.env.DB_NAME || 'your-database-name';

if (!MONGODB_URI) {
  throw new Error('Please define the MONGODB_URI environment variable inside .env');
}

// Initialize the cache
let cached = global.mongo;

if (!cached) {
  cached = global.mongo = { client: null, promise: null };
}

/**
 * Connect to MongoDB using the native driver with connection caching
 */
async function dbConnect(): Promise<MongoClient> {
  // Return cached connection if available
  if (cached.client) {
    return cached.client;
  }

  // Create a new connection if none exists
  if (!cached.promise) {
    const options: MongoClientOptions = {
      // Add any MongoDB connection options here
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
    };

    try {
      // Store the connection promise in cache
      cached.promise = MongoClient.connect(MONGODB_URI, options);
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : 'Unknown error';
      throw new Error(`MongoDB connection error: ${errorMessage}`);
    }
  }

  try {
    // Wait for the connection to be established
    cached.client = await cached.promise;
    log('MongoDB connected successfully');
    return cached.client;
  } catch (error) {
    // Clear the promise on error to allow retries
    cached.promise = null;
    const errorMessage = error instanceof Error ? error.message : 'Unknown error';
    log('MongoDB connection error:', errorMessage);
    throw error;
  }
}

export default dbConnect;
