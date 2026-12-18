import dotenv from 'dotenv';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import app from './app.js';
import connectDB from './config/db.js';

const serverDirectory = path.dirname(fileURLToPath(import.meta.url));
const envPath = path.join(serverDirectory, '.env');
const envResult = dotenv.config({ path: envPath });

if (envResult.error && envResult.error.code !== 'ENOENT') {
  console.error(`Could not load server environment file: ${envResult.error.message}`);
  process.exit(1);
}

const PORT = process.env.PORT || 5000;

// Connect to MongoDB
connectDB().then(() => {
  // Start server after successful db connection
  app.listen(PORT, () => {
    console.log(`Server is running in ${process.env.NODE_ENV || 'development'} mode on port ${PORT}`);
  });
}).catch((err) => {
  console.error(`Database connection failed: ${err.message}`);
  process.exit(1);
});
