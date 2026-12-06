import { useEffect, useState } from 'react';
import { fetchRenewals, fetchUpcomingRenewals, createRenewal, updateRenewal, deleteRenewal } from '../lib/api';
import { GovernmentRenewal } from '../types';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Badge } from '../components/ui/Badge';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Table, TableCell, TableHeader } from '../components/ui/Table';
import { Clock, Trash2 } from 'lucide-react';

const STATUS_BADGE: Record<string, string> = {
  pending: 'warning',
  completed: 'success',
  overdue: 'destructive',
};

export default function Renewals() {
  const [items, setItems] = useState<GovernmentRenewal[]>([]);
  const [upcoming, setUpcoming] = useState<GovernmentRenewal[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 0 });
  const [filters, setFilters] = useState({ status: '', renewal_type: '' });

  const load = async () => {
    try {
      await Promise.all([
        fetchRenewals({ ...filters, page: pagination.page, limit: pagination.limit }).then((res) => {
          setItems(res.data);
          setPagination(res.pagination);
        }),
        fetchUpcomingRenewals().then((res) => setUpcoming(res.data)),
      ]);
    } catch (err) { console.error(err); }
  };

  useEffect(() => { load(); }, [filters, pagination.page]);

  const handleDelete = async (id: string) => {
    if (!window.confirm('هل أنت متأكد من حذف هذا التجديد؟')) return;
    await deleteRenewal(id);
    load();
  };

  const handleStatus = async (id: string, status: GovernmentRenewal['status']) => {
    await updateRenewal(id, { status });
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">التجديدات الحكومية</h1>
          <p className="text-muted-foreground">متابعة تجديدات الإقامات والسجلات التجارية والرخص البلدية</p>
        </div>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2"><Clock className="h-5 w-5 fill-villa-gold" /> التجديدات القادمة خلال 30 يوماً</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="overflow-auto">
            <table className="w-full text-sm text-left rtl:text-right">
              <thead>
                <tr className="text-xs text-muted-foreground uppercase border-b border-border">
                  <TableHeader>نوع التجديد</TableHeader>
                  <TableHeader>الصفقة</TableHeader>
                  <TableHeader>تاريخ الاستحقاق</TableHeader>
                  <TableHeader>المبلغ</TableHeader>
                  <TableHeader>الحالة</TableHeader>
                </tr>
              </thead>
              <tbody>
                {upcoming.length === 0 ? (
                  <tr><td colSpan={5} className="p-4 text-muted-foreground text-center">لا توجد تجديدات قادمة</td></tr>
                ) : (
                  upcoming.map((r) => (
                    <tr key={r.id} className="border-b border-border">
                      <TableCell>{r.renewal_type}</TableCell>
                      <TableCell>{r.deal_id}</TableCell>
                      <TableCell>{r.due_date}</TableCell>
                      <TableCell>{r.amount} {r.currency}</TableCell>
                      <TableCell><Badge variant={STATUS_BADGE[r.status] || 'default'}>{r.status}</Badge></TableCell>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      <div className="overflow-auto border border-border rounded-xl">
        <table className="w-full text-sm text-left rtl:text-right">
          <thead>
            <tr className="text-xs text-muted-foreground uppercase border-b border-border">
              <TableHeader>نوع التجديد</TableHeader>
              <TableHeader>الصفقة</TableHeader>
              <TableHeader>تاريخ الاستحقاق</TableHeader>
              <TableHeader>المبلغ</TableHeader>
              <TableHeader>الحالة</TableHeader>
              <TableHeader className="text-right">الإجراءات</TableHeader>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {items.length === 0 ? (
              <tr><td colSpan={6} className="p-4 text-muted-foreground text-center">لا توجد تجديدات</td></tr>
            ) : (
              items.map((r) => (
                <tr key={r.id} className="last:border-0">
                  <TableCell>{r.renewal_type}</TableCell>
                  <TableCell>{r.deal_id}</TableCell>
                  <TableCell>{r.due_date}</TableCell>
                  <TableCell>{r.amount} {r.currency}</TableCell>
                  <TableCell><Badge variant={STATUS_BADGE[r.status] || 'default'}>{r.status}</Badge></TableCell>
                  <TableCell className="text-right">
                    <select value={r.status} onChange={(e) => handleStatus(r.id, e.target.value as GovernmentRenewal['status'])} className="text-xs border border-border rounded px-2 py-1">
                      <option value="pending">قيد الانتظار</option>
                      <option value="completed">مكتمل</option>
                      <option value="overdue">متأخر</option>
                    </select>
                    <button onClick={() => handleDelete(r.id)} className="text-destructive text-xs ml-2 hover:underline"><Trash2 className="h-3 w-3" /></button>
                  </TableCell>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
