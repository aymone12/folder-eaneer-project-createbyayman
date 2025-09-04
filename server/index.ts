import express, { type Request, Response, NextFunction } from "express";
import { registerRoutes } from "./routes";
import { setupVite, serveStatic, log } from "./vite";
import { connectToDatabase } from "./database/db";
import dotenv from 'dotenv';

// Load environment variables
dotenv.config();

const app = express();

// Middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Request logging middleware
app.use((req: Request, res: Response, next: NextFunction) => {
  const start = Date.now();
  const { method, originalUrl } = req;
  
  res.on('finish', () => {
    const duration = Date.now() - start;
    log(`${method} ${originalUrl} ${res.statusCode} - ${duration}ms`, 'http');
  });
  
  next();
});

// Error handling middleware
app.use((err: Error, req: Request, res: Response, _next: NextFunction) => {
  log(`Error: ${err.message}`, 'error');
  res.status(500).json({
    error: process.env.NODE_ENV === 'development' ? err.message : 'Internal Server Error'
  });
});

// Start the server
async function startServer() {
  try {
    // Connect to MongoDB
    await connectToDatabase();
    log('Connected to MongoDB', 'database');

    // Register routes and get HTTP server
    const server = await registerRoutes(app);

    // Setup Vite in development or serve static files in production
    if (process.env.NODE_ENV === 'development') {
      await setupVite(app, server);
    } else {
      serveStatic(app);
    }

    // Start the server
    const port = process.env.PORT || 3000;
    server.listen(port, () => {
      log(`Server is running on http://localhost:${port} in ${process.env.NODE_ENV} mode`, 'server');
    });
  } catch (error) {
    log(`Failed to start server: ${error}`, 'error');
    process.exit(1);
  }
}

// Handle uncaught exceptions
process.on('uncaughtException', (error) => {
  log(`Uncaught Exception: ${error.message}`, 'error');
  process.exit(1);
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (reason, promise) => {
  log(`Unhandled Rejection at: ${promise}, reason: ${reason}`, 'error');
  process.exit(1);
});

// Start the application
startServer();
