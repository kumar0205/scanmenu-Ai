import express from 'express';
import { verifyWebhook, processWebhook } from '../controllers/webhookController.js';

export const webhookRouter = express.Router();

// GET — Meta verification handshake
webhookRouter.get('/', verifyWebhook);

// POST — Incoming messages
webhookRouter.post('/', processWebhook);
