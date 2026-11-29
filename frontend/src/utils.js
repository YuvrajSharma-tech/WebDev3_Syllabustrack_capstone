export const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`;

// Dates from the API are UTC midnight, so always format them in UTC.
export const formatDate = (value) => {
  if (!value) return '';
  const d = new Date(value);
  const sameYear = d.getUTCFullYear() === new Date().getUTCFullYear();
  return d.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    ...(sameYear ? {} : { year: 'numeric' }),
    timeZone: 'UTC',
  });
};

export const toInputDate = (value) => (value ? new Date(value).toISOString().slice(0, 10) : '');

export const todayInput = () => {
  const d = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; // the user's local "today"
};

export const ROLE_LABEL = { student: 'Student', teacher: 'Teacher', hod: 'HOD' };
