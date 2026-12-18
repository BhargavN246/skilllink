import mongoose from 'mongoose';
import { createHmac, timingSafeEqual } from 'node:crypto';
import { unlink } from 'node:fs/promises';
import path from 'node:path';
import asyncHandler from '../utils/asyncHandler.js';
import User from '../models/User.js';
import ServiceCategory from '../models/ServiceCategory.js';
import WorkerProfile from '../models/WorkerProfile.js';
import ServiceRequest from '../models/ServiceRequest.js';
import Quote from '../models/Quote.js';
import Review from '../models/Review.js';
import Dispute from '../models/Dispute.js';
import Notification from '../models/Notification.js';
import Message from '../models/Message.js';
import Promotion from '../models/Promotion.js';
import Payment from '../models/Payment.js';
import { verificationUploadDirectory } from '../middleware/uploadMiddleware.js';
import { completedWorkerProfileFilter, getWorkerProfileCompletion } from '../utils/workerProfileCompletion.js';

const fail = (statusCode, message) => {
  const error = new Error(message);
  error.statusCode = statusCode;
  throw error;
};

const paginate = (query) => {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const limit = Math.min(50, Math.max(1, Number.parseInt(query.limit, 10) || 20));
  return { page, limit, skip: (page - 1) * limit };
};

const notify = (recipient, type, message, resourceType, resourceId) =>
  Notification.create({ recipient, type, message, resourceType, resourceId });

const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const requestParticipants = (request, userId) =>
  String(request.customer?._id || request.customer) === String(userId) ||
  String(request.worker?._id || request.worker) === String(userId);

export const listCategories = asyncHandler(async (req, res) => {
  const filter = req.user?.role === 'admin' && req.query.includeInactive === 'true'
    ? {}
    : { isActive: true };
  const categories = await ServiceCategory.find(filter).sort({ name: 1 });
  res.json({ success: true, data: categories });
});

export const createCategory = asyncHandler(async (req, res) => {
  const category = await ServiceCategory.create({
    name: req.body.name,
    description: req.body.description,
    icon: req.body.icon
  });
  res.status(201).json({ success: true, data: category });
});

export const updateCategory = asyncHandler(async (req, res) => {
  const updates = {};
  ['name', 'description', 'icon', 'isActive'].forEach((key) => {
    if (req.body[key] !== undefined) updates[key] = req.body[key];
  });
  const category = await ServiceCategory.findByIdAndUpdate(req.params.categoryId, updates, {
    new: true,
    runValidators: true
  });
  if (!category) fail(404, 'Service category not found');
  res.json({ success: true, data: category });
});

export const listWorkers = asyncHandler(async (req, res) => {
  const { page, limit, skip } = paginate(req.query);
  const filter = { verificationStatus: 'approved', ...completedWorkerProfileFilter };

  if (req.query.city) filter['location.city'] = new RegExp(escapeRegex(req.query.city.trim()), 'i');
  if (req.query.available === 'true') filter.availability = true;
  if (req.query.category) {
    const category = mongoose.isValidObjectId(req.query.category)
      ? req.query.category
      : await ServiceCategory.findOne({ name: new RegExp(`^${escapeRegex(req.query.category.trim())}$`, 'i') }).select('_id');
    if (!category) {
      return res.json({ success: true, data: [], pagination: { page, limit, total: 0, pages: 0 } });
    }
    filter.categories = category._id || category;
  }
  if (req.query.minRating) filter.averageRating = { $gte: Number(req.query.minRating) };
  if (req.query.search) {
    const regex = new RegExp(escapeRegex(req.query.search.trim()), 'i');
    filter.$or = [{ headline: regex }, { bio: regex }, { skills: regex }, { 'location.area': regex }];
  }

  const [profiles, total] = await Promise.all([
    WorkerProfile.find(filter)
      .populate('user', 'name')
      .populate('categories', 'name icon')
      .sort({ averageRating: -1, reviewCount: -1 })
      .skip(skip)
      .limit(limit),
    WorkerProfile.countDocuments(filter)
  ]);
  res.json({
    success: true,
    data: profiles.map((profile) => ({
      ...profile.toObject(),
      profileCompletion: getWorkerProfileCompletion(profile)
    })),
    pagination: { page, limit, total, pages: Math.ceil(total / limit) }
  });
});

export const getWorker = asyncHandler(async (req, res) => {
  const profile = await WorkerProfile.findOne({ user: req.params.workerId })
    .populate('user', 'name')
    .populate('categories', 'name icon');
  if (
    !profile ||
    profile.verificationStatus !== 'approved' ||
    !getWorkerProfileCompletion(profile).isComplete
  ) fail(404, 'Worker profile not found');

  const [reviews, completedWork] = await Promise.all([
    Review.find({ worker: profile.user._id })
      .populate('customer', 'name')
      .populate('serviceRequest', 'title')
      .sort({ createdAt: -1 })
      .limit(10),
    ServiceRequest.find({ worker: profile.user._id, status: 'completed' })
      .select('title category location updatedAt')
      .populate('category', 'name')
      .sort({ updatedAt: -1 })
      .limit(10)
  ]);
  res.json({
    success: true,
    data: {
      profile: {
        ...profile.toObject(),
        profileCompletion: getWorkerProfileCompletion(profile)
      },
      reviews,
      completedWork
    }
  });
});

export const getMyWorkerProfile = asyncHandler(async (req, res) => {
  const profile = await WorkerProfile.findOne({ user: req.user._id })
    .populate('categories', 'name icon');
  const completedWork = profile
    ? await ServiceRequest.find({ worker: req.user._id, status: 'completed' })
      .select('title category location updatedAt')
      .populate('category', 'name')
      .sort({ updatedAt: -1 })
      .limit(10)
    : [];
  res.json({
    success: true,
    data: profile
      ? {
        ...profile.toObject(),
        profileCompletion: getWorkerProfileCompletion(profile),
        completedWork
      }
      : null
  });
});

export const saveWorkerProfile = asyncHandler(async (req, res) => {
  const { headline, bio, categories, skills, experienceYears, location, serviceRadiusKm, availability, documents } = req.body;
  if (!headline || !location?.city) fail(400, 'Headline and city are required');

  const fields = {
    headline,
    bio,
    categories,
    skills,
    experienceYears,
    location,
    serviceRadiusKm,
    availability,
    documents
  };
  Object.keys(fields).forEach((key) => fields[key] === undefined && delete fields[key]);
  if (Array.isArray(documents) && documents.length) {
    fields.verificationStatus = 'pending';
    fields.verificationNote = '';
  }

  const profile = await WorkerProfile.findOneAndUpdate(
    { user: req.user._id },
    { $set: fields, $setOnInsert: { user: req.user._id } },
    { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true }
  ).populate('categories', 'name icon');
  const completedWork = await ServiceRequest.find({ worker: req.user._id, status: 'completed' })
    .select('title category location updatedAt')
    .populate('category', 'name')
    .sort({ updatedAt: -1 })
    .limit(10);
  res.json({
    success: true,
    data: {
      ...profile.toObject(),
      profileCompletion: getWorkerProfileCompletion(profile),
      completedWork
    }
  });
});

export const uploadWorkerDocuments = asyncHandler(async (req, res) => {
  const files = req.files || [];
  if (!files.length) fail(400, 'Upload at least one verification document');
  const profile = await WorkerProfile.findOne({ user: req.user._id });
  if (!profile) {
    await Promise.all(files.map((file) => unlink(file.path)));
    fail(400, 'Create your worker profile before uploading verification documents');
  }

  profile.documents.push(...files.map((file) => ({
    name: file.originalname,
    url: file.filename
  })));
  profile.verificationStatus = 'pending';
  profile.verificationNote = '';
  await profile.save();
  await profile.populate('categories', 'name icon');
  const completedWork = await ServiceRequest.find({ worker: req.user._id, status: 'completed' })
    .select('title category location updatedAt')
    .populate('category', 'name')
    .sort({ updatedAt: -1 })
    .limit(10);
  res.status(201).json({
    success: true,
    data: {
      ...profile.toObject(),
      profileCompletion: getWorkerProfileCompletion(profile),
      completedWork
    }
  });
});

export const listVerificationRequests = asyncHandler(async (req, res) => {
  const { page, limit, skip } = paginate(req.query);
  const status = req.query.status || 'pending';
  const filter = { verificationStatus: status };
  const [profiles, total] = await Promise.all([
    WorkerProfile.find(filter).populate('user', 'name email').populate('categories', 'name').skip(skip).limit(limit).sort({ updatedAt: 1 }),
    WorkerProfile.countDocuments(filter)
  ]);
  res.json({ success: true, data: profiles, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

export const downloadVerificationDocument = asyncHandler(async (req, res, next) => {
  const profile = await WorkerProfile.findById(req.params.profileId).select('user documents');
  if (!profile) fail(404, 'Worker profile not found');
  const document = profile.documents.find((item) => item.url === req.params.filename);
  if (!document) fail(404, 'Verification document not found');
  const filePath = path.join(verificationUploadDirectory, path.basename(document.url));
  res.download(filePath, document.name, (error) => {
    if (error) next(error);
  });
});

export const reviewVerification = asyncHandler(async (req, res) => {
  const { decision, note = '' } = req.body;
  if (!['approved', 'rejected'].includes(decision)) fail(400, 'Decision must be approved or rejected');
  if (decision === 'approved') {
    const profileToApprove = await WorkerProfile.findById(req.params.profileId).select('documents');
    if (!profileToApprove) fail(404, 'Worker profile not found');
    if (!profileToApprove.documents.length) fail(400, 'Worker must submit verification documents before approval');
  }
  const profile = await WorkerProfile.findByIdAndUpdate(
    req.params.profileId,
    { verificationStatus: decision, verificationNote: note },
    { new: true, runValidators: true }
  );
  if (!profile) fail(404, 'Worker profile not found');
  await notify(profile.user, 'verification', `Your worker verification was ${decision}.`, 'workerProfile', profile._id);
  res.json({ success: true, data: profile });
});

export const createServiceRequest = asyncHandler(async (req, res) => {
  const { category, title, description, location, preferredSchedule, budgetMin, budgetMax, preferredWorker } = req.body;
  if (!category || !title || !description || !location?.city || !preferredSchedule) {
    fail(400, 'Category, title, description, city, and preferred schedule are required');
  }
  if (budgetMin != null && budgetMax != null && Number(budgetMin) > Number(budgetMax)) {
    fail(400, 'Minimum budget cannot exceed maximum budget');
  }
  if (Number.isNaN(new Date(preferredSchedule).getTime()) || new Date(preferredSchedule) <= new Date()) {
    fail(400, 'Preferred schedule must be a valid future date');
  }

  const categoryRecord = mongoose.isValidObjectId(category)
    ? await ServiceCategory.findOne({ _id: category, isActive: true })
    : await ServiceCategory.findOne({ name: new RegExp(`^${escapeRegex(String(category).trim())}$`, 'i'), isActive: true });
  if (!categoryRecord) fail(400, 'Select an active service category');

  const requestData = {
    customer: req.user._id,
    category: categoryRecord._id,
    title,
    description,
    location,
    preferredSchedule,
    budgetMin,
    budgetMax
  };
  if (preferredWorker) {
    if (!mongoose.isValidObjectId(preferredWorker)) fail(400, 'Invalid preferred worker');
    if (String(preferredWorker) === String(req.user._id)) fail(400, 'You cannot request your own service');
    const profile = await WorkerProfile.findOne({ user: preferredWorker });
    if (!profile) fail(400, 'The selected professional has not completed a worker profile.');

    const reasons = [];
    const completion = getWorkerProfileCompletion(profile);
    if (!completion.isComplete) {
      reasons.push(`Their profile is incomplete. Missing: ${completion.missingItems.join(', ')}.`);
    }
    if (profile.categories.length && !profile.categories.some((item) => String(item) === String(categoryRecord._id))) {
      reasons.push(`They do not offer ${categoryRecord.name}.`);
    }
    if (profile.verificationStatus !== 'approved') {
      reasons.push(`Their verification is ${profile.verificationStatus.replace('_', ' ')}; admin approval is required.`);
    }
    if (!profile.availability) {
      reasons.push('They have marked themselves unavailable.');
    }
    if (reasons.length) {
      fail(400, `Cannot send this request to the selected professional: ${reasons.join(' ')}`);
    }

    requestData.preferredWorker = preferredWorker;
  }

  const request = await ServiceRequest.create(requestData);
  if (preferredWorker) {
    await notify(preferredWorker, 'service_request', `A customer requested your service: "${request.title}".`, 'serviceRequest', request._id);
  }
  res.status(201).json({ success: true, data: request });
});

export const listServiceRequests = asyncHandler(async (req, res) => {
  const { page, limit, skip } = paginate(req.query);
  const filter = {};
  if (req.user.role === 'customer') filter.customer = req.user._id;
  if (req.user.role === 'worker') {
    filter.status = 'open';
    filter.$or = [{ preferredWorker: null }, { preferredWorker: req.user._id }];
    if (req.query.status && req.query.status !== 'open') fail(403, 'Workers can only browse open requests');
  }
  if (req.user.role === 'admin' && req.query.status) filter.status = req.query.status;
  if (req.query.category && (req.user.role !== 'worker' || !filter.category)) {
    const category = mongoose.isValidObjectId(req.query.category)
      ? req.query.category
      : await ServiceCategory.findOne({ name: new RegExp(`^${escapeRegex(req.query.category.trim())}$`, 'i') }).select('_id');
    if (!category) {
      return res.json({ success: true, data: [], pagination: { page, limit, total: 0, pages: 0 } });
    }
    filter.category = category._id || category;
  }
  if (req.query.city) filter['location.city'] = new RegExp(escapeRegex(req.query.city.trim()), 'i');

  const [requests, total] = await Promise.all([
    ServiceRequest.find(filter)
      .populate('customer', 'name')
      .populate('worker', 'name')
      .populate('category', 'name icon')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    ServiceRequest.countDocuments(filter)
  ]);
  const reviews = req.user.role === 'customer' && requests.length
    ? await Review.find({
      customer: req.user._id,
      serviceRequest: { $in: requests.map((request) => request._id) }
    }).select('serviceRequest rating comment')
    : [];
  const reviewsByRequest = new Map(reviews.map((review) => [String(review.serviceRequest), review]));
  const requestData = requests.map((request) => ({
    ...request.toObject(),
    ...(req.user.role === 'customer'
      ? { review: reviewsByRequest.get(String(request._id)) || null }
      : {})
  }));
  res.json({ success: true, data: requestData, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

export const getServiceRequest = asyncHandler(async (req, res) => {
  const request = await ServiceRequest.findById(req.params.requestId)
    .populate('customer', 'name')
    .populate('worker', 'name')
    .populate('category', 'name icon');
  if (!request) fail(404, 'Service request not found');
  const workerCanViewOpenRequest = req.user.role === 'worker' &&
    request.status === 'open' &&
    (!request.preferredWorker || String(request.preferredWorker) === String(req.user._id));
  if (req.user.role !== 'admin' && !requestParticipants(request, req.user._id) && !workerCanViewOpenRequest) {
    fail(403, 'You cannot view this service request');
  }
  res.json({ success: true, data: request });
});

export const submitQuote = asyncHandler(async (req, res) => {
  const request = await ServiceRequest.findById(req.params.requestId);
  if (!request) fail(404, 'Service request not found');
  if (request.status !== 'open') fail(409, 'This service request is no longer accepting quotes');
  if (request.preferredWorker && String(request.preferredWorker) !== String(req.user._id)) {
    fail(403, 'This service request was sent to another professional');
  }
  const profile = await WorkerProfile.findOne({
    user: req.user._id,
    verificationStatus: 'approved',
    availability: true,
    categories: request.category
  });
  if (!profile) fail(403, 'An approved, available worker profile is required to submit a quote');
  if (String(request.customer) === String(req.user._id)) fail(403, 'You cannot quote on your own request');
  const quote = await Quote.create({
    serviceRequest: request._id,
    worker: req.user._id,
    amount: req.body.amount,
    message: req.body.message,
    estimatedDays: req.body.estimatedDays
  });
  await notify(request.customer, 'quote', `A worker submitted a quote for "${request.title}".`, 'serviceRequest', request._id);
  res.status(201).json({ success: true, data: quote });
});

export const listQuotes = asyncHandler(async (req, res) => {
  const request = await ServiceRequest.findById(req.params.requestId);
  if (!request) fail(404, 'Service request not found');
  if (req.user.role !== 'admin' && String(request.customer) !== String(req.user._id)) {
    fail(403, 'Only the customer who posted this request can view its quotes');
  }
  const quotes = await Quote.find({ serviceRequest: request._id })
    .populate('worker', 'name')
    .sort({ createdAt: -1 });
  res.json({ success: true, data: quotes });
});

export const updateQuote = asyncHandler(async (req, res) => {
  const existingQuote = await Quote.findOne({ _id: req.params.quoteId, worker: req.user._id, status: 'pending' });
  if (!existingQuote) fail(404, 'Pending quote not found');
  const request = await ServiceRequest.findOne({ _id: existingQuote.serviceRequest, status: 'open' });
  if (!request) fail(409, 'This service request is no longer open');

  const updates = {};
  ['amount', 'message', 'estimatedDays'].forEach((key) => {
    if (req.body[key] !== undefined) updates[key] = req.body[key];
  });
  if (!Object.keys(updates).length) fail(400, 'Provide at least one quote field to update');
  const quote = await Quote.findOneAndUpdate(
    { _id: existingQuote._id, worker: req.user._id, status: 'pending' },
    { $set: updates },
    { new: true, runValidators: true }
  );
  if (!quote) fail(404, 'Pending quote not found');
  await notify(request.customer, 'quote_updated', `A worker updated a quote for "${request.title}".`, 'serviceRequest', request._id);
  res.json({ success: true, data: quote });
});

export const acceptQuote = asyncHandler(async (req, res) => {
  const quote = await Quote.findOneAndUpdate(
    { _id: req.params.quoteId, status: 'pending' },
    { $set: { status: 'accepted' } },
    { new: true }
  );
  if (!quote) fail(404, 'Quote not found');
  const request = await ServiceRequest.findOneAndUpdate(
    { _id: quote.serviceRequest, customer: req.user._id, status: 'open' },
    { $set: { worker: quote.worker, status: 'assigned' } },
    { new: true }
  );
  if (!request) {
    await Quote.updateOne({ _id: quote._id, status: 'accepted' }, { $set: { status: 'pending' } });
    fail(409, 'This request is not yours or has already been assigned');
  }

  await Promise.all([
    Quote.updateMany({ serviceRequest: request._id, _id: { $ne: quote._id }, status: 'pending' }, { $set: { status: 'rejected' } }),
    notify(quote.worker, 'quote_accepted', `Your quote for "${request.title}" was accepted.`, 'serviceRequest', request._id)
  ]);
  res.json({ success: true, data: request });
});

export const rejectQuote = asyncHandler(async (req, res) => {
  const quote = await Quote.findById(req.params.quoteId);
  if (!quote) fail(404, 'Quote not found');
  const request = await ServiceRequest.findOne({ _id: quote.serviceRequest, customer: req.user._id, status: 'open' });
  if (!request) fail(404, 'Open service request not found');
  if (quote.status !== 'pending') fail(409, 'This quote is no longer pending');
  quote.status = 'rejected';
  await quote.save();
  await notify(quote.worker, 'quote_rejected', `Your quote for "${request.title}" was not selected.`, 'serviceRequest', request._id);
  res.json({ success: true, data: quote });
});

export const updateRequestStatus = asyncHandler(async (req, res) => {
  const { status } = req.body;
  const request = await ServiceRequest.findById(req.params.requestId);
  if (!request) fail(404, 'Service request not found');

  const isCustomer = String(request.customer) === String(req.user._id);
  const isAssignedWorker = String(request.worker) === String(req.user._id);
  const allowed = (isCustomer && status === 'cancelled' && ['open', 'assigned'].includes(request.status)) ||
    (isAssignedWorker && status === 'in_progress' && request.status === 'assigned') ||
    (isAssignedWorker && status === 'awaiting_confirmation' && request.status === 'in_progress') ||
    (isCustomer && status === 'completed' && request.status === 'awaiting_confirmation');
  if (!allowed && req.user.role !== 'admin') fail(403, 'You cannot make this status change');
  if (req.user.role === 'admin' && !['cancelled', 'completed'].includes(status)) fail(400, 'Admins may cancel or complete a request');

  request.status = status;
  await request.save();
  const recipient = isCustomer ? request.worker : request.customer;
  if (recipient) await notify(recipient, 'request_status', `The request "${request.title}" is now ${status.replace('_', ' ')}.`, 'serviceRequest', request._id);
  res.json({ success: true, data: request });
});

export const listBookings = asyncHandler(async (req, res) => {
  const { page, limit, skip } = paginate(req.query);
  const filter = req.user.role === 'admin'
    ? { status: { $in: ['assigned', 'in_progress', 'awaiting_confirmation', 'completed', 'cancelled'] } }
    : req.user.role === 'worker'
      ? { worker: req.user._id }
      : { customer: req.user._id };
  if (req.query.status) filter.status = req.query.status;

  const [bookings, total] = await Promise.all([
    ServiceRequest.find(filter).populate('customer worker', 'name').populate('category', 'name').sort({ updatedAt: -1 }).skip(skip).limit(limit),
    ServiceRequest.countDocuments(filter)
  ]);
  res.json({ success: true, data: bookings, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

export const createReview = asyncHandler(async (req, res) => {
  const request = await ServiceRequest.findOne({
    _id: req.params.requestId,
    customer: req.user._id,
    status: 'completed'
  });
  if (!request || !request.worker) fail(404, 'Completed booking not found');
  const existingReview = await Review.findOne({ serviceRequest: request._id }).select('_id');
  if (existingReview) fail(409, 'You have already rated this completed booking');
  const review = await Review.create({
    serviceRequest: request._id,
    customer: req.user._id,
    worker: request.worker,
    rating: req.body.rating,
    comment: req.body.comment
  });

  const [rating] = await Review.aggregate([
    { $match: { worker: request.worker } },
    { $group: { _id: '$worker', averageRating: { $avg: '$rating' }, reviewCount: { $sum: 1 } } }
  ]);
  await WorkerProfile.updateOne(
    { user: request.worker },
    { $set: { averageRating: Number(rating.averageRating.toFixed(2)), reviewCount: rating.reviewCount } }
  );
  await notify(request.worker, 'review', `You received a ${review.rating}-star review.`, 'serviceRequest', request._id);
  res.status(201).json({ success: true, data: review });
});

export const listReviews = asyncHandler(async (req, res) => {
  const reviews = await Review.find({ worker: req.params.workerId })
    .populate('customer', 'name')
    .populate('serviceRequest', 'title')
    .sort({ createdAt: -1 });
  res.json({ success: true, data: reviews });
});

export const createDispute = asyncHandler(async (req, res) => {
  const request = await ServiceRequest.findById(req.params.requestId);
  if (!request) fail(404, 'Service request not found');
  if (!requestParticipants(request, req.user._id)) fail(403, 'Only booking participants can open a dispute');
  if (!['assigned', 'in_progress', 'awaiting_confirmation', 'completed'].includes(request.status)) fail(409, 'A dispute cannot be opened for this request status');
  const dispute = await Dispute.create({
    serviceRequest: request._id,
    raisedBy: req.user._id,
    subject: req.body.subject,
    description: req.body.description
  });
  const recipient = String(request.customer) === String(req.user._id) ? request.worker : request.customer;
  if (recipient) await notify(recipient, 'dispute', `A dispute was opened for "${request.title}".`, 'dispute', dispute._id);
  res.status(201).json({ success: true, data: dispute });
});

export const listDisputes = asyncHandler(async (req, res) => {
  const { page, limit, skip } = paginate(req.query);
  let filter = {};
  if (req.user.role !== 'admin') {
    const userRequests = await ServiceRequest.find({ $or: [{ customer: req.user._id }, { worker: req.user._id }] }).distinct('_id');
    filter.serviceRequest = { $in: userRequests };
  } else if (req.query.status) {
    filter.status = req.query.status;
  }
  const [disputes, total] = await Promise.all([
    Dispute.find(filter).populate('serviceRequest', 'title').populate('raisedBy', 'name').sort({ createdAt: -1 }).skip(skip).limit(limit),
    Dispute.countDocuments(filter)
  ]);
  res.json({ success: true, data: disputes, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

export const updateDispute = asyncHandler(async (req, res) => {
  const { status, resolution } = req.body;
  if (!['under_review', 'resolved', 'rejected'].includes(status)) fail(400, 'Invalid dispute status');
  if (['resolved', 'rejected'].includes(status) && !resolution?.trim()) fail(400, 'A resolution note is required');
  const dispute = await Dispute.findByIdAndUpdate(
    req.params.disputeId,
    { status, resolution, resolvedBy: req.user._id },
    { new: true, runValidators: true }
  );
  if (!dispute) fail(404, 'Dispute not found');
  const request = await ServiceRequest.findById(dispute.serviceRequest);
  const recipient = String(request.customer) === String(dispute.raisedBy) ? request.worker : request.customer;
  if (recipient) await notify(recipient, 'dispute_update', `Your dispute was ${status.replace('_', ' ')}.`, 'dispute', dispute._id);
  res.json({ success: true, data: dispute });
});

export const listNotifications = asyncHandler(async (req, res) => {
  const { page, limit, skip } = paginate(req.query);
  const [notifications, total, unread] = await Promise.all([
    Notification.find({ recipient: req.user._id }).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Notification.countDocuments({ recipient: req.user._id }),
    Notification.countDocuments({ recipient: req.user._id, readAt: null })
  ]);
  res.json({ success: true, data: notifications, unread, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

export const listMessages = asyncHandler(async (req, res) => {
  const request = await ServiceRequest.findById(req.params.requestId);
  if (!request) fail(404, 'Service request not found');
  if (!requestParticipants(request, req.user._id)) fail(403, 'Only booking participants can access messages');
  const messages = await Message.find({ serviceRequest: request._id })
    .populate('sender recipient', 'name')
    .sort({ createdAt: 1 });
  res.json({ success: true, data: messages });
});

export const sendMessage = asyncHandler(async (req, res) => {
  const request = await ServiceRequest.findById(req.params.requestId);
  if (!request) fail(404, 'Service request not found');
  if (!request.worker || !requestParticipants(request, req.user._id)) fail(403, 'Messaging is available to assigned booking participants');
  if (!['assigned', 'in_progress', 'awaiting_confirmation', 'completed'].includes(request.status)) fail(409, 'Messaging is unavailable for this booking status');
  const recipient = String(request.customer) === String(req.user._id) ? request.worker : request.customer;
  const message = await Message.create({
    serviceRequest: request._id,
    sender: req.user._id,
    recipient,
    body: req.body.body
  });
  await Promise.all([
    notify(recipient, 'message', `New message about "${request.title}".`, 'serviceRequest', request._id),
    message.populate('sender recipient', 'name')
  ]);
  res.status(201).json({ success: true, data: message });
});

const getPromotionDiscount = (promotion, amount) => {
  let discount = promotion.discountType === 'percentage'
    ? amount * promotion.discountValue / 100
    : promotion.discountValue;
  if (promotion.maxDiscount != null) discount = Math.min(discount, promotion.maxDiscount);
  return Math.min(amount, Math.round(discount * 100) / 100);
};

export const listPromotions = asyncHandler(async (req, res) => {
  const now = new Date();
  const promotions = await Promotion.find({
    isActive: true,
    startsAt: { $lte: now },
    endsAt: { $gte: now },
    $or: [{ usageLimit: null }, { $expr: { $lt: ['$usedCount', '$usageLimit'] } }]
  }).select('code description discountType discountValue maxDiscount minimumSpend startsAt endsAt');
  res.json({ success: true, data: promotions });
});

export const createPromotion = asyncHandler(async (req, res) => {
  const promotion = await Promotion.create({
    ...req.body,
    code: String(req.body.code || '').trim().toUpperCase()
  });
  res.status(201).json({ success: true, data: promotion });
});

export const updatePromotion = asyncHandler(async (req, res) => {
  const updates = {};
  ['code', 'description', 'discountType', 'discountValue', 'maxDiscount', 'minimumSpend', 'usageLimit', 'startsAt', 'endsAt', 'isActive']
    .forEach((key) => {
      if (req.body[key] !== undefined) updates[key] = req.body[key];
    });
  if (updates.code) updates.code = String(updates.code).trim().toUpperCase();
  const promotion = await Promotion.findByIdAndUpdate(req.params.promotionId, updates, { new: true, runValidators: true });
  if (!promotion) fail(404, 'Promotion not found');
  res.json({ success: true, data: promotion });
});

export const validatePromotion = asyncHandler(async (req, res) => {
  const amount = Number(req.body.amount);
  if (!Number.isFinite(amount) || amount <= 0) fail(400, 'A valid payment amount is required');
  const promotion = await Promotion.findOne({
    code: String(req.body.code || '').trim().toUpperCase(),
    isActive: true,
    startsAt: { $lte: new Date() },
    endsAt: { $gte: new Date() },
    $or: [{ usageLimit: null }, { $expr: { $lt: ['$usedCount', '$usageLimit'] } }]
  });
  if (!promotion) fail(404, 'Promotion code is invalid or expired');
  if (amount < promotion.minimumSpend) fail(400, `Minimum spend for this code is ${promotion.minimumSpend}`);
  const discount = getPromotionDiscount(promotion, amount);
  res.json({ success: true, data: { code: promotion.code, amount, discount, total: amount - discount } });
});

export const createPayment = asyncHandler(async (req, res) => {
  const request = await ServiceRequest.findOne({
    _id: req.params.requestId,
    customer: req.user._id,
    status: 'completed'
  });
  if (!request || !request.worker) fail(404, 'Completed booking not found');
  const existingPayment = await Payment.findOne({ serviceRequest: request._id });
  if (existingPayment) fail(409, 'A payment record already exists for this booking');
  const acceptedQuote = await Quote.findOne({ serviceRequest: request._id, worker: request.worker, status: 'accepted' });
  if (!acceptedQuote) fail(409, 'No accepted quote is associated with this booking');
  if (!['cash', 'online'].includes(req.body.method)) fail(400, 'Payment method must be cash or online');
  if (req.body.method === 'online' && (!process.env.RAZORPAY_KEY_ID || !process.env.RAZORPAY_KEY_SECRET)) {
    fail(503, 'Online payments are not configured');
  }

  let promotion;
  let discount = 0;
  if (req.body.promotionCode) {
    promotion = await Promotion.findOneAndUpdate({
      code: String(req.body.promotionCode).trim().toUpperCase(),
      isActive: true,
      startsAt: { $lte: new Date() },
      endsAt: { $gte: new Date() },
      $or: [{ usageLimit: null }, { $expr: { $lt: ['$usedCount', '$usageLimit'] } }]
    }, { $inc: { usedCount: 1 } }, { new: true });
    if (!promotion) fail(400, 'Promotion code is invalid, expired, or fully redeemed');
    if (acceptedQuote.amount < promotion.minimumSpend) {
      await Promotion.updateOne({ _id: promotion._id }, { $inc: { usedCount: -1 } });
      fail(400, `Minimum spend for this code is ${promotion.minimumSpend}`);
    }
    discount = getPromotionDiscount(promotion, acceptedQuote.amount);
  }

  const amount = Math.round((acceptedQuote.amount - discount) * 100) / 100;
  if (amount <= 0) {
    if (promotion) await Promotion.updateOne({ _id: promotion._id }, { $inc: { usedCount: -1 } });
    fail(400, 'Payment amount must be greater than zero');
  }

  let payment;
  let razorpayOrder;
  try {
    if (req.body.method === 'online') {
      const credentials = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64');
      const gatewayResponse = await fetch('https://api.razorpay.com/v1/orders', {
        method: 'POST',
        headers: {
          Authorization: `Basic ${credentials}`,
          'Content-Type': 'application/json'
        },
        signal: AbortSignal.timeout(10000),
        body: JSON.stringify({
          amount: Math.round(amount * 100),
          currency: 'INR',
          receipt: String(request._id),
          notes: { serviceRequestId: String(request._id) }
        })
      });
      razorpayOrder = await gatewayResponse.json();
      if (!gatewayResponse.ok) {
        fail(502, razorpayOrder.error?.description || 'Payment provider could not create an order');
      }
    }

    const paymentFields = {
      serviceRequest: request._id,
      customer: request.customer,
      worker: request.worker,
      amount,
      discount,
      promotion: promotion?._id || null,
      method: req.body.method,
      status: 'pending'
    };
    if (razorpayOrder) paymentFields.gatewayOrderId = razorpayOrder.id;
    payment = await Payment.create(paymentFields);
  } catch (error) {
    if (promotion) await Promotion.updateOne({ _id: promotion._id }, { $inc: { usedCount: -1 } });
    throw error;
  }
  res.status(201).json({
    success: true,
    data: payment,
    message: req.body.method === 'online'
      ? 'Payment order created. Payment status will update after a verified Razorpay webhook.'
      : 'Cash payment recorded as pending worker confirmation.',
    ...(razorpayOrder ? {
      gateway: {
        keyId: process.env.RAZORPAY_KEY_ID,
        orderId: razorpayOrder.id,
        amount: razorpayOrder.amount,
        currency: razorpayOrder.currency
      }
    } : {})
  });
});

export const razorpayWebhook = asyncHandler(async (req, res) => {
  const signature = req.get('x-razorpay-signature');
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  if (!webhookSecret) fail(503, 'Payment webhook is not configured');
  if (!signature || !req.rawBody) fail(400, 'Webhook signature or raw request body is missing');

  const expected = createHmac('sha256', webhookSecret).update(req.rawBody).digest();
  let received;
  try {
    received = Buffer.from(signature, 'hex');
  } catch {
    fail(401, 'Invalid payment webhook signature');
  }
  if (received.length !== expected.length || !timingSafeEqual(received, expected)) {
    fail(401, 'Invalid payment webhook signature');
  }

  const event = req.body.event;
  const paymentEntity = req.body.payload?.payment?.entity;
  const orderEntity = req.body.payload?.order?.entity;
  const gatewayOrderId = paymentEntity?.order_id || orderEntity?.id;
  if (!gatewayOrderId || !['payment.captured', 'payment.failed', 'order.paid'].includes(event)) {
    return res.json({ success: true, received: true });
  }

  const payment = await Payment.findOne({ gatewayOrderId, method: 'online' });
  if (!payment || payment.status !== 'pending') {
    return res.json({ success: true, received: true });
  }

  if (event === 'payment.failed') {
    await Payment.updateOne(
      { _id: payment._id, status: 'pending' },
      { $set: { status: 'failed', gatewayReference: paymentEntity?.id || '' } }
    );
  } else {
    const paidAmount = paymentEntity?.amount ?? orderEntity?.amount_paid;
    if (paidAmount !== Math.round(payment.amount * 100)) {
      fail(400, 'Payment amount does not match the order');
    }
    await Payment.updateOne(
      { _id: payment._id, status: 'pending' },
      {
        $set: {
          status: 'paid',
          gatewayReference: paymentEntity?.id || '',
          paidAt: new Date()
        }
      }
    );
    await notify(payment.customer, 'payment', 'Your online payment was confirmed.', 'payment', payment._id);
  }
  res.json({ success: true, received: true });
});

export const listPayments = asyncHandler(async (req, res) => {
  const filter = req.user.role === 'admin'
    ? {}
    : req.user.role === 'worker'
      ? { worker: req.user._id }
      : { customer: req.user._id };
  const payments = await Payment.find(filter).populate('serviceRequest', 'title').populate('promotion', 'code').sort({ createdAt: -1 });
  res.json({ success: true, data: payments });
});

export const listUsers = asyncHandler(async (req, res) => {
  const { page, limit, skip } = paginate(req.query);
  const filter = {};
  if (req.query.role && ['customer', 'worker', 'admin'].includes(req.query.role)) filter.role = req.query.role;
  if (req.query.search) {
    const regex = new RegExp(escapeRegex(req.query.search.trim()), 'i');
    filter.$or = [{ name: regex }, { email: regex }];
  }
  if (req.query.active === 'true') filter.isActive = true;
  if (req.query.active === 'false') filter.isActive = false;
  const [users, total] = await Promise.all([
    User.find(filter).select('-password').sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter)
  ]);
  res.json({ success: true, data: users, pagination: { page, limit, total, pages: Math.ceil(total / limit) } });
});

export const updateUserStatus = asyncHandler(async (req, res) => {
  if (String(req.user._id) === req.params.userId && req.body.isActive === false) {
    fail(400, 'Administrators cannot disable their own account');
  }
  if (typeof req.body.isActive !== 'boolean') fail(400, 'isActive must be a boolean');
  const user = await User.findByIdAndUpdate(
    req.params.userId,
    { $set: { isActive: req.body.isActive } },
    { new: true, runValidators: true }
  ).select('-password');
  if (!user) fail(404, 'User not found');
  res.json({ success: true, data: user });
});

export const confirmCashPayment = asyncHandler(async (req, res) => {
  const payment = await Payment.findOneAndUpdate(
    { _id: req.params.paymentId, worker: req.user._id, method: 'cash', status: 'pending' },
    { $set: { status: 'paid', paidAt: new Date() } },
    { new: true }
  );
  if (!payment) fail(404, 'Pending cash payment not found');
  await notify(payment.customer, 'payment', 'Your cash payment was marked received.', 'payment', payment._id);
  res.json({ success: true, data: payment });
});

export const markNotificationRead = asyncHandler(async (req, res) => {
  const notification = await Notification.findOneAndUpdate(
    { _id: req.params.notificationId, recipient: req.user._id },
    { $set: { readAt: new Date() } },
    { new: true }
  );
  if (!notification) fail(404, 'Notification not found');
  res.json({ success: true, data: notification });
});

export const getCurrentUser = asyncHandler(async (req, res) => {
  const user = await User.findById(req.user._id).select('-password');
  res.json({ success: true, data: user });
});
