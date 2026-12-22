/* Verified public sample arguments shared by provider metadata and the site. */
export const companyExample = { query: 'Swisscom AG', limit: 1 };
export const departuresExample = { station: 'Zürich HB', limit: 3 };
export const forecastExample = { locality: 'Zürich', hour: 15, end_hour: 18 };
export const bulletinExample = { latitude: 46.802, longitude: 9.835, language: 'en' } as const;
export const commuteInput = { from: 'Zürich HB', to: 'Winterthur', limit: 3 };
export const wasteInput = { zip: '8004', limit: 10 };
