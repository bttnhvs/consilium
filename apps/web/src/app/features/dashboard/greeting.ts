export type GreetingKey =
  | 'dashboard.greeting.morning'
  | 'dashboard.greeting.day'
  | 'dashboard.greeting.evening';

/** Same cut-offs as the prototype: before 10, before 18, evening. */
export function greetingKey(date: Date): GreetingKey {
  const hour = date.getHours();
  if (hour < 10) {
    return 'dashboard.greeting.morning';
  }
  return hour < 18 ? 'dashboard.greeting.day' : 'dashboard.greeting.evening';
}

/** "2026. november 29., vasárnap" / "Sunday 29 November 2026". */
export function longDate(date: Date, locale: string): string {
  const tag = locale === 'en' ? 'en-GB' : 'hu-HU';
  return new Intl.DateTimeFormat(tag, { dateStyle: 'full' }).format(date);
}
