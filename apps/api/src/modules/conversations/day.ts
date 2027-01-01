/** The daily limit follows the calendar of the users, not of the server. */
export const TIME_ZONE = 'Europe/Budapest';

const format = new Intl.DateTimeFormat('en-CA', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

/** Calendar day in Hungary, YYYY-MM-DD. */
export const dayOf = (at: Date): string => format.format(at);
