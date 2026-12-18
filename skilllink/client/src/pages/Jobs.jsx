import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarDays, IndianRupee, MapPin, Plus, Search } from 'lucide-react';
import { Link } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Button from '../components/Button';
import Modal from '../components/Modal';
import QuoteDialog from '../components/QuoteDialog';
import ServiceRequestDialog from '../components/ServiceRequestDialog';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';

const Jobs = () => {
  const { user, loading: authLoading } = useAuth();
  const [query, setQuery] = useState('');
  const [requests, setRequests] = useState([]);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [quoteRequest, setQuoteRequest] = useState(null);
  const [postOpen, setPostOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [expandedQuotesRequestId, setExpandedQuotesRequestId] = useState('');
  const [quotesByRequest, setQuotesByRequest] = useState({});
  const [quotesLoaded, setQuotesLoaded] = useState({});
  const [quotesLoading, setQuotesLoading] = useState({});
  const [quoteErrors, setQuoteErrors] = useState({});
  const [quoteActionId, setQuoteActionId] = useState('');

  const loadRequests = useCallback(async () => {
    if (authLoading) return;
    if (!user) {
      setRequests([]);
      setLoading(false);
      setError('');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/requests');
      setRequests(data.data || []);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not load jobs. Check that the API is running.');
    } finally {
      setLoading(false);
    }
  }, [authLoading, user]);

  useEffect(() => {
    loadRequests();
  }, [loadRequests]);

  const loadQuotes = async (requestId, force = false) => {
    if (quotesLoaded[requestId] && !force) return;
    setQuotesLoading((current) => ({ ...current, [requestId]: true }));
    setQuoteErrors((current) => ({ ...current, [requestId]: '' }));
    try {
      const { data } = await api.get(`/requests/${requestId}/quotes`);
      setQuotesByRequest((current) => ({ ...current, [requestId]: data.data || [] }));
      setQuotesLoaded((current) => ({ ...current, [requestId]: true }));
    } catch (requestError) {
      setQuoteErrors((current) => ({
        ...current,
        [requestId]: requestError.response?.data?.message || 'Could not load quotes for this request.'
      }));
    } finally {
      setQuotesLoading((current) => ({ ...current, [requestId]: false }));
    }
  };

  const toggleQuotes = (requestId) => {
    if (expandedQuotesRequestId === requestId) {
      setExpandedQuotesRequestId('');
      return;
    }
    setExpandedQuotesRequestId(requestId);
    loadQuotes(requestId);
  };

  const decideQuote = async (requestId, quoteId, decision) => {
    setQuoteActionId(quoteId);
    setQuoteErrors((current) => ({ ...current, [requestId]: '' }));
    try {
      await api.post(`/quotes/${quoteId}/${decision}`);
      await loadRequests();
      await loadQuotes(requestId, true);
    } catch (requestError) {
      setQuoteErrors((current) => ({
        ...current,
        [requestId]: requestError.response?.data?.message || `Could not ${decision} this quote.`
      }));
    } finally {
      setQuoteActionId('');
    }
  };

  const visible = useMemo(() => requests.filter((request) => {
    const text = `${request.title} ${request.description} ${request.category?.name || ''} ${request.location?.city || ''} ${request.location?.area || ''}`;
    return text.toLowerCase().includes(query.trim().toLowerCase());
  }), [query, requests]);

  const isWorker = user?.role === 'worker';
  const isCustomer = user?.role === 'customer';

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar />
      <main className="mx-auto max-w-7xl px-6 py-10">
        <div className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
          <div>
            <p className="text-sm font-bold uppercase tracking-widest text-blue-600">Job board</p>
            <h1 className="mt-2 text-4xl font-black">{isWorker ? 'Available jobs' : 'Your service requests'}</h1>
            <p className="mt-2 text-slate-500">{isWorker ? 'Find open requests and send customers a quote.' : 'Review quotes and track the services you have requested.'}</p>
          </div>
          {isCustomer && (
            <Button type="button" onClick={() => setPostOpen(true)} className="gap-2">
              <Plus size={18} /> Post a job
            </Button>
          )}
        </div>

        {!user && !authLoading && (
          <div className="mt-8 rounded-2xl border border-blue-100 bg-white p-8 text-center">
            <h2 className="text-xl font-bold">Sign in to access the job board</h2>
            <p className="mt-2 text-sm text-slate-500">Customers can manage requests; verified workers can browse open jobs and send quotes.</p>
            <div className="mt-5 flex justify-center gap-3">
              <Link to="/login" className="inline-flex items-center justify-center rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white transition hover:bg-indigo-500">Sign in</Link>
              <Link to="/register" className="inline-flex items-center justify-center rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 transition hover:bg-slate-100">Create account</Link>
            </div>
          </div>
        )}

        {user && (
          <>
            <div className="mt-8 flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4">
              <Search size={18} className="shrink-0 text-slate-400" />
              <input value={query} onChange={(event) => setQuery(event.target.value)} className="w-full py-3 text-sm outline-none" placeholder="Search jobs by category or location" aria-label="Search jobs" />
              {query && <Button type="button" variant="outline" size="sm" onClick={() => setQuery('')} className="border-slate-200 text-slate-700">Clear</Button>}
            </div>

            {error && <div role="alert" className="mt-5 flex items-center justify-between gap-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}<button type="button" onClick={loadRequests} className="font-bold underline">Retry</button></div>}
            <div className="mt-5 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-slate-500">{loading ? 'Loading requests…' : `${visible.length} request${visible.length === 1 ? '' : 's'} found`}</p>
              {isWorker && (
                <Button type="button" variant="outline" size="sm" onClick={loadRequests} disabled={loading} className="border-slate-200 text-slate-700">
                  {loading ? 'Refreshing…' : 'Refresh jobs'}
                </Button>
              )}
            </div>
            {isWorker && (
              <p className="mt-2 text-xs text-slate-500">
                Only open requests available to you are shown. Requests sent directly to another worker or already assigned are not listed.
              </p>
            )}

            {!loading && !error && visible.length === 0 && (
              <div className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
                <h2 className="font-bold">{query ? 'No matching jobs' : isWorker ? 'No open jobs right now' : 'No service requests yet'}</h2>
                <p className="mt-1 text-sm text-slate-500">{query ? 'Try another search.' : isWorker ? 'Check back soon for new customer requests.' : 'Post a request and receive quotes from local professionals.'}</p>
                {isCustomer && !query && <Button type="button" onClick={() => setPostOpen(true)} className="mt-4">Post a job</Button>}
                {query && <Button type="button" variant="outline" onClick={() => setQuery('')} className="mt-4 border-slate-200 text-slate-700">Clear search</Button>}
              </div>
            )}

            <div className="mt-5 space-y-4">
              {visible.map((request) => (
                <article key={request._id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-blue-200">
                  <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-bold">{request.title}</h2>
                        <span className={`rounded-full px-2 py-1 text-xs font-bold ${request.status === 'open' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-700'}`}>{request.status.replace('_', ' ')}</span>
                      </div>
                      <p className="mt-2 text-sm text-slate-500">{request.category?.name || 'Service'}{request.customer?.name ? ` · Posted by ${request.customer.name}` : ''}</p>
                      <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-500">
                        <span className="flex items-center gap-1"><MapPin size={14} /> {[request.location?.area, request.location?.city].filter(Boolean).join(', ')}</span>
                        <span className="flex items-center gap-1"><CalendarDays size={14} /> {new Date(request.preferredSchedule).toLocaleString()}</span>
                        <span className="flex items-center gap-1"><IndianRupee size={14} /> {request.budgetMin != null || request.budgetMax != null ? `${request.budgetMin ?? '—'} - ${request.budgetMax ?? '—'}` : 'Budget flexible'}</span>
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-3">
                      <Button type="button" variant="outline" onClick={() => setSelectedRequest(request)} className="border-slate-200 text-slate-700 hover:bg-slate-50">View details</Button>
                      {isWorker && request.status === 'open' && <Button type="button" onClick={() => setQuoteRequest(request)}>Send quote</Button>}
                      {isCustomer && (
                        <Button type="button" variant="outline" onClick={() => toggleQuotes(request._id)} className="border-slate-200 text-slate-700 hover:bg-slate-50">
                          {expandedQuotesRequestId === request._id ? 'Hide quotes' : `View quotes${quotesLoaded[request._id] ? ` (${quotesByRequest[request._id]?.length || 0})` : ''}`}
                        </Button>
                      )}
                    </div>
                  </div>
                  {isCustomer && expandedQuotesRequestId === request._id && (
                    <div className="mt-5 border-t border-slate-100 pt-4">
                      <h3 className="font-bold text-slate-800">Quotes for this request</h3>
                      {quotesLoading[request._id] && <p className="mt-2 text-sm text-slate-500">Loading quotes…</p>}
                      {quoteErrors[request._id] && <p role="alert" className="mt-2 text-sm text-red-700">{quoteErrors[request._id]}</p>}
                      {!quotesLoading[request._id] && !quoteErrors[request._id] && quotesLoaded[request._id] && quotesByRequest[request._id]?.length === 0 && (
                        <p className="mt-2 text-sm text-slate-500">No quotes yet. Workers will appear here when they respond.</p>
                      )}
                      <div className="mt-3 space-y-3">
                        {(quotesByRequest[request._id] || []).map((quote) => (
                          <div key={quote._id} className="rounded-xl border border-slate-200 bg-slate-50 p-4">
                            <div className="flex flex-wrap items-start justify-between gap-3">
                              <div>
                                <p className="font-semibold text-slate-900">{quote.worker?.name || 'Worker'}</p>
                                <p className="mt-1 text-sm text-slate-600">₹{Number(quote.amount).toLocaleString('en-IN')} · {quote.estimatedDays} day{quote.estimatedDays === 1 ? '' : 's'} · {quote.status}</p>
                              </div>
                              <p className="text-xs text-slate-500">{new Date(quote.createdAt).toLocaleString()}</p>
                            </div>
                            {quote.message && <p className="mt-3 whitespace-pre-wrap text-sm text-slate-700">{quote.message}</p>}
                            {request.status === 'open' && quote.status === 'pending' && (
                              <div className="mt-3 flex gap-2">
                                <Button type="button" size="sm" variant="success" disabled={quoteActionId === quote._id} onClick={() => decideQuote(request._id, quote._id, 'accept')}>Accept</Button>
                                <Button type="button" size="sm" variant="outline" disabled={quoteActionId === quote._id} onClick={() => decideQuote(request._id, quote._id, 'reject')} className="border-slate-300 text-slate-700">Decline</Button>
                              </div>
                            )}
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </article>
              ))}
            </div>
          </>
        )}
      </main>

      <ServiceRequestDialog isOpen={postOpen} onClose={() => setPostOpen(false)} onCreated={loadRequests} />
      <QuoteDialog request={quoteRequest} isOpen={Boolean(quoteRequest)} onClose={() => setQuoteRequest(null)} onSubmitted={loadRequests} />
      <Modal isOpen={Boolean(selectedRequest)} onClose={() => setSelectedRequest(null)} title={selectedRequest?.title || 'Request details'} size="lg">
        {selectedRequest && (
          <div className="space-y-4">
            <p className="text-sm font-semibold text-blue-700">{selectedRequest.category?.name || 'Service'} · {selectedRequest.status.replace('_', ' ')}</p>
            <p className="whitespace-pre-wrap text-sm leading-6 text-slate-700">{selectedRequest.description}</p>
            <dl className="grid gap-3 border-t border-slate-100 pt-4 text-sm sm:grid-cols-2">
              <div><dt className="text-slate-500">Location</dt><dd className="mt-1 font-semibold">{[selectedRequest.location?.address, selectedRequest.location?.area, selectedRequest.location?.city].filter(Boolean).join(', ')}</dd></div>
              <div><dt className="text-slate-500">Preferred schedule</dt><dd className="mt-1 font-semibold">{new Date(selectedRequest.preferredSchedule).toLocaleString()}</dd></div>
              <div><dt className="text-slate-500">Budget</dt><dd className="mt-1 font-semibold">₹{selectedRequest.budgetMin ?? '—'} – ₹{selectedRequest.budgetMax ?? '—'}</dd></div>
              {selectedRequest.customer?.name && <div><dt className="text-slate-500">Customer</dt><dd className="mt-1 font-semibold">{selectedRequest.customer.name}</dd></div>}
            </dl>
            {isWorker && selectedRequest.status === 'open' && <div className="flex justify-end border-t border-slate-100 pt-4"><Button type="button" onClick={() => { setQuoteRequest(selectedRequest); setSelectedRequest(null); }}>Send a quote</Button></div>}
          </div>
        )}
      </Modal>
    </div>
  );
};

export default Jobs;
