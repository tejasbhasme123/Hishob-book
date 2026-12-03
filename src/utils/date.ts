export function getTodayKey(date = new Date()): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

export function getCurrentMonthKey(date = new Date()): string {
  return getTodayKey(date).slice(0, 7);
}

export function isValidMonthKey(value: string): boolean {
  return /^(?!0000)\d{4}-(0[1-9]|1[0-2])$/.test(value);
}

export function isValidDateKey(value: string): boolean {
  if (!/^(?!0000)\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/.test(value)) return false;
  const [year, month, day] = value.split('-').map(Number);
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const days = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day <= days[month - 1];
}

export function shiftMonth(monthKey: string, offset: number): string {
  if (!isValidMonthKey(monthKey)) throw new Error('Invalid month. Use YYYY-MM.');
  const [year, month] = monthKey.split('-').map(Number);
  const index = year * 12 + month - 1 + offset;
  const newYear = Math.floor(index / 12);
  if (newYear < 1 || newYear > 9999) return monthKey;
  return `${String(newYear).padStart(4, '0')}-${String(index % 12 + 1).padStart(2, '0')}`;
}

export function getMonthLabel(monthKey: string): string {
  if (!isValidMonthKey(monthKey)) return monthKey;
  const [year, month] = monthKey.split('-').map(Number);
  return `${['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][month - 1]} ${year}`;
}

export function formatDate(value: string): string {
  if (!isValidDateKey(value)) return value;
  const [year, month, day] = value.split('-');
  return `${day} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][Number(month) - 1]} ${year}`;
}

export function getMonthDateBounds(monthKey: string): { first: string; last: string } {
  if (!isValidMonthKey(monthKey)) throw new Error('Invalid month. Use YYYY-MM.');
  let day = 31;
  while (!isValidDateKey(`${monthKey}-${day}`)) day--;
  return { first: `${monthKey}-01`, last: `${monthKey}-${day}` };
}

// Sunday-first grid, padded to whole weeks. Local noon avoids UTC date shifts;
// setFullYear also preserves years 0001–0099 instead of treating them as 1900s.
export function getCalendarDays(monthKey: string): (string | null)[] {
  const { first, last } = getMonthDateBounds(monthKey);
  const [year, month] = monthKey.split('-').map(Number);
  const date = new Date(2000, 0, 1, 12);
  date.setFullYear(year, month - 1, 1);
  const days: (string | null)[] = Array.from({ length: date.getDay() }, () => null);
  for (let day = 1; day <= Number(last.slice(8)); day++) {
    days.push(`${first.slice(0, 8)}${String(day).padStart(2, '0')}`);
  }
  while (days.length % 7) days.push(null);
  return days;
}