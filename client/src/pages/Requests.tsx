import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchRequests, deleteRequest } from '../lib/api';
import { CustomerRequest } from '../types';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Badge } from '../components/ui/Badge';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Table, TableCell, TableHeader } from '../components/ui/Table';
import { Plus, Trash2, Edit3 } from 'lucide-react';

const STATUS_BADGE: Record<string, string> = {
  active: 'default',
  matched: 'success',
  closed: 'secondary',
};

export default function Requests() {
  const [items, setItems] = useState<CustomerRequest[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 0 });
  const [filters, setFilters] = useState({ status: '', governorate: '', area: '', search: '' });

  const load = async () => {
    try {
      const res = await fetchRequests({ ...filters, page: pagination.page, limit: pagination.limit });
      setItems(res.data);
      setPagination(res.pagination);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => { load(); }, [filters, pagination.page]);

  const handleDelete = async (id: string) => {
    if (!window.confirm('هل أنت متأكد من حذف هذا الطلب؟')) return;
    await deleteRequest(id);
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">طلبات العملاء</h1>
          <p className="text-muted-foreground">إدارة طلبات العملاء البحث عن عقارات للبيع أو الإيجار</p>
        </div>
        <Link to="/requests/create" className="flex items-center gap-2">
          <Button><Plus className="h-4 w-4" /> طلب جديد</Button>
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>فلاتر البحث</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 md:grid-cols-5 gap-3 pb-2">
          <Input label="الحالة" value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })} />
          <Input label="المحافظة" value={filters.governorate} onChange={(e) => setFilters({ ...filters, governorate: e.target.value })} />
          <Input label="المنطقة" value={filters.area} onChange={(e) => setFilters({ ...filters, area: e.target.value })} />
          <Input label="بحث (اسم/هاتف)" value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} />
          <div className="md:col-span-2"></div>
        </CardContent>
      </Card>

      <div className="overflow-auto border border-border rounded-xl">
        <table className="w-full text-sm text-left rtl:text-right">
          <thead>
            <tr className="text-xs text-muted-foreground uppercase border-b border-border">
              <TableHeader>اسم العميل</TableHeader>
              <TableHeader>الهاتف</TableHeader>
              <TableHeader>المحافظة / المنطقة</TableHeader>
              <TableHeader>النطاق السعري</TableHeader>
              <TableHeader>الحالة</TableHeader>
              <TableHeader className="text-right">الإجراءات</TableHeader>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {items.length === 0 ? (
              <tr><td colSpan={6} className="p-4 text-muted-foreground text-center">لا توجد طلبات</td></tr>
            ) : (
              items.map((r) => (
                <tr key={r.id} className="last:border-0 hover:bg-muted/50 transition">
                  <TableCell>{r.client_name}</TableCell>
                  <TableCell className="font-mono text-xs">{r.phone}</TableCell>
                  <TableCell>{r.governorate} - {r.area}</TableCell>
                  <TableCell>{r.min_price.toLocaleString()} - {r.max_price.toLocaleString()} ك.د</TableCell>
                  <TableCell><Badge variant={STATUS_BADGE[r.status] || 'default'}>{r.status}</Badge></TableCell>
                  <TableCell className="text-right">
                    <Link to={`/requests/${r.id}/edit`} className="text-villa-navy hover:underline text-xs mr-2"><Edit3 className="h-3 w-3 mr-1" /> تعديل</Link>
                    <button onClick={() => handleDelete(r.id)} className="text-destructive hover:underline text-xs"><Trash2 className="h-3 w-3 mr-1" /> حذف</button>
                  </TableCell>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-sm">
        <div className="text-muted-foreground">
          الصفحة {pagination.page} من {pagination.totalPages} · إجمالي {pagination.total}
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled={pagination.page === 1} onClick={() => setPagination({ ...pagination, page: pagination.page - 1 })}>السابق</Button>
          <Button variant="outline" size="sm" disabled={pagination.page >= pagination.totalPages} onClick={() => setPagination({ ...pagination, page: pagination.page + 1 })}>التالي</Button>
        </div>
      </div>
    </div>
  );
}
