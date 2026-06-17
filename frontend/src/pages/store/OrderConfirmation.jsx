import { useState, useEffect } from 'react';
import { useParams, useLocation, Link } from 'react-router-dom';
import { CheckCircle2, Package } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Loading } from '@/components/ui/feedback';
import { ProductImage } from '@/components/ProductImage';
import { formatMoney } from '@/lib/utils';
import { api } from '@/lib/api';
import { useAuth } from '@/contexts/AuthContext';

export default function OrderConfirmation() {
  const { id } = useParams();
  const location = useLocation();
  const { isAuthenticated } = useAuth();
  const [order, setOrder] = useState(location.state?.order || null);
  const [loading, setLoading] = useState(!order);

  useEffect(() => {
    if (order) return;
    api.get(`/orders/${id}`)
      .then(setOrder)
      .catch(() => setOrder(null))
      .finally(() => setLoading(false));
  }, [id, order]);

  if (loading) return <Loading />;

  const ship = order?.shipping_address;

  return (
    <div className="mx-auto max-w-2xl px-4 py-12">
      <div className="text-center">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-100">
          <CheckCircle2 className="h-9 w-9 text-emerald-600" />
        </div>
        <h1 className="mt-4 text-2xl font-bold">Thank you for your order!</h1>
        <p className="mt-1 text-muted-foreground">
          {order
            ? <>Your order <span className="font-medium text-foreground">{order.order_number}</span> is confirmed.</>
            : 'Your order has been placed.'}
        </p>
        <p className="text-sm text-muted-foreground">A confirmation has been sent to your email.</p>
      </div>

      {order && (
        <Card className="mt-8">
          <CardHeader><CardTitle>Order summary</CardTitle></CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-3">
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
            </div>

            <div className="space-y-2 border-t pt-4 text-sm">
              <Row label="Subtotal" value={formatMoney(order.subtotal)} />
              <Row label="Tax" value={formatMoney(order.tax)} />
              <Row label="Shipping" value={order.shipping_cost === 0 ? 'Free' : formatMoney(order.shipping_cost)} />
              <div className="flex justify-between border-t pt-2 text-base font-semibold">
                <span>Total</span>
                <span>{formatMoney(order.total)}</span>
              </div>
            </div>

            {ship && (
              <div className="border-t pt-4 text-sm">
                <p className="mb-1 font-medium">Shipping to</p>
                <p className="text-muted-foreground">
                  {ship.name}<br />
                  {ship.line1}{ship.line2 ? `, ${ship.line2}` : ''}<br />
                  {ship.city}{ship.state ? `, ${ship.state}` : ''} {ship.postal_code}<br />
                  {ship.country}
                </p>
              </div>
            )}
          </CardContent>
        </Card>
      )}

      <div className="mt-8 flex flex-col justify-center gap-3 sm:flex-row">
        <Button asChild={false}>
          <Link to="/products">Continue shopping</Link>
        </Button>
        {isAuthenticated && (
          <Button variant="outline" asChild={false}>
            <Link to="/account/orders" className="flex items-center gap-2">
              <Package className="h-4 w-4" /> View my orders
            </Link>
          </Button>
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
