import express from 'express';
import {
  createSession,
  getSessionsByUser,
  updateSession,
  deleteSession,
} from '../controllers/roomSessionController.js';

const router = express.Router();

// POST /api/room-sessions/ - create new session
router.post('/', createSession);

// GET /api/room-sessions/user/:userId - get sessions by user
router.get('/user/:userId', getSessionsByUser);

// PATCH /api/room-sessions/:id - update session by id
router.patch('/:id', updateSession);

// DELETE /api/room-sessions/:id - delete session by id (optional)
router.delete('/:id', deleteSession);

export default router;
