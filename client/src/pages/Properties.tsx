import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { fetchProperties, deleteProperty } from '../lib/api';
import { Property } from '../types';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Badge } from '../components/ui/Badge';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Table, TableCell, TableHeader } from '../components/ui/Table';
import { Plus, Trash2, Edit3 } from 'lucide-react';

const STATUS_BADGE: Record<string, string> = {
  available: 'success',
  sold: 'destructive',
  rented: 'secondary',
  pending: 'warning',
};

export default function Properties() {
  const [items, setItems] = useState<Property[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 0 });
  const [filters, setFilters] = useState({ status: '', purpose: '', governorate: '', area: '', search: '' });

  const load = async () => {
    try {
      const res = await fetchProperties({ ...filters, page: pagination.page, limit: pagination.limit });
      setItems(res.data);
      setPagination(res.pagination);
    } catch (err) {
      console.error(err);
    }
  };

  useEffect(() => { load(); }, [filters, pagination.page]);

  const handleDelete = async (id: string) => {
    if (!window.confirm('هل أنت متأكد من حذف هذا العقار؟')) return;
    await deleteProperty(id);
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">إدارة العقارات</h1>
          <p className="text-muted-foreground">إضافة وتعديل ومتابعة العقارات المتاحة للبيع أو الإيجار</p>
        </div>
        <Link to="/properties/create" className="flex items-center gap-2">
          <Button><Plus className="h-4 w-4" /> إضافة عقار</Button>
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>فلاتر البحث</CardTitle>
        </CardHeader>
        <CardContent className="grid grid-cols-2 md:grid-cols-5 gap-3 pb-2">
          <Input label="الحالة" value={filters.status} onChange={(e) => setFilters({ ...filters, status: e.target.value })} />
          <Input label="الغرض" value={filters.purpose} onChange={(e) => setFilters({ ...filters, purpose: e.target.value })} />
          <Input label="المحافظة" value={filters.governorate} onChange={(e) => setFilters({ ...filters, governorate: e.target.value })} />
          <Input label="المنطقة" value={filters.area} onChange={(e) => setFilters({ ...filters, area: e.target.value })} />
          <Input label="بحث (رمز/عنوان)" value={filters.search} onChange={(e) => setFilters({ ...filters, search: e.target.value })} />
        </CardContent>
      </Card>

      <div className="overflow-auto border border-border rounded-xl">
        <table className="w-full text-sm text-left rtl:text-right">
          <thead>
            <tr className="text-xs text-muted-foreground uppercase border-b border-border">
              <TableHeader>الرمز</TableHeader>
              <TableHeader>العنوان / المنطقة</TableHeader>
              <TableHeader>النوع</TableHeader>
              <TableHeader>الغرض</TableHeader>
              <TableHeader>السعر</TableHeader>
              <TableHeader>الحالة</TableHeader>
              <TableHeader className="text-right">الإجراءات</TableHeader>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {items.length === 0 ? (
              <tr><td colSpan={7} className="p-4 text-muted-foreground text-center">لا توجد عقارات</td></tr>
            ) : (
              items.map((p) => (
                <tr key={p.id} className="last:border-0 hover:bg-muted/50 transition">
                  <TableCell className="font-mono text-xs">{p.code}</TableCell>
                  <TableCell>{p.governorate} - {p.area}</TableCell>
                  <TableCell>{p.type_id || '-'}</TableCell>
                  <TableCell>{p.purpose === 'sale' ? 'بيع' : 'إيجار'}</TableCell>
                  <TableCell className="font-medium">{p.price.toLocaleString()} ك.د</TableCell>
                  <TableCell><Badge variant={STATUS_BADGE[p.status] || 'default'}>{p.status}</Badge></TableCell>
                  <TableCell className="text-right">
                    <Link to={`/properties/${p.id}/edit`} className="text-villa-navy hover:underline text-xs mr-2"><Edit3 className="h-3 w-3 mr-1" /> تعديل</Link>
                    <button onClick={() => handleDelete(p.id)} className="text-destructive hover:underline text-xs"><Trash2 className="h-3 w-3 mr-1" /> حذف</button>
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
