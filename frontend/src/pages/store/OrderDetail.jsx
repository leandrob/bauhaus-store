import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge, statusVariant } from '@/components/ui/badge';
import { Loading, EmptyState } from '@/components/ui/feedback';
import { ProductImage } from '@/components/ProductImage';
import { formatMoney, formatDate, humanize } from '@/lib/utils';
import { useWsEvent } from '@/hooks/useWebSocket';
import { api } from '@/lib/api';
import { Package } from 'lucide-react';

export default function OrderDetail() {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get(`/orders/${id}`)
      .then(setOrder)
      .catch(() => setOrder(null))
      .finally(() => setLoading(false));
  }, [id]);

  // Live-update this order if an admin changes its status.
  useWsEvent('order_updated', (updated) => {
    if (updated && String(updated.id) === String(id)) setOrder(updated);
  });

  if (loading) return <Loading />;
  if (!order) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-12">
        <EmptyState icon={Package} title="Order not found" description="We couldn't find this order." />
      </div>
    );
  }

  const ship = order.shipping_address;

  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <Link to="/account/orders" className="mb-4 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
        <ArrowLeft className="h-4 w-4" /> Back to orders
      </Link>

      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">{order.order_number}</h1>
          <p className="text-sm text-muted-foreground">Placed {formatDate(order.created_at, { withTime: true })}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge variant={statusVariant(order.payment_status)}>Payment: {humanize(order.payment_status)}</Badge>
          <Badge variant={statusVariant(order.fulfillment_status)}>{humanize(order.fulfillment_status)}</Badge>
          <Badge variant={statusVariant(order.order_status)}>{humanize(order.order_status)}</Badge>
        </div>
      </div>

      <div className="space-y-6">
        <Card>
          <CardHeader><CardTitle>Items</CardTitle></CardHeader>
          <CardContent className="space-y-3">
            {order.items?.map((item) => (
              <div key={item.id} className="flex items-center gap-3">
                <ProductImage src={null} alt={item.product_name} className="h-12 w-12 rounded-md" />
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-1 text-sm font-medium">{item.product_name}</p>
                  <p className="text-xs text-muted-foreground">Qty {item.quantity} · {formatMoney(item.price)}</p>
                </div>
                <span className="text-sm font-medium">{formatMoney(item.total)}</span>
              </div>
            ))}

            <div className="space-y-2 border-t pt-4 text-sm">
              <Row label="Subtotal" value={formatMoney(order.subtotal)} />
              <Row label="Tax" value={formatMoney(order.tax)} />
              <Row label="Shipping" value={order.shipping_cost === 0 ? 'Free' : formatMoney(order.shipping_cost)} />
              <div className="flex justify-between border-t pt-2 text-base font-semibold">
                <span>Total</span>
                <span>{formatMoney(order.total)}</span>
              </div>
            </div>
          </CardContent>
        </Card>

        {ship && (
          <Card>
            <CardHeader><CardTitle>Shipping address</CardTitle></CardHeader>
            <CardContent className="text-sm text-muted-foreground">
              {ship.name}<br />
              {ship.line1}{ship.line2 ? `, ${ship.line2}` : ''}<br />
              {ship.city}{ship.state ? `, ${ship.state}` : ''} {ship.postal_code}<br />
              {ship.country}
              {ship.phone && <><br />{ship.phone}</>}
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}

function Row({ label, value }) {
  return (
    <div className="flex justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span>{value}</span>
    </div>
  );
}
