import mongoose from 'mongoose';

const QuoteSchema = new mongoose.Schema(
  {
    serviceRequest: { type: mongoose.Schema.Types.ObjectId, ref: 'ServiceRequest', required: true, index: true },
    worker: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    amount: { type: Number, required: true, min: 0 },
    message: { type: String, trim: true, maxlength: 1500, default: '' },
    estimatedDays: { type: Number, min: 1, default: null },
    status: { type: String, enum: ['pending', 'accepted', 'rejected'], default: 'pending' }
  },
  { timestamps: true }
);

QuoteSchema.index({ serviceRequest: 1, worker: 1 }, { unique: true });

export default mongoose.model('Quote', QuoteSchema);
