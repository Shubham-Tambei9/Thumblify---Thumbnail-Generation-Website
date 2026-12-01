import express, { Request, Response } from 'express';
import cors from 'cors';
import 'dotenv/config';
import connectDB from './configs/db';
import mongoose from 'mongoose';
import session from 'express-session';
import MongoStore from 'connect-mongo';
import AuthRouter from './routes/AuthRoutes';
import ThumbnailRouter from './routes/ThumbnailRoutes';
import UserRouter from './routes/UserRoutes';

declare module 'express-session' {
    interface SessionData {
        isLoggedIn: boolean;
        userId: string
    }
}

const app = express();

// Allowed frontends: local dev + live site. Extra origins (comma-separated)
// can be added with the CLIENT_URL environment variable.
const allowedOrigins = [
    'http://localhost:5173',
    'http://localhost:3000',
    'https://thumblify-frontend-nu.vercel.app',
    ...(process.env.CLIENT_URL || '').split(',').map((o) => o.trim()).filter(Boolean),
];

app.use(cors({
    origin: allowedOrigins,
    credentials: true
}));

app.set('trust proxy', 1)

app.use(session({
    secret: process.env.SESSION_SECRET as string,
    resave: false,
    saveUninitialized: false,
    cookie: {
      maxAge: 1000 * 60 * 60 * 24 * 7,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: process.env.NODE_ENV === 'production' ? 'none' : 'lax',
      path: '/'
    }, 
    store: MongoStore.create({
        mongoUrl: process.env.MONGODB_URI as string,
        collectionName: 'sessions'
    })
}))

app.use(express.json());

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

const port = process.env.PORT || 3000;

const startServer = async () => {
  try {
    await connectDB(); // connect to MongoDB first
    app.listen(port, () => {
      console.log(`Server is running at http://localhost:${port}`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
  }
};

startServer();