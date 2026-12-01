import express from 'express';
import { loginUser, logoutUser, registerUser, verifyUser } from '../controllers/AuthControllers';
import protect from '../middlewares/auth';
import { loginLimiter, registerLimiter } from '../middlewares/rateLimit';
import { loginSchema, registerSchema, validateBody } from '../middlewares/validate';

const AuthRouter = express.Router();

AuthRouter.post('/register', registerLimiter, validateBody(registerSchema), registerUser)
AuthRouter.post('/login', validateBody(loginSchema), loginLimiter, loginUser)
AuthRouter.get('/verify', protect, verifyUser)
AuthRouter.post('/logout', protect, logoutUser)

export default AuthRouter
