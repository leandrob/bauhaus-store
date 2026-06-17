import { useState, useEffect } from 'react';
import { api } from '@/lib/api';
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Loading } from '@/components/ui/feedback';
import { useToast } from '@/contexts/ToastContext';

export default function AdminSettings() {
  const toast = useToast();
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    api.get('/settings')
      .then((data) => setSettings({
        store_name: data.store_name || '',
        currency: data.currency || 'USD',
        tax_rate: data.tax_rate || '0.08',
        low_stock_threshold: data.low_stock_threshold || '5',
        support_email: data.support_email || '',
      }))
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));
  }, [toast]);

  const set = (key) => (e) => setSettings((s) => ({ ...s, [key]: e.target.value }));

  const save = async () => {
    if (!settings.store_name.trim()) {
      toast.error('Store name is required');
      return;
    }
    setSaving(true);
    try {
      await api.put('/settings', settings);
      toast.success('Settings saved');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  if (loading || !settings) return <Loading label="Loading settings…" />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-sm text-muted-foreground">Configure your store preferences.</p>
      </div>

      <Card className="max-w-2xl">
        <CardHeader>
          <CardTitle>Store details</CardTitle>
          <CardDescription>These values are used across the storefront and checkout.</CardDescription>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="space-y-1.5">
            <Label>Store name</Label>
            <Input value={settings.store_name} onChange={set('store_name')} />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label>Currency</Label>
              <Input value={settings.currency} onChange={set('currency')} placeholder="USD" />
            </div>
            <div className="space-y-1.5">
              <Label>Support email</Label>
              <Input type="email" value={settings.support_email} onChange={set('support_email')} />
            </div>
            <div className="space-y-1.5">
              <Label>Tax rate (decimal, e.g. 0.08)</Label>
              <Input type="number" step="0.01" min="0" value={settings.tax_rate} onChange={set('tax_rate')} />
            </div>
            <div className="space-y-1.5">
              <Label>Low-stock threshold</Label>
              <Input type="number" min="0" value={settings.low_stock_threshold} onChange={set('low_stock_threshold')} />
            </div>
          </div>
        </CardContent>
        <CardFooter>
          <Button onClick={save} disabled={saving}>{saving ? 'Saving…' : 'Save settings'}</Button>
        </CardFooter>
      </Card>
    </div>
  );
}
