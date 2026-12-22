import { swissTimeZone } from '@/constants/swiss';

const zurich = new Intl.DateTimeFormat('sv-SE', { timeZone: swissTimeZone });

/** Swiss civil date (YYYY-MM-DD), including the hour or two before UTC midnight. */
export const todayInZurich = () => zurich.format(new Date());
