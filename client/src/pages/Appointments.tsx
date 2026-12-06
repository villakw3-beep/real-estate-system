import { useEffect, useState } from 'react';
import { fetchAppointments, createAppointment, updateAppointment, deleteAppointment } from '../lib/api';
import { Appointment } from '../types';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Badge } from '../components/ui/Badge';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Table, TableCell, TableHeader } from '../components/ui/Table';
import { Calendar, Trash2 } from 'lucide-react';

const STATUS_BADGE: Record<string, string> = {
  scheduled: 'default',
  completed: 'success',
  cancelled: 'destructive',
  no_show: 'secondary',
};

export default function Appointments() {
  const [items, setItems] = useState<Appointment[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 20, total: 0, totalPages: 0 });
  const [form, setForm] = useState<Partial<Appointment>>({ property_id: '', scheduled_at: new Date().toISOString().slice(0, 16), status: 'scheduled', notes: '', client_request_id: '', staff_id: '' });
  const load = async () => {
    try {
      const res = await fetchAppointments({ page: pagination.page, limit: pagination.limit });
      setItems(res.data);
      setPagination(res.pagination);
    } catch (err) { console.error(err); }
  };

  useEffect(() => { load(); }, [pagination.page]);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createAppointment(form);
      setForm({ property_id: '', scheduled_at: new Date().toISOString().slice(0, 16), status: 'scheduled', notes: '', client_request_id: '', staff_id: '' });
      load();
    } catch (err) { console.error(err); alert('فشل إنشاء الموعد'); }
  };
  const handleDelete = async (id: string) => {
    if (!window.confirm('هل أنت متأكد من حذف هذا الموعد؟')) return;
    await deleteAppointment(id);
    load();
  };

  const handleStatus = async (id: string, status: Appointment['status']) => {
    await updateAppointment(id, { status });
    load();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">المواعيد</h1>
          <p className="text-muted-foreground">تحديد ومتابعة مواعيد عرض العقارات للعملاء</p>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Calendar className="h-5 w-5 fill-villa-gold" /> موعد جديد</CardTitle>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleCreate} className="space-y-4">
              <Input label="رقم العقار" value={form.property_id || ''} onChange={(e) => setForm({ ...form, property_id: e.target.value })} />
              <Input label="تاريخ ووقت الموعد" type="datetime-local" value={form.scheduled_at || ''} onChange={(e) => setForm({ ...form, scheduled_at: e.target.value })} />
              <Input label="رقم طلب العميل (اختياري)" value={form.client_request_id || ''} onChange={(e) => setForm({ ...form, client_request_id: e.target.value })} />
              <Input label="رقم الموظف (اختياري)" value={form.staff_id || ''} onChange={(e) => setForm({ ...form, staff_id: e.target.value })} />
              <Input label="ملاحظات" value={form.notes || ''} onChange={(e) => setForm({ ...form, notes: e.target.value })} />
              <Button type="submit" className="w-full">إضافة الموعد</Button>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>قائمة المواعيد</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="overflow-auto border border-border rounded-xl">
              <table className="w-full text-sm text-left rtl:text-right">
                <thead>
                  <tr className="text-xs text-muted-foreground uppercase border-b border-border">
                    <TableHeader>العقار</TableHeader>
                    <TableHeader>العميل</TableHeader>
                    <TableHeader>الموظف</TableHeader>
                    <TableHeader>التاريخ</TableHeader>
                    <TableHeader>الحالة</TableHeader>
                    <TableHeader className="text-right">الإجراءات</TableHeader>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {items.length === 0 ? (
                    <tr><td colSpan={6} className="p-4 text-muted-foreground text-center">لا توجد مواعيد</td></tr>
                  ) : (
                    items.map((a) => (
                      <tr key={a.id} className="last:border-0">
                        <TableCell>{a.property_id}</TableCell>
                        <TableCell>{a.client_request_id || '-'}</TableCell>
                        <TableCell>{a.staff_id || '-'}</TableCell>
                        <TableCell>{new Date(a.scheduled_at).toLocaleString('ar-SA')}</TableCell>
                        <TableCell><Badge variant={STATUS_BADGE[a.status] || 'default'}>{a.status}</Badge></TableCell>
                        <TableCell className="text-right">
                          <select value={a.status} onChange={(e) => handleStatus(a.id, e.target.value as Appointment['status'])} className="text-xs border border-border rounded px-2 py-1">
                            <option value="scheduled">مقرر</option>
                            <option value="completed">مكتمل</option>
                            <option value="cancelled">ملغى</option>
                            <option value="no_show">لم يحضر</option>
                          </select>
                          <button onClick={() => handleDelete(a.id)} className="text-destructive text-xs ml-2 hover:underline"><Trash2 className="h-3 w-3" /></button>
                        </TableCell>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>

      <div className="flex items-center justify-between text-sm">
        <div className="text-muted-foreground">الصفحة {pagination.page} من {pagination.totalPages} · إجمالي {pagination.total}</div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" disabled={pagination.page === 1} onClick={() => setPagination({ ...pagination, page: pagination.page - 1 })}>السابق</Button>
          <Button variant="outline" size="sm" disabled={pagination.page >= pagination.totalPages} onClick={() => setPagination({ ...pagination, page: pagination.page + 1 })}>التالي</Button>
        </div>
      </div>
    </div>
  );
}

