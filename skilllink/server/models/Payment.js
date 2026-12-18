import mongoose from 'mongoose';

const PaymentSchema = new mongoose.Schema(
  {
    serviceRequest: { type: mongoose.Schema.Types.ObjectId, ref: 'ServiceRequest', required: true, unique: true },
    customer: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    worker: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    amount: { type: Number, required: true, min: 0 },
    discount: { type: Number, min: 0, default: 0 },
    promotion: { type: mongoose.Schema.Types.ObjectId, ref: 'Promotion', default: null },
    method: { type: String, enum: ['cash', 'online'], required: true },
    status: { type: String, enum: ['pending', 'paid', 'failed', 'refunded'], default: 'pending', index: true },
    gatewayOrderId: { type: String },
    gatewayReference: { type: String, trim: true, default: '' },
    paidAt: { type: Date, default: null }
  },
  { timestamps: true }
);

PaymentSchema.index({ gatewayOrderId: 1 }, { unique: true, sparse: true });

export default mongoose.model('Payment', PaymentSchema);
