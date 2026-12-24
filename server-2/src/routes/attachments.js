import { Router } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { randomUUID } from 'crypto';
import { asyncHandler } from '../utils/asyncHandler.js';
import { detectImageType } from '../utils/imageType.js';
import { isAuth } from '../middleware/auth.js';
import { prisma } from '../prismaClient.js';
import * as attachments from '../services/attachments.js';

const router = Router();

// Files stay in memory until the trade, the owner and the content are checked
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 }, // 5MB
});

const tradeDir = (tradeId) => path.resolve('uploads', 'trades', tradeId);

// Runs before multer, so nobody can upload to a missing or foreign trade
const loadOwnTrade = asyncHandler(async (req, res, next) => {
  const trade = await prisma.trade.findUnique({ where: { id: req.params.id } });
  if (!trade) return res.status(404).json({ message: 'Trade not found' });
  if (trade.ownerId !== req.user._id) return res.status(403).json({ message: 'Forbidden' });
  req.trade = trade;
  next();
});

// GET /data/trades/:id/attachments
router.get('/trades/:id/attachments', asyncHandler(async (req, res) => {
  const list = await attachments.listByTrade(req.params.id);
  res.json(list);
}));

// POST /data/trades/:id/attachments
router.post('/trades/:id/attachments', isAuth, loadOwnTrade, upload.single('file'), asyncHandler(async (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'File is required' });
  const type = detectImageType(req.file.buffer);
  if (!type) return res.status(400).json({ message: 'Unsupported file type' });

  // The folder comes from the database id, the file name and extension from the server
  const dir = tradeDir(req.trade.id);
  const storedName = `${randomUUID()}${type.ext}`;
  const filePath = path.join(dir, storedName);
  await fs.promises.mkdir(dir, { recursive: true });
  await fs.promises.writeFile(filePath, req.file.buffer, { flag: 'wx' });

  try {
    const created = await attachments.create(req.user._id, req.trade.id, {
      filename: storedName,
      originalname: req.file.originalname,
      mimetype: type.mime,
      size: req.file.size,
    });
    res.status(201).json(created);
  } catch (e) {
    await fs.promises.rm(filePath, { force: true });
    throw e;
  }
}));

// DELETE /data/trades/:tradeId/attachments/:attId
router.delete('/trades/:tradeId/attachments/:attId', isAuth, asyncHandler(async (req, res) => {
  const ownerId = req.user._id;
  const { tradeId, attId } = req.params;
  // fetch before delete to know file path
  const att = await prisma.attachment.findUnique({ where: { id: attId } });
  // remove db record (will validate ownership & existence)
  await attachments.remove(ownerId, tradeId, attId);

  // best-effort file removal, always inside the folder of this trade
  try {
    if (att?.url) {
      const filePath = path.join(tradeDir(att.tradeId), path.posix.basename(att.url));
      if (fs.existsSync(filePath)) fs.unlinkSync(filePath);
    }
  } catch (_e) {}
  res.status(204).end();
}));

export default router;
