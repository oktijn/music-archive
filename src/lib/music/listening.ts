export const zone = 'Europe/Amsterdam';
export interface Listen {
  title: string; artist: string; time: string; cover: string | null;
  albumId: number | null; album: string | null; trackId: number;
}
export interface Listening {
  checkedAt: number;
  start: number;
  today: number;
  days: number[] | null;
  genres: { tag: string; ms: number }[] | null;
  recent: Listen[] | null;
  stale: boolean;
}

const calendar = new Intl.DateTimeFormat('sv-SE', { timeZone: zone, year: 'numeric', month: '2-digit', day: '2-digit' });
const clock = new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', hourCycle: 'h23' });

export function weeks(now: number) {
  const day = 86_400_000;
  const localDate = Date.parse(calendar.format(now));
  const today = (new Date(localDate).getUTCDay() + 6) % 7;
  // Amsterdam has whole-hour offsets. At UTC midnight the local DST change is still ahead.
  const dates = Array.from({ length: 14 }, (_, i) => {
    const utc = localDate + (i - 7 - today) * day;
    return utc - Number(clock.format(utc)) * 3_600_000;
  });
  return { today, dates, start: dates[7] };
}
