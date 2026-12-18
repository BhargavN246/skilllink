import React, { useEffect, useState } from 'react';
import { BadgeCheck, MapPin, Search, SlidersHorizontal, Star } from 'lucide-react';
import { useSearchParams } from 'react-router-dom';
import Navbar from '../components/Navbar';
import Modal from '../components/Modal';
import Button from '../components/Button';
import ServiceRequestDialog from '../components/ServiceRequestDialog';
import api from '../services/api';

const Workers = () => {
  const [searchParams, setSearchParams] = useSearchParams();
  const [query, setQuery] = useState(searchParams.get('search') || '');
  const [category, setCategory] = useState(searchParams.get('category') || '');
  const [city, setCity] = useState(searchParams.get('city') || '');
  const [minRating, setMinRating] = useState('');
  const [availableOnly, setAvailableOnly] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [workers, setWorkers] = useState([]);
  const [categories, setCategories] = useState([]);
  const [selectedWorker, setSelectedWorker] = useState(null);
  const [workerDetails, setWorkerDetails] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);
  const [requestWorker, setRequestWorker] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    api.get('/workers', {
      params: {
        ...(query.trim() ? { search: query.trim() } : {}),
        ...(category ? { category } : {}),
        ...(city.trim() ? { city: city.trim() } : {}),
        ...(minRating ? { minRating } : {}),
        ...(availableOnly ? { available: true } : {}),
      },
    })
      .then(({ data }) => { if (active) setWorkers(data.data || []); })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || 'Could not load professionals. Make sure the SkillLink API and MongoDB are running.');
      })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [availableOnly, category, city, minRating, query, refreshKey]);

  useEffect(() => {
    let active = true;
    api.get('/categories')
      .then(({ data }) => { if (active) setCategories(data.data || []); })
      .catch(() => { if (active) setCategories([]); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const workerId = searchParams.get('workerId');
    if (!workerId) return;
    let active = true;
    setDetailsLoading(true);
    api.get(`/workers/${workerId}`)
      .then(({ data }) => {
        if (active) {
          setSelectedWorker(data.data.profile);
          setWorkerDetails(data.data);
        }
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || 'Could not load this worker profile.');
      })
      .finally(() => {
        if (active) {
          setDetailsLoading(false);
          setSearchParams((current) => {
            const next = new URLSearchParams(current);
            next.delete('workerId');
            return next;
          }, { replace: true });
        }
      });
    return () => { active = false; };
  }, [searchParams, setSearchParams]);

  const openProfile = async (worker) => {
    setSelectedWorker(worker);
    setWorkerDetails(null);
    setDetailsLoading(true);
    try {
      const { data } = await api.get(`/workers/${worker.user?._id || worker.user}`);
      setWorkerDetails(data.data);
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not load this worker profile.');
      setSelectedWorker(null);
    } finally {
      setDetailsLoading(false);
    }
  };

  const closeProfile = () => {
    setSelectedWorker(null);
    setWorkerDetails(null);
  };

  const resetFilters = () => {
    setQuery('');
    setCategory('');
    setCity('');
    setMinRating('');
    setAvailableOnly(false);
    setSearchParams({});
  };

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <Navbar />
      <main className="mx-auto max-w-7xl px-6 py-10">
        <div>
          <p className="text-sm font-bold uppercase tracking-widest text-blue-600">Marketplace</p>
          <h1 className="mt-2 text-4xl font-black">Find a professional</h1>
          <p className="mt-2 text-slate-500">Search verified workers by service and location.</p>
        </div>

        <div className="mt-8 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm md:flex-row">
          <form
            className="flex flex-1 items-center gap-3 px-3"
            onSubmit={(event) => {
              event.preventDefault();
              setSearchParams({
                ...(query.trim() ? { search: query.trim() } : {}),
                ...(category ? { category } : {}),
                ...(city.trim() ? { city: city.trim() } : {}),
              });
            }}
          >
            <Search size={19} className="shrink-0 text-slate-400" />
            <input value={query} onChange={(event) => setQuery(event.target.value)} className="w-full py-2 text-sm outline-none" placeholder="Search by name or skill" aria-label="Search workers by name or skill" />
            <Button type="submit" size="sm">Search</Button>
          </form>
          <select aria-label="Service category" value={category} onChange={(event) => setCategory(event.target.value)} className="rounded-lg bg-slate-50 px-4 py-3 text-sm font-semibold outline-none focus:ring-2 focus:ring-blue-200">
            <option value="">All services</option>
            {categories.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}
          </select>
          <Button type="button" variant="outline" onClick={() => setFiltersOpen((open) => !open)} aria-expanded={filtersOpen} className="border-slate-200 text-slate-700 hover:bg-slate-100">
            <SlidersHorizontal size={17} className="mr-2" /> {filtersOpen ? 'Hide filters' : 'Filters'}
          </Button>
        </div>

        {filtersOpen && (
          <div className="mt-3 grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 sm:grid-cols-3">
            <label className="text-sm font-semibold text-slate-700">
              City or area
              <input value={city} onChange={(event) => setCity(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2.5 font-normal outline-none focus:border-blue-500" placeholder="e.g. Bengaluru" />
            </label>
            <label className="text-sm font-semibold text-slate-700">
              Minimum rating
              <select value={minRating} onChange={(event) => setMinRating(event.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 outline-none focus:border-blue-500">
                <option value="">Any rating</option>
                <option value="4">4+ stars</option>
                <option value="4.5">4.5+ stars</option>
                <option value="4.8">4.8+ stars</option>
              </select>
            </label>
            <div className="flex items-end justify-between gap-3">
              <label className="flex items-center gap-2 pb-2 text-sm font-medium text-slate-700">
                <input type="checkbox" checked={availableOnly} onChange={(event) => setAvailableOnly(event.target.checked)} className="h-4 w-4 accent-blue-600" />
                Available now
              </label>
              <Button type="button" variant="outline" size="sm" onClick={resetFilters} className="border-slate-200 text-slate-700 hover:bg-slate-100">Clear</Button>
            </div>
          </div>
        )}

        {error && <div role="alert" className="mt-6 flex items-center justify-between gap-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}<button type="button" onClick={() => setRefreshKey((key) => key + 1)} className="font-bold underline">Retry</button></div>}
        <p className="mt-6 text-sm text-slate-500">{loading ? 'Searching professionals…' : `${workers.length} professional${workers.length === 1 ? '' : 's'} found`}</p>

        {!loading && !error && workers.length === 0 && (
          <div className="mt-4 rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
            <h2 className="font-bold">No matching professionals</h2>
            <p className="mt-1 text-sm text-slate-500">Try changing your service, rating, or location filters.</p>
            <Button type="button" variant="outline" onClick={resetFilters} className="mt-4 border-slate-200 text-slate-700">Clear filters</Button>
          </div>
        )}

        <div className="mt-4 grid gap-5 md:grid-cols-2">
          {workers.map((worker) => (
            <article key={worker._id} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm transition hover:border-blue-200 hover:shadow-lg">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 gap-4">
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-blue-400 to-indigo-600 text-xl font-black text-white">
                    {(worker.user?.name || 'W').split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase()}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h2 className="text-lg font-bold">{worker.user?.name || 'SkillLink professional'}</h2>
                      <BadgeCheck size={18} className="fill-blue-600 text-white" aria-label="Verified" />
                      {worker.profileCompletion?.isComplete && (
                        <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-700">
                          Profile complete
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 font-medium text-slate-600">{worker.headline}</p>
                    <p className="mt-1 flex items-center gap-1 text-xs text-slate-500"><MapPin size={13} /> {[worker.location?.area, worker.location?.city].filter(Boolean).join(', ')}</p>
                  </div>
                </div>
                {worker.availability && <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">Available</span>}
                {!worker.availability && <span className="shrink-0 rounded-full bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-700">Unavailable</span>}
              </div>

              {worker.categories?.length > 0 && <div className="mt-4 flex flex-wrap gap-2">{worker.categories.map((item) => <span key={item._id} className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-700">{item.name}</span>)}</div>}
              {!worker.availability && <p className="mt-3 text-sm text-amber-800">This worker has marked themselves unavailable and is not accepting new service requests.</p>}
              <p className="mt-3 line-clamp-2 text-sm text-slate-600">{worker.bio || 'Verified local service professional.'}</p>

              <div className="mt-5 grid grid-cols-3 rounded-xl bg-slate-50 p-4 text-center">
                <div><div className="flex items-center justify-center gap-1 font-black"><Star size={15} className="fill-amber-400 text-amber-400" /> {Number(worker.averageRating || 0).toFixed(1)}</div><div className="mt-1 text-xs text-slate-500">{worker.reviewCount || 0} reviews</div></div>
                <div className="border-x border-slate-200"><div className="font-black">{worker.experienceYears || 0} yrs</div><div className="mt-1 text-xs text-slate-500">Experience</div></div>
                <div><div className="font-black">{worker.serviceRadiusKm} km</div><div className="mt-1 text-xs text-slate-500">Service radius</div></div>
              </div>

              <div className="mt-5 flex gap-3">
                <Button type="button" variant="outline" onClick={() => openProfile(worker)} className="flex-1 border-slate-200 text-slate-700 hover:bg-slate-50">View profile</Button>
                <Button type="button" onClick={() => setRequestWorker(worker)} disabled={!worker.availability} className="flex-1">
                  {worker.availability ? 'Request service' : 'Unavailable'}
                </Button>
              </div>
            </article>
          ))}
        </div>
      </main>

      <Modal isOpen={Boolean(selectedWorker)} onClose={closeProfile} title={workerDetails?.profile?.user?.name || selectedWorker?.user?.name || 'Worker profile'} size="lg">
        {detailsLoading && <p className="py-8 text-center text-sm text-slate-500">Loading profile…</p>}
        {!detailsLoading && workerDetails && (
          <div className="space-y-5">
            <div>
              <p className="font-bold text-slate-900">{workerDetails.profile.headline}</p>
              <p className="mt-1 text-sm text-slate-500">{[workerDetails.profile.location?.area, workerDetails.profile.location?.city].filter(Boolean).join(', ')}</p>
              <p className="mt-2 text-sm font-bold text-amber-700">
                Overall rating: {workerDetails.profile.reviewCount
                  ? `${Number(workerDetails.profile.averageRating).toFixed(1)} / 5 (${workerDetails.profile.reviewCount} review${workerDetails.profile.reviewCount === 1 ? '' : 's'})`
                  : 'No ratings yet'}
              </p>
              <p className={`mt-2 text-sm font-semibold ${workerDetails.profile.availability ? 'text-emerald-700' : 'text-amber-700'}`}>
                {workerDetails.profile.availability ? 'Available for new requests' : 'Unavailable: this worker is not accepting new service requests right now.'}
              </p>
              <p className="mt-4 whitespace-pre-wrap text-sm leading-6 text-slate-700">{workerDetails.profile.bio || 'No biography has been added.'}</p>
            </div>
            <div className="flex flex-wrap gap-2">{(workerDetails.profile.skills || []).map((skill) => <span key={skill} className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold">{skill}</span>)}</div>
            <div className="border-t border-slate-100 pt-4">
              <h3 className="font-bold">Previous work</h3>
              {workerDetails.completedWork?.length ? workerDetails.completedWork.map((work) => (
                <div key={work._id} className="mt-3 rounded-lg bg-slate-50 p-3">
                  <p className="font-semibold">{work.title}</p>
                  <p className="mt-1 text-sm text-slate-600">
                    {work.category?.name || 'Service'} · {[work.location?.area, work.location?.city].filter(Boolean).join(', ')}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">Completed {new Date(work.updatedAt).toLocaleDateString()}</p>
                </div>
              )) : <p className="mt-2 text-sm text-slate-500">No customer-confirmed completed work yet.</p>}
            </div>
            <div className="border-t border-slate-100 pt-4">
              <h3 className="font-bold">Recent reviews</h3>
              {workerDetails.reviews?.length ? workerDetails.reviews.map((review) => (
                <div key={review._id} className="mt-3 rounded-lg bg-slate-50 p-3">
                  <p className="font-semibold">{review.customer?.name || 'Customer'} · {review.rating}/5</p>
                  <p className="mt-1 text-sm text-slate-600">{review.comment || 'No written comment.'}</p>
                </div>
              )) : <p className="mt-2 text-sm text-slate-500">No reviews yet.</p>}
            </div>
            <div className="flex justify-end">
              <Button type="button" onClick={() => { setRequestWorker(selectedWorker); closeProfile(); }}>Request service</Button>
            </div>
          </div>
        )}
        {!detailsLoading && !workerDetails && <p className="text-sm text-slate-500">Could not load this worker’s details.</p>}
      </Modal>

      <ServiceRequestDialog
        isOpen={Boolean(requestWorker)}
        onClose={() => setRequestWorker(null)}
        initialCategory={requestWorker?.categories?.[0]?._id || ''}
        targetWorker={requestWorker}
        onCreated={() => setRequestWorker(null)}
      />
    </div>
  );
};

export default Workers;
