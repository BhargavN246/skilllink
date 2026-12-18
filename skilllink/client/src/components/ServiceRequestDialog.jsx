import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import api from '../services/api';
import Button from './Button';
import Modal from './Modal';

const initialForm = {
  category: '',
  title: '',
  description: '',
  city: '',
  area: '',
  address: '',
  preferredSchedule: '',
  budgetMin: '',
  budgetMax: '',
};

const toLocalDateTime = (date) => {
  const offset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - offset).toISOString().slice(0, 16);
};

const ServiceRequestDialog = ({ isOpen, onClose, onCreated, initialCategory = '', targetWorker = null }) => {
  const { user, loading: authLoading } = useAuth();
  const navigate = useNavigate();
  const [form, setForm] = useState(initialForm);
  const [categories, setCategories] = useState([]);
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (authLoading) return;
    if (!user) {
      onClose();
      navigate('/login', { state: { from: window.location.pathname } });
      return;
    }
    if (user.role !== 'customer') {
      onClose();
      navigate(user.role === 'worker' ? '/jobs' : '/dashboard');
      return;
    }

    let active = true;
    setLoadingCategories(true);
    api.get('/categories')
      .then(({ data }) => {
        if (!active) return;
        const items = data.data || [];
        setCategories(items);
        const match = items.find((item) => item._id === initialCategory || item.name.toLowerCase() === initialCategory.toLowerCase());
        setForm((current) => ({ ...current, category: match?._id || current.category }));
      })
      .catch((requestError) => {
        if (active) setError(requestError.response?.data?.message || 'Could not load service categories. Check that the API is running.');
      })
      .finally(() => {
        if (active) setLoadingCategories(false);
      });

    return () => { active = false; };
  }, [authLoading, initialCategory, isOpen, navigate, onClose, user]);

  const update = (event) => {
    const { name, value } = event.target;
    setForm((current) => ({ ...current, [name]: value }));
    setError('');
  };

  const submit = async (event) => {
    event.preventDefault();
    if (form.budgetMin && form.budgetMax && Number(form.budgetMin) > Number(form.budgetMax)) {
      setError('Minimum budget cannot be greater than maximum budget.');
      return;
    }
    const preferredWorkerId = targetWorker?.user?._id || targetWorker?.user;
    setSubmitting(true);
    setError('');
    try {
      const { data } = await api.post('/requests', {
        category: form.category,
        ...(preferredWorkerId ? { preferredWorker: preferredWorkerId } : {}),
        title: form.title,
        description: form.description,
        location: { city: form.city, area: form.area, address: form.address },
        preferredSchedule: new Date(form.preferredSchedule).toISOString(),
        ...(form.budgetMin ? { budgetMin: Number(form.budgetMin) } : {}),
        ...(form.budgetMax ? { budgetMax: Number(form.budgetMax) } : {}),
      });
      onCreated?.(data.data);
      setForm(initialForm);
      onClose();
    } catch (requestError) {
      setError(requestError.response?.data?.message || 'Could not create the request. Please check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass = 'w-full rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-500 focus:ring-2 focus:ring-blue-100';

  return (
    <Modal isOpen={isOpen} onClose={onClose} title="Post a service request" size="lg">
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-slate-500">Share what you need and verified professionals can send you a quote.</p>
        {targetWorker && (
          <div className="rounded-lg border border-blue-100 bg-blue-50 px-3 py-2 text-sm text-blue-800">
            This request will be sent to <strong>{targetWorker.user?.name || 'your selected professional'}</strong>.
          </div>
        )}
        {error && <div role="alert" className="rounded-lg border border-red-200 bg-red-50 px-3 py-2.5 text-sm text-red-700">{error}</div>}

        <label className="block text-sm font-semibold text-slate-700">
          Service category
          <select name="category" value={form.category} onChange={update} required disabled={loadingCategories} className={`${inputClass} mt-1`}>
            <option value="">{loadingCategories ? 'Loading categories…' : 'Choose a category'}</option>
            {categories.map((category) => <option key={category._id} value={category._id}>{category.name}</option>)}
          </select>
        </label>

        <label className="block text-sm font-semibold text-slate-700">
          Request title
          <input name="title" value={form.title} onChange={update} required maxLength={120} className={`${inputClass} mt-1`} placeholder="e.g. Repair a leaking kitchen tap" />
        </label>

        <label className="block text-sm font-semibold text-slate-700">
          Describe the work
          <textarea name="description" value={form.description} onChange={update} required maxLength={3000} rows={3} className={`${inputClass} mt-1`} placeholder="Include details professionals should know" />
        </label>

        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-semibold text-slate-700">
            City
            <input name="city" value={form.city} onChange={update} required className={`${inputClass} mt-1`} placeholder="Bengaluru" />
          </label>
          <label className="block text-sm font-semibold text-slate-700">
            Area
            <input name="area" value={form.area} onChange={update} className={`${inputClass} mt-1`} placeholder="Koramangala" />
          </label>
        </div>
        <label className="block text-sm font-semibold text-slate-700">
          Address (optional)
          <input name="address" value={form.address} onChange={update} className={`${inputClass} mt-1`} placeholder="Street or building" />
        </label>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block text-sm font-semibold text-slate-700 sm:col-span-1">
            Preferred date and time
            <input type="datetime-local" name="preferredSchedule" value={form.preferredSchedule} min={toLocalDateTime(new Date(Date.now() + 60000))} onChange={update} required className={`${inputClass} mt-1`} />
          </label>
          <label className="block text-sm font-semibold text-slate-700">
            Minimum budget (₹)
            <input type="number" name="budgetMin" value={form.budgetMin} onChange={update} min="0" step="1" className={`${inputClass} mt-1`} />
          </label>
          <label className="block text-sm font-semibold text-slate-700">
            Maximum budget (₹)
            <input type="number" name="budgetMax" value={form.budgetMax} onChange={update} min="0" step="1" className={`${inputClass} mt-1`} />
          </label>
        </div>

        <div className="flex justify-end gap-3 border-t border-slate-100 pt-4">
          <Button type="button" variant="outline" onClick={onClose} disabled={submitting}>Cancel</Button>
          <Button type="submit" disabled={submitting || loadingCategories || !categories.length}>
            {submitting ? 'Posting…' : 'Post request'}
          </Button>
        </div>
      </form>
    </Modal>
  );
};

export default ServiceRequestDialog;
