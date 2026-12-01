import express, { Request, Response } from 'express';
import cors from 'cors';
import session, { Store } from 'express-session';
import mongoose from 'mongoose';
import AuthRouter from './routes/AuthRoutes';
import ThumbnailRouter from './routes/ThumbnailRoutes';
import UserRouter from './routes/UserRoutes';

declare module 'express-session' {
    interface SessionData {
        isLoggedIn: boolean;
        userId: string
    }
}

// Allowed frontends: local dev + live site. Extra origins (comma-separated)
// can be added with the CLIENT_URL environment variable.
const allowedOrigins = [
    'http://localhost:5173',
    'http://localhost:3000',
    'https://thumblify-frontend-nu.vercel.app',
    ...(process.env.CLIENT_URL || '').split(',').map((o) => o.trim()).filter(Boolean),
];

/**
 * Builds the Express app without starting it or connecting to the database,
 * so tests can create it with an in-memory session store.
 */
export const createApp = (sessionStore?: Store) => {
    const app = express();

    app.use(cors({
        origin: allowedOrigins,
        credentials: true
    }));

    app.set('trust proxy', 1)

    app.use(session({
        secret: process.env.SESSION_SECRET || 'dev-only-secret',
        resave: false,
        saveUninitialized: false,
        cookie: {
            maxAge: 1000 * 60 * 60 * 24 * 7,
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
            path: '/'
        },
        store: sessionStore,
    }))

    app.use(express.json({ limit: '100kb' }));

    app.get('/', (req: Request, res: Response) => {
        res.send('Server is Live!');
    });

    // Health check for the hosting platform: also reports the database state
    app.get('/health', (req: Request, res: Response) => {
        const dbUp = mongoose.connection.readyState === 1;
        res.status(dbUp ? 200 : 503).json({ status: dbUp ? 'ok' : 'degraded', database: dbUp ? 'connected' : 'disconnected' });
    });

    app.use('/api/auth', AuthRouter)
    app.use('/api/thumbnail', ThumbnailRouter)
    app.use('/api/user', UserRouter)

    return app;
};
