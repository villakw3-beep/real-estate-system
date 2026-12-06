import * as React from 'react';

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: 'default' | 'secondary' | 'destructive' | 'success' | 'warning';
}

const variants = {
  default: 'border-border bg-transparent text-muted-foreground',
  secondary: 'bg-secondary text-secondary-foreground',
  destructive: 'border-destructive text-destructive',
  success: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  warning: 'bg-amber-100 text-amber-800 border-amber-200',
};

export const Badge = React.forwardRef<HTMLSpanElement, BadgeProps>(
  ({ className, variant = 'default', ...props }, ref) => (
    <span
      ref={ref}
      className={(
        'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors ' +
        variants[variant] +
        ' ' +
        (className || '')
      )}
      {...props}
    />
  )
);
Badge.displayName = 'Badge';
