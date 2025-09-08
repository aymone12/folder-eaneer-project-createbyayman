import { Router, type Request, type Response } from "express";
import { ObjectId } from 'mongodb';
import { dbClient } from '../database/db';
import { log } from '../vite';
import { z } from 'zod';

const router = Router();

// Zod schema for quote validation
const quoteSchema = z.object({
  systemSize: z.number().min(1, 'System size is required'),
  panelType: z.string().min(1, 'Panel type is required'),
  location: z.object({
    address: z.string().min(1, 'Address is required'),
    city: z.string().min(1, 'City is required'),
    state: z.string().min(1, 'State is required'),
    zipCode: z.string().min(1, 'Zip code is required'),
  }),
  customerInfo: z.object({
    name: z.string().min(1, 'Name is required'),
    email: z.string().email('Invalid email address'),
    phone: z.string().min(1, 'Phone number is required'),
  }),
  totalPrice: z.number().min(0, 'Total price must be a positive number'),
  status: z.enum(['pending', 'approved', 'rejected']).default('pending'),
  createdAt: z.date().default(() => new Date()),
});

// Create a new quote
router.post("/", async (req: Request, res: Response) => {
  try {
    // Validate request body
    const validatedData = quoteSchema.parse({
      ...req.body,
      createdAt: new Date(),
    });

    const { db } = await dbClient;
    const result = await db.collection('quotes').insertOne(validatedData);
    
    const newQuote = {
      _id: result.insertedId,
      ...validatedData,
    };
    
    res.status(201).json({
      success: true,
      data: newQuote,
      message: 'Quote created successfully'
    });
  } catch (error) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        error: 'Validation error',
        details: error.errors,
      });
    }
    
    const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred';
    log(`Error creating quote: ${errorMessage}`, 'error');
    res.status(500).json({ 
      success: false,
      error: 'Failed to create quote',
      message: errorMessage
    });
  }
});

// Get all quotes with filters
router.get("/", async (req: Request, res: Response) => {
  try {
    const { db } = await dbClient;
    const quotesCollection = db.collection('quotes');
    
    // Build query based on filters
    const query: any = {};
    
    // Apply filters
    if (req.query.status) query.status = req.query.status;
    if (req.query.gridType) query['systemConfig.gridType'] = req.query.gridType;
    if (req.query.installationType) query['systemConfig.installationType'] = req.query.installationType;
    if (req.query.phoneNumber) query['personalInfo.phoneNumber'] = req.query.phoneNumber;
    
    // Date range filter
    if (req.query.dateFrom || req.query.dateTo) {
      query.createdAt = {};
      if (req.query.dateFrom) query.createdAt.$gte = new Date(req.query.dateFrom as string);
      if (req.query.dateTo) query.createdAt.$lte = new Date(req.query.dateTo as string);
    }
    
    // Pagination
    const page = parseInt(req.query.page as string) || 1;
    const limit = parseInt(req.query.limit as string) || 50;
    const skip = (page - 1) * limit;
    
    // Sorting
    const sortOptions: any = { createdAt: -1 }; // Default sort by newest first
    if (req.query.sortBy) {
      const sortOrder = req.query.sortOrder === 'asc' ? 1 : -1;
      sortOptions[req.query.sortBy as string] = sortOrder;
    }
    
    // Execute queries
    const [quotes, total] = await Promise.all([
      quotesCollection
        .find(query)
        .sort(sortOptions)
        .skip(skip)
        .limit(limit)
        .toArray(),
      quotesCollection.countDocuments(query)
    ]);
    
    res.json({
      success: true,
      data: quotes,
      pagination: {
        page,
        limit,
        total,
        pages: Math.ceil(total / limit)
      }
    });
    
  } catch (error: any) {
    const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred';
    log(`Error fetching quotes: ${errorMessage}`, 'error');
    res.status(500).json({ 
      success: false,
      error: 'Failed to fetch quotes',
      message: errorMessage
    });
  }
});

// Get a single quote by ID
router.get("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { db } = await dbClient;
    
    const quote = await db.collection('quotes').findOne({ _id: new ObjectId(id) });
    
    if (!quote) {
      return res.status(404).json({
        success: false,
        message: 'Quote not found'
      });
    }
    
    res.json({
      success: true,
      data: quote
    });
    
  } catch (error: any) {
    const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred';
    log(`Error fetching quote: ${errorMessage}`, 'error');
    res.status(500).json({ 
      success: false,
      error: 'Failed to fetch quote',
      message: errorMessage
    });
  }
});

// Update quote
router.put("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const validatedData = quoteSchema.partial().parse(req.body);
    
    const { db } = await dbClient;
    const result = await db.collection('quotes').findOneAndUpdate(
      { _id: new ObjectId(id) },
      { $set: { ...validatedData, updatedAt: new Date() } },
      { returnDocument: 'after' }
    );
    
    if (!result || !result.value) {
      return res.status(404).json({
        success: false,
        message: 'Quote not found'
      });
    }
    
    res.json({
      success: true,
      data: result.value,
      message: 'Quote updated successfully'
    });
    
  } catch (error: any) {
    if (error instanceof z.ZodError) {
      return res.status(400).json({
        success: false,
        error: 'Validation error',
        details: error.errors,
      });
    }
    
    const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred';
    log(`Error updating quote: ${errorMessage}`, 'error');
    res.status(500).json({ 
      success: false,
      error: 'Failed to update quote',
      message: errorMessage
    });
  }
});

// Update quote status
router.patch("/:id/status", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { db } = await dbClient;
    
    const result = await db.collection('quotes').findOneAndUpdate(
      { _id: new ObjectId(id) },
      { $set: { status: req.body.status } },
      { returnDocument: 'after' }
    );
    
    if (!result || !result.value) {
      return res.status(404).json({
        success: false,
        message: 'Quote not found'
      });
    }
    
    res.json({
      success: true,
      data: result.value,
      message: 'Quote status updated successfully'
    });
    
  } catch (error: any) {
    const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred';
    log(`Error updating quote status: ${errorMessage}`, 'error');
    res.status(500).json({ 
      success: false,
      error: 'Failed to update quote status',
      message: errorMessage
    });
  }
});

// Delete quote
router.delete("/:id", async (req: Request, res: Response) => {
  try {
    const { id } = req.params;
    const { db } = await dbClient;
    
    const result = await db.collection('quotes').deleteOne({ _id: new ObjectId(id) });
    
    if (result.deletedCount === 0) {
      return res.status(404).json({
        success: false,
        message: 'Quote not found'
      });
    }
    
    res.json({
      success: true,
      message: 'Quote deleted successfully'
    });
    
  } catch (error: any) {
    const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred';
    log(`Error deleting quote: ${errorMessage}`, 'error');
    res.status(500).json({ 
      success: false,
      error: 'Failed to delete quote',
      message: errorMessage
    });
  }
});

// Get quotes statistics
router.get("/stats/overview", async (req: Request, res: Response) => {
  try {
    const { db } = await dbClient;
    const quotesCollection = db.collection('quotes');
    
    // Get quotes statistics
    const stats = await quotesCollection.aggregate([
      {
        $group: {
          _id: null,
          totalQuotes: { $sum: 1 },
          totalValue: { $sum: '$totalCost' },
          averageValue: { $avg: '$totalCost' }
        }
      }
    ]).toArray();
    
    if (stats.length > 0) {
      res.json({
        success: true,
        data: stats[0]
      });
    } else {
      res.json({
        success: true,
        data: {
          totalQuotes: 0,
          totalValue: 0,
          averageValue: 0
        }
      });
    }
  } catch (error: any) {
    const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred';
    log(`Error fetching quotes statistics: ${errorMessage}`, 'error');
    res.status(500).json({ 
      success: false,
      error: 'Failed to fetch quotes statistics',
      message: errorMessage
    });
  }
});

// Calculate quote with advanced pricing
router.post("/calculate", async (req: Request, res: Response) => {
  try {
    // TO DO: implement advanced pricing calculation
    res.json({
      success: true,
      data: {}
    });
  } catch (error: any) {
    const errorMessage = error instanceof Error ? error.message : 'An unknown error occurred';
    log(`Error calculating quote: ${errorMessage}`, 'error');
    res.status(500).json({ 
      success: false,
      error: 'Failed to calculate quote',
      message: errorMessage
    });
  }
});

export default router;