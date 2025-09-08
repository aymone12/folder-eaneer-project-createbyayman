import { Router, type Request, type Response } from "express";
import { ObjectId } from 'mongodb';
import { dbClient } from '../database/db';

const router = Router();

// Get system recommendations
router.get("/recommendations", async (req: Request, res: Response) => {
  try {
    const { electricBill, propertyType } = req.query;
    
    if (!electricBill || !propertyType) {
      return res.status(400).json({
        success: false,
        message: "electricBill and propertyType are required"
      });
    }

    const { db } = await dbClient;
    const systemsCollection = db.collection('systemTypes');
    
    // Convert electric bill to a number
    const monthlyBill = parseFloat(electricBill as string);
    
    // Calculate estimated monthly usage (kWh) based on bill amount
    // This is a simplified calculation - adjust based on your actual rates
    const avgCostPerKwh = 0.15; // Average cost per kWh in your area
    const estimatedMonthlyKwh = monthlyBill / avgCostPerKwh;
    
    // Find systems that match the property type and can handle the estimated usage
    const recommendedSystems = await systemsCollection
      .find({
        'propertyTypes': propertyType,
        'maxOutputKwh': { $gte: estimatedMonthlyKwh * 0.8 } // At least 80% of estimated usage
      })
      .sort({ 'maxOutputKwh': 1 }) // Sort by output capacity ascending
      .limit(3) // Get top 3 recommendations
      .toArray();
    
    // If no exact matches, get the closest matches
    if (recommendedSystems.length === 0) {
      const closestSystems = await systemsCollection
        .find({
          'propertyTypes': propertyType
        })
        .sort({ 'maxOutputKwh': -1 }) // Get the largest available system
        .limit(1)
        .toArray();
      
      return res.json({
        success: true,
        data: {
          monthlyBill,
          estimatedMonthlyKwh,
          recommendations: closestSystems,
          message: 'No exact matches found. Showing closest available system.'
        }
      });
    }
    
    res.json({
      success: true,
      data: {
        monthlyBill,
        estimatedMonthlyKwh,
        recommendations: recommendedSystems
      }
    });
    
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  }
});

// Get all system types
router.get("/types", async (req: Request, res: Response) => {
  try {
    const { db } = await dbClient;
    const systemsCollection = db.collection('systemTypes');
    
    // Build query based on filters
    const query: any = {};
    
    // Apply filters
    if (req.query.gridType) query['gridType'] = req.query.gridType;
    if (req.query.installationType) query['installationType'] = req.query.installationType;
    if (req.query.propertyType) query['propertyTypes'] = req.query.propertyType;
    
    // Execute query
    const systems = await systemsCollection.find(query).toArray();
    
    res.json({
      success: true,
      data: systems
    });
    
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  }
});

// Get a single system type by ID
router.get("/types/:id", async (req: Request, res: Response) => {
  try {
    const { db } = await dbClient;
    const systemsCollection = db.collection('systemTypes');
    
    // Validate ID format
    if (!ObjectId.isValid(req.params.id)) {
      return res.status(400).json({
        success: false,
        message: 'Invalid system type ID format'
      });
    }
    
    const system = await systemsCollection.findOne({ _id: new ObjectId(req.params.id) });
    
    if (!system) {
      return res.status(404).json({
        success: false,
        message: 'System type not found'
      });
    }
    
    res.json({
      success: true,
      data: system
    });
    
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  }
});

// Get all installation types
router.get("/installation-types", async (req: Request, res: Response) => {
  try {
    const { db } = await dbClient;
    const installationTypes = await db.collection('installationTypes').find({}).toArray();
    
    res.json({
      success: true,
      data: installationTypes
    });
    
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  }
});

// Get all property types
router.get("/property-types", async (req: Request, res: Response) => {
  try {
    const { db } = await dbClient;
    const propertyTypes = await db.collection('propertyTypes').find({}).toArray();
    
    res.json({
      success: true,
      data: propertyTypes
    });
    
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  }
});

// Calculate system cost
router.post("/calculate-cost", async (req: Request, res: Response) => {
  try {
    const { systemTypeId, installationType, propertyType, additionalOptions } = req.body;
    
    if (!systemTypeId) {
      return res.status(400).json({
        success: false,
        message: "systemTypeId is required"
      });
    }
    
    const { db } = await dbClient;
    const systemsCollection = db.collection('systemTypes');
    
    // Get system type details
    const system = await systemsCollection.findOne({ _id: new ObjectId(systemTypeId) });
    
    if (!system) {
      return res.status(404).json({
        success: false,
        message: 'System type not found'
      });
    }
    
    // Calculate base cost
    let totalCost = system.basePrice || 0;
    
    // Apply installation type multiplier if provided
    if (installationType) {
      const installationTypeData = await db.collection('installationTypes')
        .findOne({ _id: installationType });
      
      if (installationTypeData?.priceMultiplier) {
        totalCost *= installationTypeData.priceMultiplier;
      }
    }
    
    // Apply property type adjustment if provided
    if (propertyType) {
      const propertyTypeData = await db.collection('propertyTypes')
        .findOne({ _id: propertyType });
      
      if (propertyTypeData?.priceAdjustment) {
        totalCost += propertyTypeData.priceAdjustment;
      }
    }
    
    // Apply additional options if provided
    if (Array.isArray(additionalOptions)) {
      for (const option of additionalOptions) {
        const optionData = await db.collection('systemOptions')
          .findOne({ _id: option });
        
        if (optionData?.price) {
          totalCost += optionData.price;
        }
      }
    }
    
    res.json({
      success: true,
      data: {
        systemType: system,
        totalCost,
        currency: 'USD', // Default currency
        calculationDetails: {
          basePrice: system.basePrice,
          installationType: installationType || 'standard',
          propertyType: propertyType || 'residential',
          additionalOptions: additionalOptions || []
        }
      }
    });
    
  } catch (error: any) {
    res.status(500).json({
      success: false,
      message: "Internal server error",
      error: error.message
    });
  }
});

export default router;