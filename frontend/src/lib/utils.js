import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

// Merges Tailwind class names (the standard shadcn/ui helper).
export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

// Formats a number as currency.
export function formatMoney(amount, currency = 'USD') {
  return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(
    Number(amount || 0)
  );
}

// Formats an ISO date string for display.
export function formatDate(value, opts = {}) {
  if (!value) return '';
  // SQLite returns "YYYY-MM-DD HH:MM:SS" (UTC); make it ISO so Date parses it.
  const iso = value.includes('T') ? value : value.replace(' ', 'T') + 'Z';
  const d = new Date(iso);
  return d.toLocaleString('en-US', {
    month: 'short', day: 'numeric', year: 'numeric',
    ...(opts.withTime ? { hour: 'numeric', minute: '2-digit' } : {}),
  });
}

export function timeAgo(value) {
  if (!value) return '';
  const iso = value.includes('T') ? value : value.replace(' ', 'T') + 'Z';
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

// Title-cases a status string like "partially_fulfilled".
export function humanize(str) {
  return String(str || '')
    .replace(/_/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}
