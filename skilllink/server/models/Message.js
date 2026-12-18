import mongoose from 'mongoose';

const MessageSchema = new mongoose.Schema(
  {
    serviceRequest: { type: mongoose.Schema.Types.ObjectId, ref: 'ServiceRequest', required: true, index: true },
    sender: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    recipient: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
    body: { type: String, required: true, trim: true, maxlength: 3000 },
    readAt: { type: Date, default: null }
  },
  { timestamps: true }
);

MessageSchema.index({ serviceRequest: 1, createdAt: 1 });

export default mongoose.model('Message', MessageSchema);
