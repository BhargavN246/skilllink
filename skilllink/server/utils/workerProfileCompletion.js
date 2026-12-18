export const completedWorkerProfileFilter = {
  headline: /\S/,
  bio: /\S/,
  categories: { $exists: true, $ne: [] },
  'location.city': /\S/
};

export const getWorkerProfileCompletion = (profile) => {
  const missingItems = [];

  if (!profile?.headline?.trim()) missingItems.push('Professional headline');
  if (!profile?.bio?.trim()) missingItems.push('Profile description');
  if (!profile?.categories?.length) missingItems.push('At least one service category');
  if (!profile?.location?.city?.trim()) missingItems.push('City');

  return {
    isComplete: missingItems.length === 0,
    missingItems
  };
};
