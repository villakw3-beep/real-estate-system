import { useEffect, useState } from 'react';
import { fetchDeals, fetchDealStats, createDeal, updateDeal, deleteDeal } from '../lib/api';
import { Deal } from '../types';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Badge } from '../components/ui/Badge';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Table, TableCell, TableHeader } from '../components/ui/Table';
import { Trash2 } from 'lucide-react';

const STATUS_BADGE: Record<string, string> = {
  draft: 'default',
  active: 'success',
  completed: 'secondary',
  cancelled: 'destructive',
};

export default function Deals() {
  const [items, setItems] = useState<Deal[]>([]);
  const [stats, setStats] = useState<any>(null);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 0 });
  const [filters, setFilters] = useState({ status: '', type: '' });

  const load = async () => {
    try {
      await Promise.all([
        fetchDeals({ ...filters, page: pagination.page, limit: pagination.limit }).then((res) => {
          setItems(res.data);
          setPagination(res.pagination);
        }),
        fetchDealStats().then((res) => setStats(res.data)),
      ]);
    } catch (err) { console.error(err); }
  };

  useEffect(() => { load(); }, [filters, pagination.page]);

  const handleDelete = async (id: string) => {
    if (!window.confirm('هل أنت متأكد من حذف هذه الصفقة؟')) return;
    await deleteDeal(id);
    load();
  };

  const handleStatus = async (id: string, status: Deal['status']) => {
    await updateDeal(id, { status });
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">الصفقات</h1>
          <p className="text-muted-foreground">إدارة صفقات البيع والإيجار والعمولات</p>
        </div>
      </div>

      {stats && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <Card className="p-4"><CardTitle className="text-sm">إجمالي الصفقات</CardTitle><CardContent><p className="text-2xl font-bold">{stats.total}</p></CardContent></Card>
          <Card className="p-4"><CardTitle className="text-sm">نشطة</CardTitle><CardContent><p className="text-2xl font-bold text-emerald-600">{stats.active}</p></CardContent></Card>
          <Card className="p-4"><CardTitle className="text-sm">إجمالي价值 الصفقات</CardTitle><CardContent><p className="text-2xl font-bold">{stats.total_price?.toLocaleString() ?? 0} ك.د</p></CardContent></Card>
          <Card className="p-4"><CardTitle className="text-sm">إجمالي العمولات</CardTitle><CardContent><p className="text-2xl font-bold text-amber-600">{stats.total_commission?.toLocaleString() ?? 0} ك.د</p></CardContent></Card>
        </div>
      )}

      <div className="overflow-auto border border-border rounded-xl">
        <table className="w-full text-sm text-left rtl:text-right">
          <thead>
            <tr className="text-xs text-muted-foreground uppercase border-b border-border">
              <TableHeader>العقار</TableHeader>
              <TableHeader>العميل</TableHeader>
              <TableHeader>النوع</TableHeader>
              <TableHeader>السعر</TableHeader>
              <TableHeader>العمولة</TableHeader>
              <TableHeader>الحالة</TableHeader>
              <TableHeader className="text-right">الإجراءات</TableHeader>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {items.length === 0 ? (
              <tr><td colSpan={7} className="p-4 text-muted-foreground text-center">لا توجد صفقات</td></tr>
            ) : (
              items.map((d) => (
                <tr key={d.id} className="last:border-0">
                  <TableCell>{d.property_id}</TableCell>
                  <TableCell>{d.client_request_id || '-'}</TableCell>
                  <TableCell>{d.type === 'sale' ? 'بيع' : 'إيجار'}</TableCell>
                  <TableCell>{d.price.toLocaleString()} {d.currency}</TableCell>
                  <TableCell>{d.commission.toLocaleString()} {d.currency}</TableCell>
                  <TableCell><Badge variant={STATUS_BADGE[d.status] || 'default'}>{d.status}</Badge></TableCell>
                  <TableCell className="text-right">
                    <select value={d.status} onChange={(e) => handleStatus(d.id, e.target.value as Deal['status'])} className="text-xs border border-border rounded px-2 py-1">
                      <option value="draft">مسودة</option>
                      <option value="active">نشطة</option>
                      <option value="completed">مكتملة</option>
                      <option value="cancelled">ملغاة</option>
                    </select>
                    <button onClick={() => handleDelete(d.id)} className="text-destructive text-xs ml-2 hover:underline"><Trash2 className="h-3 w-3" /></button>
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
