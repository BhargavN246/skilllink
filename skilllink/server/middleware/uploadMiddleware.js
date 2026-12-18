import multer from 'multer';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';

export const verificationUploadDirectory = path.resolve(
  path.dirname(fileURLToPath(import.meta.url)),
  '../uploads'
);

const allowedTypes = new Map([
  ['application/pdf', ['.pdf']],
  ['image/jpeg', ['.jpg', '.jpeg']],
  ['image/png', ['.png']]
]);

const storage = multer.diskStorage({
  destination: verificationUploadDirectory,
  filename: (req, file, callback) => {
    callback(null, `${randomUUID()}${path.extname(file.originalname).toLowerCase()}`);
  }
});

export const uploadVerificationDocuments = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 5 },
  fileFilter: (req, file, callback) => {
    const extensions = allowedTypes.get(file.mimetype);
    const extension = path.extname(file.originalname).toLowerCase();
    if (!extensions || !extensions.includes(extension)) {
      const error = new Error('Verification documents must be PDF, JPG, or PNG files');
      error.statusCode = 400;
      callback(error);
      return;
    }
    callback(null, true);
  }
});
