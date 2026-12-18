import express from 'express';
import cors from 'cors';
import path from 'path';
import { fileURLToPath } from 'url';
import authRoutes from './routes/authRoutes.js';
import marketplaceRoutes from './routes/marketplaceRoutes.js';
import { notFound, errorHandler } from './middleware/errorMiddleware.js';

const app = express();

// Resolve paths for ES Modules
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Standard Middlewares
app.use(cors());
app.use(express.json({
  verify: (req, res, buffer) => {
    req.rawBody = buffer;
  }
}));
app.use(express.urlencoded({ extended: true }));

// Welcome API Route
app.get('/', (req, res) => {
  res.json({
    success: true,
    message: 'SkillLink API is running',
    endpoints: {
      authentication: '/api/auth',
      categories: '/api/categories',
      workers: '/api/workers',
      requests: '/api/requests',
      bookings: '/api/bookings'
    }
  });
});

// Mount Routes
app.use('/api/auth', authRoutes);
app.use('/api', marketplaceRoutes);

// Error Handling Middlewares
app.use(notFound);
app.use(errorHandler);

export default app;
