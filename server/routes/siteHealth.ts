// server/routes/siteHealth.js
import express from 'express';
import fs from 'fs';
const router = express.Router();

router.post('/logs', (req, res) => {
  const { checks } = req.body;
  const timestamp = new Date().toISOString();
  fs.appendFileSync('./logs/site-health.log', `[${timestamp}] ${JSON.stringify(checks)}\n`);
  res.json({ message: 'Log saved' });
});

export default router;
