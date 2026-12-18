import React, { useEffect, useState } from 'react';
import api from '../services/api';
import Button from './Button';
import Modal from './Modal';

const QuoteDialog = ({ request, isOpen, onClose, onSubmitted }) => {
  const [amount, setAmount] = useState('');
  const [message, setMessage] = useState('');
  const [estimatedDays, setEstimatedDays] = useState('1');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [workerProfile, setWorkerProfile] = useState(null);
  const [checkingProfile, setCheckingProfile] = useState(false);
  const [profileChecked, setProfileChecked] = useState(false);
  const [profileError, setProfileError] = useState('');

  useEffect(() => {
    if (!isOpen || !request?._id) return undefined;

    let active = true;
    setCheckingProfile(true);
    setProfileChecked(false);
    setWorkerProfile(null);
    setProfileError('');
    setError('');

    api.get('/workers/me/profile')
      .then(({ data }) => {
        if (active) setWorkerProfile(data.data);
      })
      .catch((requestError) => {
        if (active) {
          setProfileError(
            requestError.response?.data?.message ||
            'Could not check your worker profile. Confirm you are signed in with a worker account.'
          );
        }
      })
      .finally(() => {
        if (active) {
          setCheckingProfile(false);
          setProfileChecked(true);
        }
      });

    return () => {
      active = false;
    };
  }, [isOpen, request?._id]);

  const requestCategoryId = typeof request?.category === 'object'
    ? request.category?._id
    : request?.category;
  const workerCategoryIds = (workerProfile?.categories || []).map((category) => (
    typeof category === 'object' ? category?._id : category
  ));
  const hasMatchingCategory = Boolean(
    requestCategoryId && workerCategoryIds.some((categoryId) => String(categoryId) === String(requestCategoryId))
  );
  const isApproved = workerProfile?.verificationStatus === 'approved';
  const isAvailable = workerProfile?.availability === true;
  const hasEligibility = Boolean(workerProfile && isApproved && isAvailable && hasMatchingCategory);
  const shouldBlockSubmission = profileChecked && !profileError && !hasEligibility;

  const submit = async (event) => {
    event.preventDefault();
    if (shouldBlockSubmission) return;
    setSubmitting(true);
    setError('');
    try {
      await api.post(`/requests/${request._id}/quotes`, {
        amount: Number(amount),
        message,
        estimatedDays: Number(estimatedDays),
      });
      onSubmitted?.();
      onClose();
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not submit quote. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={`Quote: ${request?.title || ''}`}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-slate-500">Send your price and an estimate to the customer.</p>
        <div className="rounded-lg border border-slate-200 bg-slate-50 p-3">
          <p className="text-sm font-semibold text-slate-800">Quote requirements</p>
          {checkingProfile ? (
            <p className="mt-2 text-sm text-slate-600">Checking your worker profile…</p>
          ) : profileError ? (
            <p role="alert" className="mt-2 text-sm text-red-700">
              We couldn’t check your eligibility: {profileError}
            </p>
          ) : (
            <ul className="mt-2 space-y-1 text-sm">
              <li className={isApproved ? 'text-emerald-700' : 'text-amber-700'}>
                {isApproved ? '✓' : '•'} Verification: {isApproved ? 'approved' : workerProfile?.verificationStatus === 'pending' ? 'pending admin approval' : workerProfile?.verificationStatus === 'rejected' ? 'rejected — check the note on your Profile page' : 'not submitted'}
              </li>
              <li className={isAvailable ? 'text-emerald-700' : 'text-amber-700'}>
                {isAvailable ? '✓' : '•'} Availability: {isAvailable ? 'available' : 'not marked as available'}
              </li>
              <li className={hasMatchingCategory ? 'text-emerald-700' : 'text-amber-700'}>
                {hasMatchingCategory ? '✓' : '•'} Service category: {hasMatchingCategory ? `matches ${request?.category?.name || 'this job'}` : `your profile needs the ${request?.category?.name || 'job'} category`}
              </li>
            </ul>
          )}
          {shouldBlockSubmission && (
            <p className="mt-2 text-sm font-medium text-slate-700">
              Update your worker profile or ask an admin to approve your documents, then try again.
            </p>
          )}
          {profileError && (
            <p className="mt-2 text-xs text-slate-600">
              You can still try submitting; the server will return its reason if it cannot accept the quote.
            </p>
          )}
        </div>
        {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">{error}</div>}
        {error.includes('An approved, available worker profile is required') && (
          <p className="-mt-2 text-sm text-slate-600">
            Your verification must be approved, your profile must be available, and its service category must match this job.
          </p>
        )}
        <label className="block text-sm font-semibold text-slate-700">
          Price (₹)
          <input type="number" min="1" step="1" required value={amount} onChange={(event) => setAmount(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500" />
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Estimated days
          <input type="number" min="1" step="1" required value={estimatedDays} onChange={(event) => setEstimatedDays(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500" />
        </label>
        <label className="block text-sm font-semibold text-slate-700">
          Message
          <textarea value={message} onChange={(event) => setMessage(event.target.value)} rows={3} maxLength={1500} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 text-sm outline-none focus:border-blue-500" placeholder="Explain what is included in your quote" />
        </label>
        <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
          <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>Cancel</Button>
          <Button type="submit" disabled={submitting || checkingProfile || shouldBlockSubmission}>
            {submitting ? 'Submitting…' : 'Send quote'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};

export default QuoteDialog;
