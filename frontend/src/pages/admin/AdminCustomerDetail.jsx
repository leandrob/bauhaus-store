import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, Pencil, MapPin } from 'lucide-react';
import { api } from '@/lib/api';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge, statusVariant } from '@/components/ui/badge';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { Dialog, DialogHeader, DialogTitle, DialogFooter } from '@/components/ui/dialog';
import { Loading, EmptyState } from '@/components/ui/feedback';
import { useToast } from '@/contexts/ToastContext';
import { formatMoney, formatDate, humanize } from '@/lib/utils';

export default function AdminCustomerDetail() {
  const { id } = useParams();
  const toast = useToast();
  const [customer, setCustomer] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [form, setForm] = useState({ first_name: '', last_name: '', phone: '' });
  const [savingProfile, setSavingProfile] = useState(false);

  useEffect(() => {
    let active = true;
    api.get(`/customers/${id}`)
      .then((data) => {
        if (!active) return;
        setCustomer(data);
        setNotes(data.notes || '');
        setForm({ first_name: data.first_name || '', last_name: data.last_name || '', phone: data.phone || '' });
      })
      .catch(() => active && setCustomer(null))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [id]);

  const saveNotes = async () => {
    setSavingNotes(true);
    try {
      await api.patch(`/customers/${id}`, { notes });
      toast.success('Notes saved');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingNotes(false);
    }
  };

  const saveProfile = async () => {
    setSavingProfile(true);
    try {
      const updated = await api.patch(`/customers/${id}`, form);
      setCustomer((prev) => ({ ...prev, ...updated }));
      toast.success('Profile updated');
      setEditOpen(false);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  if (loading) return <Loading label="Loading customer…" />;
  if (!customer) return <EmptyState title="Customer not found" />;

  const fullName = [customer.first_name, customer.last_name].filter(Boolean).join(' ') || 'Unnamed customer';

  return (
    <div className="space-y-6">
      <Link to="/admin/customers" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Back to customers
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{fullName}</h1>
          <p className="text-sm text-muted-foreground">Joined {formatDate(customer.created_at)}</p>
        </div>
        <Button variant="outline" size="sm" onClick={() => setEditOpen(true)}>
          <Pencil className="h-4 w-4" /> Edit profile
        </Button>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6">
          <Card>
            <CardHeader><CardTitle>Profile</CardTitle></CardHeader>
            <CardContent className="space-y-2 text-sm">
              <Field label="Email" value={customer.email} />
              <Field label="Phone" value={customer.phone || '—'} />
              <Field label="Updated" value={formatDate(customer.updated_at)} />
            </CardContent>
          </Card>

          {customer.addresses?.length > 0 && (
            <Card>
              <CardHeader><CardTitle>Addresses</CardTitle></CardHeader>
              <CardContent className="space-y-3">
                {customer.addresses.map((a) => (
                  <div key={a.id} className="flex gap-2 text-sm">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground" />
                    <div>
                      <div className="font-medium">{humanize(a.type)}{a.is_default ? ' · Default' : ''}</div>
                      <div className="text-muted-foreground">
                        {a.line1}, {[a.city, a.state, a.postal_code].filter(Boolean).join(', ')}
                      </div>
                    </div>
                  </div>
                ))}
              </CardContent>
            </Card>
          )}

          <Card>
            <CardHeader><CardTitle>Internal notes</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Notes visible only to admins…" />
              <Button size="sm" onClick={saveNotes} disabled={savingNotes}>{savingNotes ? 'Saving…' : 'Save notes'}</Button>
            </CardContent>
          </Card>
        </div>

        <div className="lg:col-span-2">
          <Card>
            <CardHeader><CardTitle>Order history</CardTitle></CardHeader>
            <CardContent className="p-0">
              {customer.orders?.length ? (
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Order</TableHead>
                      <TableHead>Date</TableHead>
                      <TableHead>Total</TableHead>
                      <TableHead>Payment</TableHead>
                      <TableHead>Status</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {customer.orders.map((o) => (
                      <TableRow key={o.id}>
                        <TableCell>
                          <Link to={`/admin/orders/${o.id}`} className="font-medium text-primary hover:underline">{o.order_number}</Link>
                        </TableCell>
                        <TableCell className="text-muted-foreground">{formatDate(o.created_at)}</TableCell>
                        <TableCell className="font-medium">{formatMoney(o.total)}</TableCell>
                        <TableCell><Badge variant={statusVariant(o.payment_status)}>{humanize(o.payment_status)}</Badge></TableCell>
                        <TableCell><Badge variant={statusVariant(o.order_status)}>{humanize(o.order_status)}</Badge></TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              ) : (
                <div className="p-8 text-center text-sm text-muted-foreground">No orders yet.</div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>

      <Dialog open={editOpen} onClose={() => setEditOpen(false)} className="max-w-md">
        <DialogHeader><DialogTitle>Edit profile</DialogTitle></DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label>First name</Label>
              <Input value={form.first_name} onChange={(e) => setForm((f) => ({ ...f, first_name: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <Label>Last name</Label>
              <Input value={form.last_name} onChange={(e) => setForm((f) => ({ ...f, last_name: e.target.value }))} />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label>Phone</Label>
            <Input value={form.phone} onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))} />
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => setEditOpen(false)}>Cancel</Button>
          <Button onClick={saveProfile} disabled={savingProfile}>{savingProfile ? 'Saving…' : 'Save'}</Button>
        </DialogFooter>
      </Dialog>
    </div>
  );
}

function Field({ label, value }) {
  return (
    <div className="flex justify-between gap-4">
      <span className="text-muted-foreground">{label}</span>
      <span className="text-right font-medium">{value}</span>
    </div>
  );
}
