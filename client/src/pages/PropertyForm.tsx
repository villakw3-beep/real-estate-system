import { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { fetchProperty, createProperty, updateProperty } from '../lib/api';
import { Property } from '../types';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Card, CardContent, CardHeader, CardTitle } from '../components/ui/Card';
import { Building2, Save2, ArrowLeft } from 'lucide-react';

const PURPOSE_OPTIONS = [
  { value: 'sale', label: 'بيع' },
  { value: 'rent', label: 'إيجار' },
];

export default function PropertyForm() {
  const { id } = useParams<{ id?: string }>();
  const navigate = useNavigate();
  const [property, setProperty] = useState<Partial<Property>>({
    code: '', purpose: 'sale', status: 'available', is_draft: false,
    governorate: '', area: '', civil_number: '', price: 0, size: 0,
    source_type: 'direct', type_id: '',
  });
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (id) {
      fetchProperty(id).then(({ data }) => setProperty(data)).catch(console.error);
    }
  }, [id]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...property,
        price: Number(property.price || 0),
        size: Number(property.size || 0),
      };
      if (id) await updateProperty(id, payload);
      else await createProperty(payload);
      navigate('/properties');
    } catch (err) {
      console.error(err);
      alert('فشل حفظ العقار');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="max-w-2xl mx-auto space-y-4">
      <Link to="/properties" className="flex items-center gap-2 text-sm text-villa-navy hover:underline">
        <ArrowLeft className="h-4 w-4" /> العودة إلى العقارات
      </Link>
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Building2 className="h-5 w-5 fill-villa-gold" />
            {id ? 'تعديل العقار' : 'إضافة عقار جديد'}
          </CardTitle>
        </CardHeader>
        <CardContent>
          <form id="propertyForm" onSubmit={handleSubmit} className="grid gap-4 md:grid-cols-2">
            <div className="md:col-span-2">
              <Input label="رمز العقار (مثال: P-0001)" value={property.code || ''} onChange={(e) => setProperty({ ...property, code: e.target.value })} required />
            </div>
            <Input label="المحافظة" value={property.governorate || ''} onChange={(e) => setProperty({ ...property, governorate: e.target.value })} required />
            <Input label="المنطقة" value={property.area || ''} onChange={(e) => setProperty({ ...property, area: e.target.value })} required />
            <Input label="الرقم المدني" value={property.civil_number || ''} onChange={(e) => setProperty({ ...property, civil_number: e.target.value })} />
            <Input label="النوع (مثل: شقة، عمارة، أرض)" value={property.type_id || ''} onChange={(e) => setProperty({ ...property, type_id: e.target.value })} />
            <div className="md:col-span-2">
              <label className="text-sm font-medium text-muted-foreground block mb-1">الغرض</label>
              <div className="flex gap-4">
                {PURPOSE_OPTIONS.map((o) => (
                  <label key={o.value} className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="radio"
                      name="purpose"
                      value={o.value}
                      checked={property.purpose === o.value}
                      onChange={(e) => setProperty({ ...property, purpose: e.target.value as 'sale' | 'rent' })}
                    />
                    {o.label}
                  </label>
                ))}
              </div>
            </div>
            <Input label="السعر (دينار كويتي)" type="number" value={String(property.price || 0)} onChange={(e) => setProperty({ ...property, price: Number(e.target.value) || 0 })} />
            <Input label="المساحة" type="number" value={String(property.size || 0)} onChange={(e) => setProperty({ ...property, size: Number(e.target.value) || 0 })} />
            <Input label="حالة التوافر (available/sold/rented/pending)" value={property.status || 'available'} onChange={(e) => setProperty({ ...property, status: e.target.value as any })} />
            <div className="md:col-span-2 flex items-center gap-2">
              <input id="is_draft" type="checkbox" checked={!!property.is_draft} onChange={(e) => setProperty({ ...property, is_draft: e.target.checked })} />
              <label htmlFor="is_draft" className="text-sm text-muted-foreground">مسودة (غير منشور)</label>
            </div>
          </form>
        </CardContent>
        <CardFooter className="flex justify-end gap-2">
          <Button variant="outline" asChild>
            <Link to="/properties">إلغاء</Link>
          </Button>
          <Button type="submit" disabled={saving}>
            {saving ? 'جاري الحفظ...' : <><Save2 className="h-4 w-4 mr-2" /> حفظ العقار</>}
          </Button>
        </CardFooter>
      </Card>
    </div>
  );
}
