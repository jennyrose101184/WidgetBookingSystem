// Date utility functions to handle timezone issues

/**
 * Formats a Date object to YYYY-MM-DD string without timezone conversion
 * This prevents the common issue where dates shift by one day due to UTC conversion
 */
export const formatDateForServer = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

/**
 * Parses a YYYY-MM-DD string to a Date object in local timezone
 */
export const parseDateFromServer = (dateString: string): Date => {
  const [year, month, day] = dateString.split('-').map(Number);
  return new Date(year, month - 1, day); // month is 0-indexed in Date constructor
};