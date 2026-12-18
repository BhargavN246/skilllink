import mongoose from 'mongoose';

const ServiceRequestSchema = new mongoose.Schema(
  {
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    preferredWorker: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    worker: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    category: { type: mongoose.Schema.Types.ObjectId, ref: 'ServiceCategory', required: true },
    title: { type: String, required: true, trim: true, maxlength: 120 },
    description: { type: String, required: true, trim: true, maxlength: 3000 },
    location: {
      city: { type: String, required: true, trim: true },
      area: { type: String, trim: true, default: '' },
      address: { type: String, trim: true, default: '' }
    },
    preferredSchedule: { type: Date, required: true },
    budgetMin: { type: Number, min: 0, default: null },
    budgetMax: { type: Number, min: 0, default: null },
    status: {
      type: String,
      enum: ['open', 'assigned', 'in_progress', 'awaiting_confirmation', 'completed', 'cancelled'],
      default: 'open',
      index: true
    }
  },
  { timestamps: true }
);

ServiceRequestSchema.index({ status: 1, category: 1, 'location.city': 1, createdAt: -1 });

export default mongoose.model('ServiceRequest', ServiceRequestSchema);
