import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ShoppingBag, Search } from 'lucide-react';
import { api } from '@/lib/api';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Card } from '@/components/ui/card';
import { Badge, statusVariant } from '@/components/ui/badge';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { Loading, EmptyState } from '@/components/ui/feedback';
import { useToast } from '@/contexts/ToastContext';
import { useWsEvent } from '@/hooks/useWebSocket';
import { formatMoney, formatDate, humanize } from '@/lib/utils';

export default function AdminOrders() {
  const toast = useToast();
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [q, setQ] = useState('');
  const [filters, setFilters] = useState({ payment_status: '', fulfillment_status: '', order_status: '' });

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (q) params.set('q', q);
      Object.entries(filters).forEach(([k, v]) => v && params.set(k, v));
      const data = await api.get(`/orders?${params.toString()}`);
      setOrders(data);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  }, [q, filters, toast]);

  useEffect(() => {
    const t = setTimeout(load, 250);
    return () => clearTimeout(t);
  }, [load]);

  // Live updates
  useWsEvent('order_placed', (order) => {
    setOrders((prev) => (prev.some((o) => o.id === order.id) ? prev : [order, ...prev]));
  });
  useWsEvent('order_updated', (order) => {
    setOrders((prev) => prev.map((o) => (o.id === order.id ? { ...o, ...order } : o)));
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Orders</h1>
        <p className="text-sm text-muted-foreground">Search, filter, and manage customer orders.</p>
      </div>

      <Card className="p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search order # or email…"
              className="pl-9"
            />
          </div>
          <Select value={filters.payment_status} onChange={(e) => setFilters((f) => ({ ...f, payment_status: e.target.value }))} className="lg:w-44">
            <option value="">All payments</option>
            {['pending', 'paid', 'failed', 'refunded'].map((s) => <option key={s} value={s}>{humanize(s)}</option>)}
          </Select>
          <Select value={filters.fulfillment_status} onChange={(e) => setFilters((f) => ({ ...f, fulfillment_status: e.target.value }))} className="lg:w-48">
            <option value="">All fulfillment</option>
            {['unfulfilled', 'partially_fulfilled', 'fulfilled', 'cancelled'].map((s) => <option key={s} value={s}>{humanize(s)}</option>)}
          </Select>
          <Select value={filters.order_status} onChange={(e) => setFilters((f) => ({ ...f, order_status: e.target.value }))} className="lg:w-40">
            <option value="">All statuses</option>
            {['pending', 'confirmed', 'cancelled', 'completed'].map((s) => <option key={s} value={s}>{humanize(s)}</option>)}
          </Select>
        </div>
      </Card>

      {loading ? (
        <Loading label="Loading orders…" />
      ) : orders.length === 0 ? (
        <EmptyState icon={ShoppingBag} title="No orders found" description="Orders will appear here as customers check out." />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Order</TableHead>
                <TableHead>Customer</TableHead>
                <TableHead>Date</TableHead>
                <TableHead>Total</TableHead>
                <TableHead>Payment</TableHead>
                <TableHead>Fulfillment</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {orders.map((o) => (
                <TableRow key={o.id}>
                  <TableCell>
                    <Link to={`/admin/orders/${o.id}`} className="font-medium text-primary hover:underline">
                      {o.order_number}
                    </Link>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{o.customer_email}</TableCell>
                  <TableCell className="text-muted-foreground">{formatDate(o.created_at)}</TableCell>
                  <TableCell className="font-medium">{formatMoney(o.total)}</TableCell>
                  <TableCell><Badge variant={statusVariant(o.payment_status)}>{humanize(o.payment_status)}</Badge></TableCell>
                  <TableCell><Badge variant={statusVariant(o.fulfillment_status)}>{humanize(o.fulfillment_status)}</Badge></TableCell>
                  <TableCell><Badge variant={statusVariant(o.order_status)}>{humanize(o.order_status)}</Badge></TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}
