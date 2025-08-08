// controllers/adminController.ts
import { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import runColmap from '../utils/runColmap.js'; // <--- CORRECTION: Added .js extension

// Define an interface for the custom Request object to include `files` property added by Multer
// This is a good practice for extending Express Request object.
interface CustomRequest extends Request {
  files?: Express.Multer.File[]; // Multer typically adds 'files' as an array of Multer.File objects
}

export const upload2Dto3D = async (req: CustomRequest, res: Response) => {
  try {
    if (!req.files || req.files.length === 0) {
      return res.status(400).json({ error: 'No images uploaded.' });
    }

    const imagePaths = req.files.map((file: Express.Multer.File) => path.resolve(file.path));

    const modelPath: string = await runColmap(imagePaths); // Assuming runColmap returns a string

    const glbUrl = `/models/${path.basename(modelPath)}`;

    res.status(200).json({ glbUrl });
  } catch (err: unknown) {
    console.error('upload2Dto3D error:', err);
    if (err instanceof Error) {
      res.status(500).json({ error: '3D model generation failed: ' + err.message });
    } else {
      res.status(500).json({ error: '3D model generation failed: An unknown error occurred.' });
    }
  }
};