import express from 'express';
import fs from 'fs';
import path from 'path';

const router = express.Router();

router.post('/save', async (req, res) => {
  try {
    const { imageData, roomType } = req.body;

    const buffer = Buffer.from(imageData.replace(/^data:image\/\w+;base64,/, ""), 'base64');
    const timestamp = Date.now();
    const fileName = `snapshot_${roomType || 'Unknown'}_${timestamp}.png`;

    const dir = path.join('uploads/snapshots');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });

    fs.writeFileSync(path.join(dir, fileName), buffer);
    res.status(200).json({ message: 'Snapshot saved', fileName });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: 'Snapshot save failed' });
  }
});

export default router;
