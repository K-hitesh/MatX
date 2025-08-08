import express, { Request, Response } from 'express';
import mongoose from 'mongoose'; // Import mongoose for ObjectId.isValid

// --- START CORRECTION for TS2614 & TS1261: Ensure IAr is imported and .js extension is correct ---
// You must ensure that models/Ar.ts (the file itself) is named with PascalCase (Ar.ts)
// And that 'export interface IAr' is present in models/Ar.ts
import Ar, { IAr } from '../models/ar.js'; // Corrected: Ensure IAr is a named export, and casing for Ar.ts/Ar.js is consistent
// --- END CORRECTION ---

const router = express.Router();

// @route  GET /api/ar
// @desc   Get all AR records
// @access Public (or adjust with middleware if needed)
router.get('/', async (req: Request, res: Response) => {
  try {
    const arList: IAr[] = await Ar.find().exec();
    res.json(arList);
  } catch (err: unknown) {
    console.error('Error fetching all AR records:', err);
    if (err instanceof Error) {
      res.status(500).json({ error: err.message });
    } else {
      res.status(500).json({ error: 'An unknown error occurred.' });
    }
  }
});

// @route  GET /api/ar/:id
// @desc   Get a single AR record by ID
// @access Public
router.get('/:id', async (req: Request<{ id: string }>, res: Response) => {
  try {
    // Add validation for ObjectId format
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({ message: 'Invalid AR record ID format.' });
    }

    const ar: IAr | null = await Ar.findById(req.params.id).exec();
    if (!ar) {
      return res.status(404).json({ message: 'AR record not found' });
    }
    res.json(ar);
  } catch (err: unknown) {
    console.error('Error fetching single AR record:', err);
    if (err instanceof Error) {
      res.status(500).json({ error: err.message });
    } else {
      res.status(500).json({ error: 'An unknown error occurred.' });
    }
  }
});

// @route  POST /api/ar
// @desc   Create new AR record
// @access Public
router.post('/', async (req: Request<{}, {}, IAr>, res: Response) => {
  try {
    const newAr = new Ar(req.body);
    const saved: IAr = await newAr.save();
    res.status(201).json(saved);
  } catch (err: unknown) {
    console.error('Error creating AR record:', err);
    if (err instanceof Error) {
      res.status(400).json({ error: err.message });
    } else {
      res.status(400).json({ error: 'An unknown error occurred during creation.' });
    }
  }
});

// @route  PUT /api/ar/:id
// @desc   Update AR record
// @access Public
router.put('/:id', async (req: Request<{ id: string }, {}, IAr>, res: Response) => {
  try {
    // Add validation for ObjectId format
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({ message: 'Invalid AR record ID format.' });
    }

    const updated: IAr | null = await Ar.findByIdAndUpdate(req.params.id, req.body, { new: true }).exec();
    if (!updated) {
      return res.status(404).json({ message: 'AR record not found' });
    }
    res.json(updated);
  } catch (err: unknown) {
    console.error('Error updating AR record:', err);
    if (err instanceof Error) {
      res.status(400).json({ error: err.message });
    } else {
      res.status(400).json({ error: 'An unknown error occurred during update.' });
    }
  }
});

// @route  DELETE /api/ar/:id
// @desc   Delete an AR record
// @access Public
router.delete('/:id', async (req: Request<{ id: string }>, res: Response) => {
  try {
    // Add validation for ObjectId format
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
        return res.status(400).json({ message: 'Invalid AR record ID format.' });
    }

    const deleted: IAr | null = await Ar.findByIdAndDelete(req.params.id).exec();
    if (!deleted) {
      return res.status(404).json({ message: 'AR record not found' });
    }
    res.json({ message: 'AR record deleted successfully' });
  } catch (err: unknown) {
    console.error('Error deleting AR record:', err);
    if (err instanceof Error) {
      res.status(500).json({ error: err.message });
    } else {
      res.status(500).json({ error: 'An unknown error occurred during deletion.' });
    }
  }
});

export default router;