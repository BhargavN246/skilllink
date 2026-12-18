import React, { useEffect, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { ArrowRight, BadgeCheck, MapPin, Search, ShieldCheck, Star, Users } from 'lucide-react';
import Navbar from '../components/Navbar';
import api from '../services/api';

const Home = () => {
  const navigate = useNavigate();
  const routeLocation = useLocation();
  const [service, setService] = useState('');
  const [location, setLocation] = useState('');
  const [categories, setCategories] = useState([]);
  const [featured, setFeatured] = useState([]);
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    let active = true;
    Promise.all([api.get('/categories'), api.get('/workers', { params: { limit: 3 } })])
      .then(([categoryResponse, workerResponse]) => {
        if (!active) return;
        setCategories(categoryResponse.data.data || []);
        setFeatured(workerResponse.data.data || []);
      })
      .catch((error) => {
        if (active) setLoadError(error.response?.data?.message || 'Live listings are unavailable. Check that the SkillLink API is running.');
      });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!routeLocation.hash) return;
    document.getElementById(routeLocation.hash.slice(1))?.scrollIntoView({ behavior: 'smooth' });
  }, [routeLocation.hash]);

  const searchWorkers = (event) => {
    event.preventDefault();
    const params = new URLSearchParams();
    if (service.trim()) params.set('search', service.trim());
    if (location.trim()) params.set('city', location.trim());
    navigate(`/workers${params.size ? `?${params.toString()}` : ''}`);
  };

  return (
  <div className="min-h-screen bg-[#f8fafc] text-slate-900">
    <Navbar />

    <main>
      <section className="relative overflow-hidden border-b border-slate-100">
        <div aria-hidden="true" className="pointer-events-none absolute left-1/2 top-10 h-72 w-72 rounded-full bg-blue-100 blur-3xl" />
        <div className="relative mx-auto max-w-7xl px-6 py-16 md:py-24">
          <div className="mx-auto max-w-3xl text-center">
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-blue-100 bg-white px-4 py-2 text-sm font-semibold text-blue-700 shadow-sm">
              <ShieldCheck size={16} /> Verified local professionals
            </div>
            <h1 className="text-4xl font-black tracking-tight text-slate-950 md:text-6xl">
              Find trusted help for<br />
              <span className="text-blue-600">every task.</span>
            </h1>
            <p className="mx-auto mt-5 max-w-2xl text-lg text-slate-600">
              Compare skilled workers near you, request a quote, and get the job done with confidence.
            </p>

            <form onSubmit={searchWorkers} className="mx-auto mt-8 flex max-w-3xl flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-3 shadow-xl shadow-slate-200/60 md:flex-row">
              <div className="flex flex-1 items-center gap-3 px-3">
                <Search size={20} className="text-slate-400" />
                <input value={service} onChange={(event) => setService(event.target.value)} className="w-full bg-transparent py-3 text-sm outline-none placeholder:text-slate-400" placeholder="What service do you need?" aria-label="Service to search for" />
              </div>
              <div className="hidden h-10 w-px self-center bg-slate-200 md:block" />
              <div className="flex items-center gap-3 px-3">
                <MapPin size={20} className="text-slate-400" />
                <input value={location} onChange={(event) => setLocation(event.target.value)} className="w-44 bg-transparent py-3 text-sm outline-none placeholder:text-slate-400" placeholder="Your location" aria-label="Location" />
              </div>
              <button type="submit" className="inline-flex items-center justify-center gap-2 rounded-xl bg-blue-600 px-6 py-3 font-bold text-white transition hover:bg-blue-700 active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 focus-visible:ring-offset-2">
                Search <ArrowRight size={18} />
              </button>
            </form>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-16">
        <div className="mb-8 flex items-end justify-between">
          <div>
            <p className="text-sm font-bold uppercase tracking-widest text-blue-600">Explore</p>
            <h2 className="mt-2 text-3xl font-black">Popular services</h2>
          </div>
          <Link to="/workers" className="hidden text-sm font-bold text-blue-600 hover:text-blue-700 sm:block">View all services →</Link>
        </div>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 lg:grid-cols-6">
          {categories.map((category) => (
            <Link key={category._id} to={`/workers?category=${encodeURIComponent(category._id)}`} className="group rounded-2xl border border-slate-200 bg-white p-5 transition hover:-translate-y-1 hover:border-blue-200 hover:shadow-lg">
              <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-xl bg-slate-50 text-2xl group-hover:bg-blue-50">{category.icon || '🛠️'}</div>
              <h3 className="font-bold">{category.name}</h3>
              <p className="mt-1 text-xs text-slate-500">Explore professionals</p>
            </Link>
          ))}
        </div>
        {!categories.length && loadError && <p role="status" className="mt-4 text-sm text-slate-500">{loadError}</p>}
      </section>

      <section className="border-y border-slate-100 bg-white">
        <div id="how-it-works" className="mx-auto max-w-7xl px-6 py-12">
          <div className="mb-7 text-center">
            <p className="text-sm font-bold uppercase tracking-widest text-blue-600">Simple and transparent</p>
            <h2 className="mt-2 text-3xl font-black">How SkillLink works</h2>
          </div>
          <div className="grid gap-5 md:grid-cols-3">
            {[
              ['01', 'Describe your task', 'Tell us what you need, where you are, and when it works for you.'],
              ['02', 'Compare professionals', 'Review verified worker profiles, ratings, availability, and quotes.'],
              ['03', 'Book with confidence', 'Choose a professional, track the work, and leave a review afterward.'],
            ].map(([number, title, description]) => (
              <div key={number} className="rounded-2xl border border-slate-100 bg-slate-50 p-5">
                <span className="text-sm font-black text-blue-600">{number}</span>
                <h3 className="mt-2 font-bold">{title}</h3>
                <p className="mt-1 text-sm leading-6 text-slate-500">{description}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-16">
        <div className="mb-8">
          <p className="text-sm font-bold uppercase tracking-widest text-blue-600">Top rated</p>
          <h2 className="mt-2 text-3xl font-black">Professionals near you</h2>
        </div>
        {loadError && <p role="status" className="mb-4 text-sm text-slate-500">{loadError}</p>}
        <div className="grid gap-5 md:grid-cols-3">
          {featured.map((worker) => (
            <article key={worker._id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center gap-4">
                <div className="flex h-14 w-14 items-center justify-center rounded-full bg-gradient-to-br from-blue-400 to-indigo-600 text-lg font-black text-white">{(worker.user?.name || 'W').split(' ').map((part) => part[0]).slice(0, 2).join('').toUpperCase()}</div>
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5">
                    <h3 className="font-bold">{worker.user?.name || 'SkillLink professional'}</h3>
                    <BadgeCheck size={17} className="fill-blue-600 text-white" />
                  </div>
                  <p className="text-sm text-slate-500">{worker.headline}</p>
                </div>
              </div>
              <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4 text-sm">
                <span className="flex items-center gap-1 text-slate-500"><MapPin size={14} /> {[worker.location?.area, worker.location?.city].filter(Boolean).join(', ')}</span>
                <span className="flex items-center gap-1 font-bold"><Star size={15} className="fill-amber-400 text-amber-400" /> {Number(worker.averageRating || 0).toFixed(1)}</span>
              </div>
              <Link to={`/workers?workerId=${worker.user?._id}`} className="mt-4 block rounded-lg bg-slate-100 py-2.5 text-center text-sm font-bold text-slate-700 hover:bg-blue-50 hover:text-blue-700">View profile</Link>
            </article>
          ))}
        </div>
        {!featured.length && !loadError && <p className="text-sm text-slate-500">No verified professionals have joined yet.</p>}
      </section>

      <section className="mx-auto max-w-7xl px-6 pb-16">
        <div className="relative overflow-hidden rounded-3xl bg-slate-950 px-8 py-10 md:flex md:items-center md:justify-between md:px-12">
          <div>
            <p className="text-sm font-bold uppercase tracking-widest text-blue-400">Join the network</p>
            <h2 className="mt-2 text-3xl font-black text-white">Are you a skilled professional?</h2>
            <p className="mt-2 text-slate-400">Create a profile and connect with customers in your area.</p>
          </div>
          <Link to="/register" className="mt-6 inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 font-bold text-slate-950 hover:bg-blue-50 md:mt-0">
            Become a worker <Users size={18} />
          </Link>
        </div>
      </section>
    </main>
  </div>
);
};

export default Home;
