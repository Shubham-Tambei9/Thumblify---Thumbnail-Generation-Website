import 'dotenv/config';
import mongoose from 'mongoose';
import MongoStore from 'connect-mongo';
import connectDB from './configs/db';
import { createApp } from './app';

const port = process.env.PORT || 3000;

const startServer = async () => {
  if (!process.env.SESSION_SECRET && process.env.NODE_ENV === 'production') {
    console.error('SESSION_SECRET is not set. Refusing to start in production.');
    process.exit(1);
  }

  await connectDB();
  if (mongoose.connection.readyState !== 1) {
    // Fail fast with a clear message instead of serving requests with no database
    console.error('Could not connect to MongoDB. Check MONGODB_URI and Atlas network access.');
    process.exit(1);
  }

  // Sessions reuse the same MongoDB connection (one connection pool, not two)
  const sessionStore = MongoStore.create({
    client: mongoose.connection.getClient() as any,
    collectionName: 'sessions',
  });

  const app = createApp(sessionStore);
  app.listen(port, () => {
    console.log(`Server is running at http://localhost:${port}`);
  });
};

startServer();
