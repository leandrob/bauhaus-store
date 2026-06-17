import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { api } from '@/lib/api';
import { Card, CardHeader, CardTitle, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Select } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Badge, statusVariant } from '@/components/ui/badge';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { Loading, EmptyState } from '@/components/ui/feedback';
import { useToast } from '@/contexts/ToastContext';
import { useWsEvent } from '@/hooks/useWebSocket';
import { formatMoney, formatDate, humanize } from '@/lib/utils';

const PAYMENT = ['pending', 'paid', 'failed', 'refunded'];
const FULFILLMENT = ['unfulfilled', 'partially_fulfilled', 'fulfilled', 'cancelled'];
const ORDER = ['pending', 'confirmed', 'cancelled', 'completed'];

function AddressBlock({ title, address }) {
  if (!address) return null;
  return (
    <div>
      <h4 className="mb-1 text-xs font-semibold uppercase tracking-wide text-muted-foreground">{title}</h4>
      <div className="text-sm leading-relaxed">
        {address.name && <div>{address.name}</div>}
        {address.line1 && <div>{address.line1}</div>}
        {address.line2 && <div>{address.line2}</div>}
        <div>{[address.city, address.state, address.postal_code].filter(Boolean).join(', ')}</div>
        {address.country && <div>{address.country}</div>}
        {address.phone && <div className="text-muted-foreground">{address.phone}</div>}
      </div>
    </div>
  );
}

export default function AdminOrderDetail() {
  const { id } = useParams();
  const toast = useToast();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);
  const [notes, setNotes] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);

  useEffect(() => {
    let active = true;
    api.get(`/orders/${id}`)
      .then((data) => {
        if (!active) return;
        setOrder(data);
        setNotes(data.notes || '');
      })
      .catch(() => active && setOrder(null))
      .finally(() => active && setLoading(false));
    return () => { active = false; };
  }, [id]);

  // Live: reflect updates to this order made anywhere.
  useWsEvent('order_updated', (o) => {
    if (String(o.id) === String(id)) {
      setOrder((prev) => ({ ...prev, ...o }));
    }
  });

  const updateField = async (field, value) => {
    try {
      const updated = await api.patch(`/orders/${id}`, { [field]: value });
      setOrder((prev) => ({ ...prev, ...updated }));
      toast.success(`${humanize(field)} updated`);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const saveNotes = async () => {
    setSavingNotes(true);
    try {
      const updated = await api.patch(`/orders/${id}`, { notes });
      setOrder((prev) => ({ ...prev, ...updated }));
      toast.success('Notes saved');
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingNotes(false);
    }
  };

  if (loading) return <Loading label="Loading order…" />;
  if (!order) return <EmptyState title="Order not found" description="This order may have been removed." />;

  return (
    <div className="space-y-6">
      <Link to="/admin/orders" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="h-4 w-4" /> Back to orders
      </Link>

      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{order.order_number}</h1>
          <p className="text-sm text-muted-foreground">Placed {formatDate(order.created_at, { withTime: true })}</p>
        </div>
        <div className="flex gap-2">
          <Badge variant={statusVariant(order.payment_status)}>{humanize(order.payment_status)}</Badge>
          <Badge variant={statusVariant(order.fulfillment_status)}>{humanize(order.fulfillment_status)}</Badge>
          <Badge variant={statusVariant(order.order_status)}>{humanize(order.order_status)}</Badge>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          <Card>
            <CardHeader><CardTitle>Items</CardTitle></CardHeader>
            <CardContent className="p-0">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Product</TableHead>
                    <TableHead>SKU</TableHead>
                    <TableHead>Price</TableHead>
                    <TableHead>Qty</TableHead>
                    <TableHead className="text-right">Total</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {(order.items || []).map((it) => (
                    <TableRow key={it.id}>
                      <TableCell className="font-medium">{it.product_name}</TableCell>
                      <TableCell className="text-muted-foreground">{it.sku}</TableCell>
                      <TableCell>{formatMoney(it.price)}</TableCell>
                      <TableCell>{it.quantity}</TableCell>
                      <TableCell className="text-right">{formatMoney(it.total)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
              <div className="space-y-1 border-t p-4 text-sm">
                <Row label="Subtotal" value={formatMoney(order.subtotal)} />
                <Row label="Tax" value={formatMoney(order.tax)} />
                <Row label={`Shipping (${order.shipping_method || 'standard'})`} value={formatMoney(order.shipping_cost)} />
                <div className="flex justify-between border-t pt-2 text-base font-semibold">
                  <span>Total</span><span>{formatMoney(order.total)}</span>
                </div>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Internal notes</CardTitle></CardHeader>
            <CardContent className="space-y-3">
              <Textarea value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Add a note about this order…" />
              <Button onClick={saveNotes} disabled={savingNotes} size="sm">
                {savingNotes ? 'Saving…' : 'Save notes'}
              </Button>
            </CardContent>
          </Card>
        </div>

        <div className="space-y-6">
          <Card>
            <CardHeader><CardTitle>Update status</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-1.5">
                <Label>Payment status</Label>
                <Select value={order.payment_status} onChange={(e) => updateField('payment_status', e.target.value)}>
                  {PAYMENT.map((s) => <option key={s} value={s}>{humanize(s)}</option>)}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Fulfillment status</Label>
                <Select value={order.fulfillment_status} onChange={(e) => updateField('fulfillment_status', e.target.value)}>
                  {FULFILLMENT.map((s) => <option key={s} value={s}>{humanize(s)}</option>)}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label>Order status</Label>
                <Select value={order.order_status} onChange={(e) => updateField('order_status', e.target.value)}>
                  {ORDER.map((s) => <option key={s} value={s}>{humanize(s)}</option>)}
                </Select>
              </div>
            </CardContent>
          </Card>

          <Card>
            <CardHeader><CardTitle>Customer</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="text-sm">{order.customer_email}</div>
              <AddressBlock title="Shipping address" address={order.shipping_address} />
              <AddressBlock title="Billing address" address={order.billing_address} />
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex justify-between text-muted-foreground">
      <span>{label}</span><span className="text-foreground">{value}</span>
    </div>
  );
}
