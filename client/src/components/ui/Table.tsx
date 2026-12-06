import * as React from 'react';

export interface TableProps extends React.HTMLAttributes<HTMLTableElement> {
  columns: string[];
  rows: React.ReactNode[];
}

export const Table = React.forwardRef<HTMLTableElement, TableProps>(
  ({ className, columns, rows, ...props }, ref) => {
    const headerCells = columns.map((c) => (
      <th key={c} className="text-left rtl:text-right text-xs font-medium text-muted-foreground uppercase tracking-wider p-3">
        {c}
      </th>
    ));

    return (
      <div className="overflow-auto border border-border rounded-xl">
        <table ref={ref} className="w-full text-sm text-left rtl:text-right" {...props}>
          <thead className="bg-muted/50 text-muted-foreground">
            <tr>{headerCells}</tr>
          </thead>
          <tbody className="text-sm divide-y divide-border">{rows}</tbody>
        </table>
      </div>
    );
  }
);
Table.displayName = 'Table';

export function TableCell({ className, children, ...props }: { className?: string; children: React.ReactNode; ... }) {
  return (
    <td className={('p-3 align-middle ' + (className || ''))} {...props}>
      {children}
    </td>
  );
}

export function TableHeader({ className, children, ...props }: { className?: string; children: React.ReactNode; ... }) {
  return (
    <th className={('p-3 text-left rtl:text-right text-xs font-medium text-muted-foreground uppercase tracking-wider ' + (className || ''))} {...props}>
      {children}
    </th>
  );
}
