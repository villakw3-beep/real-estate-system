import * as React from 'react';

export interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export const Input = React.forwardRef<HTMLInputElement, InputProps>(
  ({ className, label, error, id, ...props }, ref) => (
    <div className="space-y-1">
      {label && <label className="text-sm font-medium text-muted-foreground block">{label}</label>}
      <input
        ref={ref}
        id={id}
        className={(
          'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background file:border-0 file:bg-transparent file:text-sm file:font-medium placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-villa-navy focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-50 ' +
          (error ? 'border-red-500' : 'border-border')
        ) + ' ' + (className || '')}
        {...props}
      />
      {error && <p className="text-xs text-destructive">{error}</p>}
    </div>
  )
);
Input.displayName = 'Input';
