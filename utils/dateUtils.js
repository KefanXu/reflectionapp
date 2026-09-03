const DATE_ONLY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const UTC_MIDNIGHT_PATTERN = /^(\d{4})-(\d{2})-(\d{2})T00:00:00(?:\.000)?(?:Z|\+00:00)$/;

const padDatePart = (value) => String(value).padStart(2, '0');

export const getCalendarDateParts = (value) => {
  if (!value) {
    return null;
  }

  if (typeof value === 'string') {
    const calendarDateMatch = value.match(DATE_ONLY_PATTERN) || value.match(UTC_MIDNIGHT_PATTERN);

    if (calendarDateMatch) {
      return {
        year: Number(calendarDateMatch[1]),
        month: Number(calendarDateMatch[2]) - 1,
        day: Number(calendarDateMatch[3]),
      };
    }
  }

  const date = value instanceof Date ? value : new Date(value);

  if (isNaN(date.getTime())) {
    return null;
  }

  return {
    year: date.getFullYear(),
    month: date.getMonth(),
    day: date.getDate(),
  };
};

export const getCalendarDateKey = (value) => {
  const parts = getCalendarDateParts(value);

  if (!parts) {
    return null;
  }

  return `${parts.year}-${padDatePart(parts.month + 1)}-${padDatePart(parts.day)}`;
};

export const isSameCalendarDay = (value, comparison) => {
  return getCalendarDateKey(value) === getCalendarDateKey(comparison);
};

export const compareCalendarDates = (a, b) => {
  const aParts = getCalendarDateParts(a);
  const bParts = getCalendarDateParts(b);

  if (!aParts || !bParts) {
    return 0;
  }

  return Date.UTC(aParts.year, aParts.month, aParts.day) - Date.UTC(bParts.year, bParts.month, bParts.day);
};

export const getDaysBetweenCalendarDates = (start, end) => {
  const startParts = getCalendarDateParts(start);
  const endParts = getCalendarDateParts(end);

  if (!startParts || !endParts) {
    return null;
  }

  const startUTC = Date.UTC(startParts.year, startParts.month, startParts.day);
  const endUTC = Date.UTC(endParts.year, endParts.month, endParts.day);

  return Math.floor((endUTC - startUTC) / (24 * 60 * 60 * 1000));
};

export const addCalendarDays = (value, days) => {
  const parts = getCalendarDateParts(value);

  if (!parts) {
    return null;
  }

  const date = new Date(parts.year, parts.month, parts.day);
  date.setDate(date.getDate() + days);

  return date;
};
