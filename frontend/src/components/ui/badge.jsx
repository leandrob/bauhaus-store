import { cva } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const badgeVariants = cva(
  'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium transition-colors',
  {
    variants: {
      variant: {
        default: 'border-transparent bg-primary text-primary-foreground',
        secondary: 'border-transparent bg-secondary text-secondary-foreground',
        outline: 'text-foreground',
        success: 'border-transparent bg-emerald-100 text-emerald-700',
        warning: 'border-transparent bg-amber-100 text-amber-700',
        danger: 'border-transparent bg-red-100 text-red-700',
        info: 'border-transparent bg-blue-100 text-blue-700',
        muted: 'border-transparent bg-secondary text-muted-foreground',
      },
    },
    defaultVariants: { variant: 'default' },
  }
);

export function Badge({ className, variant, ...props }) {
  return <span className={cn(badgeVariants({ variant }), className)} {...props} />;
}

// Maps order/payment/fulfillment statuses to a badge variant.
export function statusVariant(status) {
  const map = {
    paid: 'success', fulfilled: 'success', completed: 'success', active: 'success', confirmed: 'info',
    pending: 'warning', unfulfilled: 'warning', partially_fulfilled: 'warning', draft: 'muted',
    failed: 'danger', cancelled: 'danger', refunded: 'muted', archived: 'muted', inactive: 'muted',
  };
  return map[status] || 'secondary';
}
