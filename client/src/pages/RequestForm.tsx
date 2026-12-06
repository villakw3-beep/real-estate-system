import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { createRequest, updateRequest } from '../lib/api';
import { CustomerRequest } from '../types';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Users, Save2, ArrowLeft } from 'lucide-react';

const STATUS_OPTIONS = [
  { value: 'active', label: 'فعال' },
  { value: 'matched', label: 'مطابق' },
  { value: 'closed', label: 'مغلق' },
];

export default function RequestForm() {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const [request, setRequest] = useState<Partial<CustomerRequest>>({
    client_name: '', phone: '', governorate: '', area: '', status: 'active', min_price: 0, max_price: 0, type_id: '',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    // تُجلب البيانات عبر الـ API عند الحاجة؛ هنا نبسط النموذج للإضافة/التعديل
  }, [id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...request,
        min_price: Number(request.min_price || 0),
        max_price: Number(request.max_price || 0),
      };
      if (id) await updateRequest(id, payload);
      else await createRequest(payload);
      navigate('/requests');
    } catch (err) {
      console.error(err);
      alert('فشل حفظ طلب العميل');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-xl mx-auto space-y-4">
      <Link to="/requests" className="flex items-center gap-2 text-sm text-villa-navy hover:underline">
        <ArrowLeft className="h-4 w-4" /> العودة إلى الطلبات
      </Link>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Users className="h-5 w-5 fill-villa-gold" />
            {id ? 'تعديل طلب عميل' : 'إضافة طلب عميل جديد'}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="grid gap-4 md:grid-cols-2" id="requestForm">
            <Input label="اسم العميل" value={request.client_name || ''} onChange={(e) => setRequest({ ...request, client_name: e.target.value })} required />
            <Input label="الهاتف" value={request.phone || ''} onChange={(e) => setRequest({ ...request, phone: e.target.value })} required />
            <Input label="المحافظة" value={request.governorate || ''} onChange={(e) => setRequest({ ...request, governorate: e.target.value })} />
            <Input label="المنطقة" value={request.area || ''} onChange={(e) => setRequest({ ...request, area: e.target.value })} />
            <Input label="النوع المفضل (مثل: شقة، عمارة)" value={request.type_id || ''} onChange={(e) => setRequest({ ...request, type_id: e.target.value })} />
            <div className="md:col-span-2">
              <label className="text-sm font-medium text-muted-foreground block mb-1">الحالة</label>
              <div className="flex gap-4">
                {STATUS_OPTIONS.map((o) => (
                  <label key={o.value} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="status"
                      value={o.value}
                      checked={request.status === o.value}
                      onChange={(e) => setRequest({ ...request, status: e.target.value as any })}
                    />
                    {o.label}
                  </label>
                ))}
              </div>
            </div>
            <Input label="السعر الأدنى" type="number" value={String(request.min_price || 0)} onChange={(e) => setRequest({ ...request, min_price: Number(e.target.value) || 0 })} />
            <Input label="السعر الأعلى" type="number" value={String(request.max_price || 0)} onChange={(e) => setRequest({ ...request, max_price: Number(e.target.value) || 0 })} />
          </form>
        </CardContent>
        <CardFooter className="flex justify-end gap-2">
          <Button variant="outline" asChild>
            <Link to="/requests">إلغاء</Link>
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'جاري الحفظ...' : <><Save2 className="h-4 w-4 mr-2" /> حفظ الطلب</>}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
