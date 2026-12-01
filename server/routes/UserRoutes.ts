import express from 'express';
import { getThumbnailbyId, getUsersThumbnails } from '../controllers/UserController';
import protect from '../middlewares/auth';
import { validateIdParam } from '../middlewares/validate';

const UserRouter = express.Router();

UserRouter.get('/thumbnails', protect, getUsersThumbnails)
UserRouter.get('/thumbnail/:id', protect, validateIdParam, getThumbnailbyId)

export default UserRouter;
