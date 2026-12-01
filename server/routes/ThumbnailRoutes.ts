import express from 'express';
import { deleteThumbnail, generateThumbnail } from '../controllers/ThumbnailController';
import protect from '../middlewares/auth';
import { generateLimiter } from '../middlewares/rateLimit';
import { generateSchema, validateBody, validateIdParam } from '../middlewares/validate';

const ThumbnailRouter = express.Router();

ThumbnailRouter.post('/generate', protect, generateLimiter, validateBody(generateSchema), generateThumbnail)
ThumbnailRouter.delete('/delete/:id', protect, validateIdParam, deleteThumbnail)

export default ThumbnailRouter;
