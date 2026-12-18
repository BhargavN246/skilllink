import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { BriefcaseBusiness, CalendarCheck, Clock3, IndianRupee } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import DashboardLayout from '../layouts/DashboardLayout';
import Card from '../components/Card';
import Button from '../components/Button';
import Badge from '../components/Badge';
import ServiceRequestDialog from '../components/ServiceRequestDialog';
import api from '../services/api';

const Dashboard = () => {
  const { user, loading: authLoading } = useAuth();
  const [bookings, setBookings] = useState([]);
  const [requests, setRequests] = useState([]);
  const [payments, setPayments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [requestDialogOpen, setRequestDialogOpen] = useState(false);
  const [bookingActionId, setBookingActionId] = useState('');
  const [bookingActionErrors, setBookingActionErrors] = useState({});
  const [reviewDrafts, setReviewDrafts] = useState({});

  const loadDashboard = useCallback(async () => {
    if (!user || authLoading) return;
    setLoading(true);
    setError('');
    try {
      const [bookingResponse, requestResponse, paymentResponse] = await Promise.all([
        api.get('/bookings'),
        api.get('/requests'),
        api.get('/payments'),
      ]);
      setBookings(bookingResponse.data.data || []);
      setRequests(requestResponse.data.data || []);
      setPayments(paymentResponse.data.data || []);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not load your dashboard. Check that the API and MongoDB are running.');
    } finally {
      setLoading(false);
    }
  }, [authLoading, user]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const activeBookings = bookings.filter((item) => ['assigned', 'in_progress', 'awaiting_confirmation'].includes(item.status));
  const futureBookings = bookings.filter((item) => item.status === 'assigned' && new Date(item.preferredSchedule) > new Date());
  const openRequests = requests.filter((item) => item.status === 'open');
  const paidTotal = useMemo(
    () => payments.filter((payment) => payment.status === 'paid').reduce((total, payment) => total + payment.amount, 0),
    [payments]
  );
  const recent = useMemo(() => {
    if (user?.role === 'worker') {
      return [...activeBookings, ...openRequests].sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt));
    }
    return [...requests].sort((a, b) => new Date(b.updatedAt || b.createdAt) - new Date(a.updatedAt || a.createdAt));
  }, [activeBookings, openRequests, requests, user?.role]);

  const changeBookingStatus = async (item, status) => {
    setBookingActionId(item._id);
    setBookingActionErrors((current) => ({ ...current, [item._id]: '' }));
    try {
      await api.patch(`/requests/${item._id}/status`, { status });
      await loadDashboard();
    } catch (requestError) {
      setBookingActionErrors((current) => ({
        ...current,
        [item._id]: requestError.response?.data?.message || 'Could not update this booking.'
      }));
    } finally {
      setBookingActionId('');
    }
  };

  const submitReview = async (event, item) => {
    event.preventDefault();
    setBookingActionId(item._id);
    setBookingActionErrors((current) => ({ ...current, [item._id]: '' }));
    const draft = reviewDrafts[item._id] || { rating: '5', comment: '' };
    try {
      await api.post(`/requests/${item._id}/reviews`, {
        rating: Number(draft.rating),
        comment: draft.comment
      });
      await loadDashboard();
    } catch (requestError) {
      setBookingActionErrors((current) => ({
        ...current,
        [item._id]: requestError.response?.data?.message || 'Could not submit your rating.'
      }));
    } finally {
      setBookingActionId('');
    }
  };

  const stats = user?.role === 'worker'
    ? [
      ['Active bookings', activeBookings.length, BriefcaseBusiness, 'text-blue-400'],
      ['Upcoming', futureBookings.length, CalendarCheck, 'text-emerald-400'],
      ['Open opportunities', openRequests.length, Clock3, 'text-amber-400'],
      ['Earnings received', `₹${paidTotal.toLocaleString('en-IN')}`, IndianRupee, 'text-violet-400'],
    ]
    : [
      ['Active bookings', activeBookings.length, BriefcaseBusiness, 'text-blue-400'],
      ['Upcoming', futureBookings.length, CalendarCheck, 'text-emerald-400'],
      ['Open requests', openRequests.length, Clock3, 'text-amber-400'],
      ['Paid', `₹${paidTotal.toLocaleString('en-IN')}`, IndianRupee, 'text-violet-400'],
    ];

  return (
    <DashboardLayout>
      <div className="space-y-8">
        <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <h1 className="text-3xl font-extrabold tracking-tight text-slate-100">Hello, {user?.name}!</h1>
            <p className="mt-1 text-sm text-slate-400">
              {user?.role === 'worker' ? 'Manage bookings and find new service opportunities.' : 'Track your service requests and bookings.'}
            </p>
          </div>
          {user?.role === 'worker' ? (
            <Link to="/jobs" className="inline-flex items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow-lg shadow-indigo-600/30 transition hover:-translate-y-0.5 hover:bg-indigo-500 active:translate-y-0 active:scale-[0.98]">Browse jobs</Link>
          ) : (
            <Button type="button" onClick={() => setRequestDialogOpen(true)}>Post a service request</Button>
          )}
        </div>

        {error && <div role="alert" className="flex flex-col gap-3 rounded-xl border border-red-500/30 bg-red-500/10 p-4 text-sm text-red-300 sm:flex-row sm:items-center sm:justify-between">{error}<Button type="button" size="sm" variant="outline" onClick={loadDashboard}>Retry</Button></div>}

        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {stats.map(([label, value, Icon, color]) => (
            <Card key={label} className="bg-slate-900/60">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-bold uppercase tracking-widest text-slate-500">{label}</p>
                  <p className="mt-2 text-2xl font-black text-white">{loading ? '—' : value}</p>
                </div>
                <Icon className={color} size={24} />
              </div>
            </Card>
          ))}
        </div>

        <Card title="Service activity and bookings" subtitle="Track requests, confirm completed work, and rate workers">
          {loading && <p className="text-sm text-slate-400">Loading your activity…</p>}
          {!loading && !error && recent.length === 0 && (
            <div className="rounded-xl border border-dashed border-slate-700 p-6 text-center">
              <p className="font-semibold text-slate-200">{user?.role === 'worker' ? 'No bookings or open jobs yet' : 'No service requests yet'}</p>
              <p className="mt-1 text-sm text-slate-400">{user?.role === 'worker' ? 'Browse open requests to find your next job.' : 'Post your first request to get quotes from professionals.'}</p>
              {user?.role === 'worker' ? <Link to="/jobs" className="mt-4 inline-flex items-center justify-center rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white transition hover:bg-indigo-500">Browse jobs</Link> : <Button type="button" size="sm" onClick={() => setRequestDialogOpen(true)} className="mt-4">Post a request</Button>}
            </div>
          )}
          {!loading && recent.length > 0 && (
            <div className="space-y-3">
              {recent.map((item) => {
                const reviewDraft = reviewDrafts[item._id] || { rating: '5', comment: '' };
                const statusVariant = item.status === 'completed'
                  ? 'success'
                  : ['open', 'awaiting_confirmation'].includes(item.status) ? 'warning' : 'primary';

                return (
                  <div key={item._id} className="rounded-xl border border-slate-800 p-4">
                    <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
                      <Link to="/jobs" className="min-w-0 flex-1">
                        <p className="font-bold text-slate-100">{item.title}</p>
                        <p className="mt-1 text-xs text-slate-500">
                          {item.category?.name || 'Service'} · {[item.location?.area, item.location?.city].filter(Boolean).join(', ')}
                        </p>
                      </Link>
                      <Badge variant={statusVariant}>{item.status.replace('_', ' ')}</Badge>
                    </div>

                    {user?.role === 'worker' && item.status === 'assigned' && (
                      <Button type="button" size="sm" className="mt-3" disabled={bookingActionId === item._id} onClick={() => changeBookingStatus(item, 'in_progress')}>
                        Start work
                      </Button>
                    )}
                    {user?.role === 'worker' && item.status === 'in_progress' && (
                      <Button type="button" size="sm" className="mt-3" disabled={bookingActionId === item._id} onClick={() => changeBookingStatus(item, 'awaiting_confirmation')}>
                        Mark work complete
                      </Button>
                    )}
                    {user?.role === 'worker' && item.status === 'awaiting_confirmation' && (
                      <p className="mt-3 text-sm text-amber-300">Work marked complete. Waiting for the customer to confirm and rate it.</p>
                    )}
                    {user?.role === 'customer' && item.status === 'awaiting_confirmation' && (
                      <div className="mt-3">
                        <p className="mb-2 text-sm text-slate-300">The worker marked this job complete. Confirm once you’re satisfied with the work.</p>
                        <Button type="button" size="sm" disabled={bookingActionId === item._id} onClick={() => changeBookingStatus(item, 'completed')}>
                          Confirm work completed
                        </Button>
                      </div>
                    )}
                    {user?.role === 'customer' && item.status === 'completed' && item.review && (
                      <p className="mt-3 text-sm text-emerald-300">You rated this worker {item.review.rating}/5 stars.</p>
                    )}
                    {user?.role === 'customer' && item.status === 'completed' && !item.review && (
                      <form className="mt-4 space-y-3 border-t border-slate-800 pt-4" onSubmit={(event) => submitReview(event, item)}>
                        <p className="text-sm font-semibold text-slate-200">Rate the completed work</p>
                        <label className="block text-xs font-bold uppercase tracking-widest text-slate-400">
                          Rating
                          <select
                            value={reviewDraft.rating}
                            onChange={(event) => setReviewDrafts((current) => ({
                              ...current,
                              [item._id]: { ...reviewDraft, rating: event.target.value }
                            }))}
                            className="mt-1 block w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm text-slate-100"
                          >
                            {[5, 4, 3, 2, 1].map((rating) => <option key={rating} value={rating}>{rating} star{rating === 1 ? '' : 's'}</option>)}
                          </select>
                        </label>
                        <label className="block text-xs font-bold uppercase tracking-widest text-slate-400">
                          Comment (optional)
                          <textarea
                            value={reviewDraft.comment}
                            onChange={(event) => setReviewDrafts((current) => ({
                              ...current,
                              [item._id]: { ...reviewDraft, comment: event.target.value }
                            }))}
                            maxLength={1500}
                            rows={3}
                            className="mt-1 block w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-sm font-normal text-slate-100"
                            placeholder="Share your experience with this worker"
                          />
                        </label>
                        <Button type="submit" size="sm" disabled={bookingActionId === item._id}>
                          {bookingActionId === item._id ? 'Submitting…' : 'Submit rating'}
                        </Button>
                      </form>
                    )}
                    {bookingActionErrors[item._id] && (
                      <p role="alert" className="mt-3 text-sm text-red-300">{bookingActionErrors[item._id]}</p>
                    )}
                  </div>
                );
              })}
            </div>
          )}
          {!loading && error && <p className="text-sm text-slate-400">Activity is unavailable until the API connection is restored.</p>}
          <div className="mt-5 border-t border-slate-800 pt-4">
            <Link to="/jobs" className="text-sm font-bold text-blue-400 hover:text-blue-300">View all requests and bookings →</Link>
          </div>
        </Card>
      </div>
      <ServiceRequestDialog
        isOpen={requestDialogOpen}
        onClose={() => setRequestDialogOpen(false)}
        onCreated={loadDashboard}
      />
    </DashboardLayout>
  );
};

export default Dashboard;
