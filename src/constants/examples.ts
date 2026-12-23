/* Verified public sample arguments shared by provider metadata and the site. */
export const companyExample = { query: 'Swisscom AG', limit: 1 };
export const departuresExample = { station: 'Zürich HB', limit: 3 };
export const forecastExample = { locality: 'Zürich', hour: 15, end_hour: 18 };
export const bulletinExample = { latitude: 46.802, longitude: 9.835, language: 'en' } as const;
/** These arguments identify saved recordings: re-record the rows before changing either input. */
export const commuteInput = { from: 'Zürich HB', to: 'Winterthur', limit: 3 };
export const wasteInput = { zip: '8004', limit: 10 };
export const parliamentExample = { business_number: '19.050', language: 'DE', limit: 1 } as const;
