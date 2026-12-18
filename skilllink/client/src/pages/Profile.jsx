import React, { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import DashboardLayout from '../layouts/DashboardLayout';
import Card from '../components/Card';
import Button from '../components/Button';
import Badge from '../components/Badge';
import api from '../services/api';

const Profile = () => {
  const { user } = useAuth();
  const [workerProfile, setWorkerProfile] = useState(null);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [serviceCategories, setServiceCategories] = useState([]);
  const [loadingCategories, setLoadingCategories] = useState(false);
  const [savingProfile, setSavingProfile] = useState(false);
  const [uploadingDocuments, setUploadingDocuments] = useState(false);
  const [selectedFiles, setSelectedFiles] = useState([]);
  const [profileError, setProfileError] = useState('');
  const [profileMessage, setProfileMessage] = useState('');
  const [verificationRequests, setVerificationRequests] = useState([]);
  const [loadingVerifications, setLoadingVerifications] = useState(false);
  const [reviewingProfileId, setReviewingProfileId] = useState('');
  const [reviewNote, setReviewNote] = useState('');
  const [profileForm, setProfileForm] = useState({
    headline: '',
    bio: '',
    city: '',
    area: '',
    categories: [],
    availability: true
  });

  useEffect(() => {
    if (user?.role !== 'worker') return;

    let active = true;
    setLoadingProfile(true);
    setProfileError('');

    api.get('/workers/me/profile')
      .then((response) => {
        if (!active) return;
        const profile = response.data.data;
        setWorkerProfile(profile);
        if (profile) {
          setProfileForm({
            headline: profile.headline || '',
            bio: profile.bio || '',
            city: profile.location?.city || '',
            area: profile.location?.area || '',
            categories: (profile.categories || []).map((category) => (
              typeof category === 'object' ? category._id : category
            )),
            availability: profile.availability !== false
          });
        }
      })
      .catch((error) => {
        if (active) {
          setProfileError(error.response?.data?.message || 'Could not load your worker profile.');
        }
      })
      .finally(() => {
        if (active) setLoadingProfile(false);
      });

    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    if (user?.role !== 'worker') return;

    let active = true;
    setLoadingCategories(true);

    api.get('/categories')
      .then((response) => {
        if (active) setServiceCategories(response.data.data || []);
      })
      .catch((error) => {
        if (active) {
          setProfileError(error.response?.data?.message || 'Could not load service categories.');
        }
      })
      .finally(() => {
        if (active) setLoadingCategories(false);
      });

    return () => {
      active = false;
    };
  }, [user]);

  useEffect(() => {
    if (user?.role !== 'admin') return;

    let active = true;
    setLoadingVerifications(true);

    api.get('/admin/worker-verifications')
      .then((response) => {
        if (active) setVerificationRequests(response.data.data || []);
      })
      .catch((error) => {
        if (active) setProfileError(error.response?.data?.message || 'Could not load verification requests.');
      })
      .finally(() => {
        if (active) setLoadingVerifications(false);
      });

    return () => {
      active = false;
    };
  }, [user]);

  const handleProfileChange = (event) => {
    const { name, value } = event.target;
    setProfileForm((current) => ({ ...current, [name]: value }));
  };

  const toggleCategory = (categoryId) => {
    setProfileForm((current) => ({
      ...current,
      categories: current.categories.includes(categoryId)
        ? current.categories.filter((id) => id !== categoryId)
        : [...current.categories, categoryId]
    }));
  };

  const saveWorkerProfile = async (event) => {
    event.preventDefault();
    if (!profileForm.categories.length) {
      setProfileError('Select at least one service category for your worker profile.');
      return;
    }

    setSavingProfile(true);
    setProfileError('');
    setProfileMessage('');

    try {
      const response = await api.put('/workers/me/profile', {
        headline: profileForm.headline,
        bio: profileForm.bio,
        categories: profileForm.categories,
        availability: profileForm.availability,
        location: {
          city: profileForm.city,
          area: profileForm.area
        }
      });
      setWorkerProfile(response.data.data);
      setProfileMessage('Worker profile saved.');
    } catch (error) {
      setProfileError(error.response?.data?.message || 'Could not save the worker profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  const handleFileSelection = (event) => {
    const files = Array.from(event.target.files || []);
    setProfileError('');
    setProfileMessage('');

    if (files.length > 5) {
      setSelectedFiles([]);
      event.target.value = '';
      setProfileError('Select no more than 5 documents.');
      return;
    }

    const allowedTypes = ['application/pdf', 'image/jpeg', 'image/png'];
    const invalidFile = files.find((file) => !allowedTypes.includes(file.type) || file.size > 5 * 1024 * 1024);
    if (invalidFile) {
      setSelectedFiles([]);
      event.target.value = '';
      setProfileError('Each document must be a PDF, JPG, or PNG no larger than 5 MB.');
      return;
    }

    setSelectedFiles(files);
  };

  const uploadDocuments = async (event) => {
    event.preventDefault();
    if (!selectedFiles.length) {
      setProfileError('Choose at least one verification document.');
      return;
    }

    setUploadingDocuments(true);
    setProfileError('');
    setProfileMessage('');

    const formData = new FormData();
    selectedFiles.forEach((file) => formData.append('documents', file));

    try {
      const response = await api.post('/workers/me/documents', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
      });
      setWorkerProfile(response.data.data);
      setSelectedFiles([]);
      event.target.reset();
      setProfileMessage('Documents uploaded successfully. Your verification is pending review.');
    } catch (error) {
      setProfileError(error.response?.data?.message || 'Could not upload the verification documents.');
    } finally {
      setUploadingDocuments(false);
    }
  };

  const reviewVerification = async (profileId, decision) => {
    setReviewingProfileId(profileId);
    setProfileError('');
    setProfileMessage('');

    try {
      await api.patch(`/admin/worker-verifications/${profileId}`, {
        decision,
        note: reviewNote
      });
      setVerificationRequests((current) => current.filter((profile) => profile._id !== profileId));
      setProfileMessage(`Worker verification ${decision}.`);
      setReviewNote('');
    } catch (error) {
      setProfileError(error.response?.data?.message || 'Could not update the verification.');
    } finally {
      setReviewingProfileId('');
    }
  };

  const downloadDocument = async (profileId, attachment) => {
    try {
      const response = await api.get(
        `/admin/worker-verifications/${profileId}/documents/${encodeURIComponent(attachment.url)}`,
        { responseType: 'blob' }
      );
      const objectUrl = window.URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = objectUrl;
      link.download = attachment.name;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(objectUrl);
    } catch (error) {
      setProfileError(error.response?.data?.message || 'Could not download the document.');
    }
  };

  const verificationVariant = {
    approved: 'success',
    pending: 'warning',
    rejected: 'danger',
    not_submitted: 'secondary'
  }[workerProfile?.verificationStatus || 'not_submitted'];

  const verificationLabel = {
    approved: 'Approved',
    pending: 'Pending review',
    rejected: 'Rejected',
    not_submitted: 'Not submitted'
  }[workerProfile?.verificationStatus || 'not_submitted'];

  const missingProfileItems = [
    !profileForm.headline.trim() && 'Professional headline',
    !profileForm.bio.trim() && 'Profile description',
    !profileForm.categories.length && 'At least one service category',
    !profileForm.city.trim() && 'City'
  ].filter(Boolean);
  const isProfileComplete = missingProfileItems.length === 0;

  return (
    <DashboardLayout>
      <div className="space-y-6 max-w-2xl mx-auto">
        <div>
          <h1 className="text-3xl font-extrabold text-slate-100 tracking-tight">
            My Account
          </h1>
          <p className="text-sm text-slate-400 mt-1">
            Manage your personal profile details.
          </p>
        </div>

        <Card>
          <div className="space-y-6">
            <div className="flex items-center space-x-4">
              <div className="h-16 w-16 rounded-full bg-indigo-600/10 border border-indigo-500/20 flex items-center justify-center text-indigo-400 text-2xl font-bold">
                {user?.name ? user.name[0].toUpperCase() : 'U'}
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-100">{user?.name}</h3>
              </div>
            </div>

            <div className="border-t border-slate-800 pt-6 space-y-4">
              <div className="grid grid-cols-3 gap-4">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-widest self-center">
                  Account ID
                </span>
                <span className="col-span-2 text-sm text-slate-300 font-mono select-all">
                  {user?._id}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-4">
                <span className="text-xs font-bold text-slate-400 uppercase tracking-widest self-center">
                  Email
                </span>
                <span className="col-span-2 text-sm text-slate-300">
                  {user?.email}
                </span>
              </div>

              {user?.createdAt && (
                <div className="grid grid-cols-3 gap-4">
                  <span className="text-xs font-bold text-slate-400 uppercase tracking-widest self-center">
                    Registered On
                  </span>
                  <span className="col-span-2 text-sm text-slate-300">
                    {new Date(user.createdAt).toLocaleDateString(undefined, {
                      year: 'numeric',
                      month: 'long',
                      day: 'numeric'
                    })}
                  </span>
                </div>
              )}
            </div>
          </div>
        </Card>

        {user?.role === 'worker' && (
          <>
            <Card title="Worker Profile" subtitle="Complete your profile to appear in customer searches">
              {loadingProfile ? (
                <p className="text-sm text-slate-400">Loading worker profile…</p>
              ) : (
                <form className="space-y-4" onSubmit={saveWorkerProfile}>
                  <div className={`rounded-lg border p-4 ${isProfileComplete ? 'border-emerald-500/30 bg-emerald-500/10' : 'border-amber-500/30 bg-amber-500/10'}`}>
                    <div className="flex items-center justify-between gap-3">
                      <p className={`text-sm font-bold ${isProfileComplete ? 'text-emerald-300' : 'text-amber-300'}`}>
                        {isProfileComplete ? 'Profile complete' : 'Profile incomplete'}
                      </p>
                      <Badge variant={isProfileComplete ? 'success' : 'warning'}>
                        {isProfileComplete ? 'Complete' : `${missingProfileItems.length} missing`}
                      </Badge>
                    </div>
                    {missingProfileItems.length > 0 ? (
                      <div className="mt-2">
                        <p className="text-xs text-slate-300">Add these to appear in customer searches:</p>
                        <ul className="mt-1 list-inside list-disc text-xs text-slate-300">
                          {missingProfileItems.map((item) => <li key={item}>{item}</li>)}
                        </ul>
                      </div>
                    ) : (
                      <p className="mt-2 text-xs text-slate-300">Save your profile to publish your completion. Verification approval is also required before customers can request you.</p>
                    )}
                  </div>

                  <div>
                    <label htmlFor="headline" className="mb-1 block text-xs font-bold uppercase tracking-widest text-slate-400">
                      Professional headline
                    </label>
                    <input
                      id="headline"
                      name="headline"
                      value={profileForm.headline}
                      onChange={handleProfileChange}
                      required
                      maxLength={120}
                      className="w-full rounded-lg border border-slate-700 bg-slate-900/70 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-500"
                      placeholder="Experienced electrician"
                    />
                  </div>

                  <fieldset>
                    <legend className="mb-2 text-xs font-bold uppercase tracking-widest text-slate-400">
                      Services you provide
                    </legend>
                    {loadingCategories ? (
                      <p className="text-sm text-slate-400">Loading service categories…</p>
                    ) : serviceCategories.length ? (
                      <div className="grid gap-2 sm:grid-cols-2">
                        {serviceCategories.map((category) => (
                          <label key={category._id} className="flex items-center gap-2 rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300">
                            <input
                              type="checkbox"
                              checked={profileForm.categories.includes(category._id)}
                              onChange={() => toggleCategory(category._id)}
                              className="h-4 w-4 accent-indigo-500"
                            />
                            {category.name}
                          </label>
                        ))}
                      </div>
                    ) : (
                      <p className="text-sm text-amber-300">No service categories are available. Ask an admin to add categories.</p>
                    )}
                    <p className="mt-2 text-xs text-slate-500">Select every service type you want to receive jobs for.</p>
                  </fieldset>

                  <label className="flex items-center gap-2 text-sm text-slate-300">
                    <input
                      type="checkbox"
                      checked={profileForm.availability}
                      onChange={(event) => setProfileForm((current) => ({ ...current, availability: event.target.checked }))}
                      className="h-4 w-4 accent-indigo-500"
                    />
                    Available to receive service requests and quotes
                  </label>

                  <div>
                    <label htmlFor="bio" className="mb-1 block text-xs font-bold uppercase tracking-widest text-slate-400">
                      About you
                    </label>
                    <textarea
                      id="bio"
                      name="bio"
                      value={profileForm.bio}
                      onChange={handleProfileChange}
                      maxLength={2000}
                      rows={4}
                      className="w-full rounded-lg border border-slate-700 bg-slate-900/70 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-500"
                      placeholder="Describe your experience and services"
                    />
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="city" className="mb-1 block text-xs font-bold uppercase tracking-widest text-slate-400">
                        City
                      </label>
                      <input
                        id="city"
                        name="city"
                        value={profileForm.city}
                        onChange={handleProfileChange}
                        required
                        className="w-full rounded-lg border border-slate-700 bg-slate-900/70 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-500"
                        placeholder="City"
                      />
                    </div>
                    <div>
                      <label htmlFor="area" className="mb-1 block text-xs font-bold uppercase tracking-widest text-slate-400">
                        Area
                      </label>
                      <input
                        id="area"
                        name="area"
                        value={profileForm.area}
                        onChange={handleProfileChange}
                        className="w-full rounded-lg border border-slate-700 bg-slate-900/70 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-500"
                        placeholder="Area"
                      />
                    </div>
                  </div>

                  <Button type="submit" disabled={savingProfile}>
                    {savingProfile ? 'Saving…' : 'Save worker profile'}
                  </Button>
                </form>
              )}
            </Card>

            <Card title="Rating and completed work" subtitle="Your rating and jobs confirmed complete by customers">
              <div className="space-y-4">
                <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-900/50 px-4 py-3">
                  <span className="text-sm text-slate-300">Overall rating</span>
                  {workerProfile?.reviewCount > 0 ? (
                    <span className="font-bold text-amber-300">
                      {Number(workerProfile.averageRating).toFixed(1)} / 5 · {workerProfile.reviewCount} review{workerProfile.reviewCount === 1 ? '' : 's'}
                    </span>
                  ) : (
                    <span className="text-sm text-slate-500">No ratings yet</span>
                  )}
                </div>
                {workerProfile?.completedWork?.length ? (
                  <ul className="space-y-2">
                    {workerProfile.completedWork.map((work) => (
                      <li key={work._id} className="rounded-lg border border-slate-800 px-3 py-3">
                        <p className="font-semibold text-slate-200">{work.title}</p>
                        <p className="mt-1 text-xs text-slate-400">
                          {work.category?.name || 'Service'} · {[work.location?.area, work.location?.city].filter(Boolean).join(', ')} · Completed {new Date(work.updatedAt).toLocaleDateString()}
                        </p>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-slate-400">Customer-confirmed completed work will appear here.</p>
                )}
              </div>
            </Card>

            <Card title="Document Verification" subtitle="Submit identity or qualification documents for admin review">
              <div className="space-y-5">
                <div className="flex items-center justify-between gap-4">
                  <span className="text-sm text-slate-400">Verification status</span>
                  <Badge variant={verificationVariant}>{verificationLabel}</Badge>
                </div>

                {workerProfile?.verificationNote && (
                  <div className="rounded-lg border border-slate-700 bg-slate-900/50 p-3 text-sm text-slate-300">
                    <span className="font-semibold text-slate-200">Admin note: </span>
                    {workerProfile.verificationNote}
                  </div>
                )}

                {workerProfile?.documents?.length > 0 && (
                  <div>
                    <p className="mb-2 text-xs font-bold uppercase tracking-widest text-slate-500">Submitted documents</p>
                    <ul className="space-y-2">
                      {workerProfile.documents.map((document, index) => (
                        <li key={document.url || index} className="rounded-lg border border-slate-800 px-3 py-2 text-sm text-slate-300">
                          {document.name}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                <form className="space-y-3" onSubmit={uploadDocuments}>
                  <div>
                    <label htmlFor="verification-documents" className="mb-1 block text-xs font-bold uppercase tracking-widest text-slate-400">
                      Documents
                    </label>
                    <input
                      id="verification-documents"
                      type="file"
                      multiple
                      accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                      onChange={handleFileSelection}
                      disabled={!workerProfile || uploadingDocuments}
                      className="block w-full text-sm text-slate-400 file:mr-4 file:rounded-lg file:border-0 file:bg-indigo-600 file:px-4 file:py-2 file:text-sm file:font-medium file:text-white hover:file:bg-indigo-500 disabled:cursor-not-allowed"
                    />
                    <p className="mt-2 text-xs text-slate-500">Up to 5 PDF, JPG, or PNG files. Maximum 5 MB each.</p>
                  </div>
                  <Button type="submit" disabled={!workerProfile || !selectedFiles.length || uploadingDocuments}>
                    {uploadingDocuments ? 'Uploading…' : 'Submit for verification'}
                  </Button>
                </form>

                {!workerProfile && !loadingProfile && (
                  <p className="text-sm text-amber-300">Save your worker profile before uploading documents.</p>
                )}

                {profileError && (
                  <div role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
                    {profileError}
                  </div>
                )}
                {profileMessage && (
                  <div role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">
                    {profileMessage}
                  </div>
                )}
              </div>
            </Card>
          </>
        )}

        {user?.role === 'admin' && (
          <Card title="Worker Document Verification" subtitle="Review documents submitted by workers">
            {loadingVerifications ? (
              <p className="text-sm text-slate-400">Loading verification requests…</p>
            ) : verificationRequests.length === 0 ? (
              <p className="text-sm text-slate-400">There are no pending verification requests.</p>
            ) : (
              <div className="space-y-5">
                {verificationRequests.map((profile) => (
                  <div key={profile._id} className="rounded-xl border border-slate-800 p-4 space-y-4">
                    <div>
                      <p className="font-bold text-slate-100">{profile.user?.name || 'Worker'}</p>
                      <p className="text-sm text-slate-400">{profile.user?.email}</p>
                      <p className="mt-1 text-sm text-slate-300">{profile.headline}</p>
                    </div>

                    <div className="space-y-2">
                      {profile.documents.map((attachment) => (
                        <button
                          key={attachment.url}
                          type="button"
                          onClick={() => downloadDocument(profile._id, attachment)}
                          className="block rounded-lg border border-slate-700 px-3 py-2 text-sm text-indigo-300 hover:border-indigo-500 hover:bg-indigo-500/10"
                        >
                          Download {attachment.name}
                        </button>
                      ))}
                    </div>

                    <textarea
                      value={reviewNote}
                      onChange={(event) => setReviewNote(event.target.value)}
                      rows={2}
                      placeholder="Optional review note"
                      className="w-full rounded-lg border border-slate-700 bg-slate-900/70 px-3 py-2 text-sm text-slate-100 outline-none focus:border-indigo-500"
                    />

                    <div className="flex flex-wrap gap-3">
                      <Button
                        type="button"
                        variant="success"
                        size="sm"
                        disabled={reviewingProfileId === profile._id}
                        onClick={() => reviewVerification(profile._id, 'approved')}
                      >
                        Approve
                      </Button>
                      <Button
                        type="button"
                        variant="danger"
                        size="sm"
                        disabled={reviewingProfileId === profile._id}
                        onClick={() => reviewVerification(profile._id, 'rejected')}
                      >
                        Reject
                      </Button>
                    </div>
                  </div>
                ))}

                {profileError && (
                  <div role="alert" className="rounded-lg border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
                    {profileError}
                  </div>
                )}
                {profileMessage && (
                  <div role="status" className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm text-emerald-300">
                    {profileMessage}
                  </div>
                )}
              </div>
            )}
          </Card>
        )}
      </div>
    </DashboardLayout>
  );
};

export default Profile;
