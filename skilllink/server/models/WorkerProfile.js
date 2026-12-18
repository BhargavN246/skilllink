import mongoose from 'mongoose';

const WorkerProfileSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    headline: { type: String, required: true, trim: true, maxlength: 120 },
    bio: { type: String, trim: true, maxlength: 2000, default: '' },
    categories: [{ type: mongoose.Schema.Types.ObjectId, ref: 'ServiceCategory' }],
    skills: [{ type: String, trim: true }],
    experienceYears: { type: Number, min: 0, default: 0 },
    location: {
      city: { type: String, required: true, trim: true },
      area: { type: String, trim: true, default: '' },
      address: { type: String, trim: true, default: '' }
    },
    serviceRadiusKm: { type: Number, min: 1, max: 200, default: 15 },
    availability: { type: Boolean, default: true },
    documents: [{
      name: { type: String, required: true, trim: true },
      url: { type: String, required: true, trim: true }
    }],
    verificationStatus: {
      type: String,
      enum: ['not_submitted', 'pending', 'approved', 'rejected'],
      default: 'not_submitted'
    },
    verificationNote: { type: String, trim: true, default: '' },
    averageRating: { type: Number, min: 0, max: 5, default: 0 },
    reviewCount: { type: Number, min: 0, default: 0 }
  },
  { timestamps: true }
);

WorkerProfileSchema.index({ 'location.city': 1, categories: 1, averageRating: -1 });

export default mongoose.model('WorkerProfile', WorkerProfileSchema);
