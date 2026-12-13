const zurich = new Intl.DateTimeFormat('sv-SE', { timeZone: 'Europe/Zurich' });

/** Swiss civil date (YYYY-MM-DD), including the hour or two before UTC midnight. */
export const todayInZurich = () => zurich.format(new Date());
