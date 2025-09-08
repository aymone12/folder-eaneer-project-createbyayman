import type { Express } from "express";
import { createServer, type Server } from "http";
import { MongoClient } from "mongodb";
import quotesRouter from "./routes/quotes";
import systemsRouter from "./routes/systems";

// Register API routes
export async function registerRoutes(app: Express): Promise<Server> {
  // Register API routes
  app.use("/api/quotes", quotesRouter);
  app.use("/api/systems", systemsRouter);

  // Create HTTP server
  const httpServer = createServer(app);
  
  return httpServer;
}

// Extend the Express Application type to include our db property
declare global {
  namespace Express {
    interface Application {
      locals: {
        db: MongoClient;
      };
    }
  }
}
