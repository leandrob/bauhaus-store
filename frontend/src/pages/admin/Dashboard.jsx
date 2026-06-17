import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  DollarSign, ShoppingBag, Users, Package, Clock, AlertTriangle,
  PackagePlus, PackageMinus, UserPlus, RefreshCw, CreditCard, Truck, Activity as ActivityIcon,
} from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge, statusVariant } from '@/components/ui/badge';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { Loading, EmptyState } from '@/components/ui/feedback';
import { api } from '@/lib/api';
import { formatMoney, timeAgo, humanize } from '@/lib/utils';
import { useWsEvent } from '@/hooks/useWebSocket';

const METRIC_CARDS = [
  { key: 'totalRevenue', label: 'Revenue', icon: DollarSign, money: true, color: 'text-white bg-bauhaus-blue' },
  { key: 'orderCount', label: 'Orders', icon: ShoppingBag, color: 'text-white bg-bauhaus-red' },
  { key: 'customerCount', label: 'Customers', icon: Users, color: 'text-foreground bg-bauhaus-yellow' },
  { key: 'productCount', label: 'Active Products', icon: Package, color: 'text-white bg-foreground' },
  { key: 'pendingOrders', label: 'Pending Orders', icon: Clock, color: 'text-foreground bg-bauhaus-yellow' },
  { key: 'lowStock', label: 'Low Stock', icon: AlertTriangle, color: 'text-white bg-bauhaus-red' },
];

const ACTIVITY_ICONS = {
  product_created: PackagePlus,
  product_updated: RefreshCw,
  product_deleted: PackageMinus,
  inventory_changed: Package,
  order_placed: ShoppingBag,
  order_status_changed: RefreshCw,
  payment_status_changed: CreditCard,
  payment_failed: CreditCard,
  fulfillment_status_changed: Truck,
  customer_registered: UserPlus,
  category_created: PackagePlus,
  category_updated: RefreshCw,
  category_deleted: PackageMinus,
};

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [activities, setActivities] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = () => {
    Promise.all([api.get('/dashboard'), api.get('/activities?limit=40')])
      .then(([dash, acts]) => {
        setData(dash);
        setActivities(acts);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => { load(); }, []);

  // Live: a new order bumps metrics and the recent list.
  useWsEvent('order_placed', (order) => {
    setData((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        metrics: {
          ...prev.metrics,
          orderCount: prev.metrics.orderCount + 1,
          totalRevenue: prev.metrics.totalRevenue + Number(order.total || 0),
        },
        recentOrders: [order, ...prev.recentOrders].slice(0, 8),
      };
    });
  });

  // Live: new activity feed entry.
  useWsEvent('activity_created', (activity) => {
    setActivities((prev) => [activity, ...prev].slice(0, 40));
  });

  if (loading) return <Loading label="Loading dashboard…" />;
  if (!data) return null;

  const maxRevenue = Math.max(1, ...data.salesByDay.map((d) => d.revenue));

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Dashboard</h1>
        <p className="text-muted-foreground">An overview of your store's activity.</p>
      </div>

      {/* Metrics */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
        {METRIC_CARDS.map((m) => {
          const value = data.metrics[m.key];
          return (
            <Card key={m.key}>
              <CardContent className="p-4">
                <div className={`mb-2 inline-flex h-9 w-9 items-center justify-center rounded-lg ${m.color}`}>
                  <m.icon className="h-5 w-5" />
                </div>
                <div className="text-2xl font-bold">{m.money ? formatMoney(value) : value}</div>
                <div className="text-xs text-muted-foreground">{m.label}</div>
              </CardContent>
            </Card>
          );
        })}
      </div>

      {/* Sales chart */}
      <Card>
        <CardHeader>
          <CardTitle>Revenue — last 14 days</CardTitle>
        </CardHeader>
        <CardContent>
          {data.salesByDay.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted-foreground">No sales in this period yet.</p>
          ) : (
            <div className="flex h-48 items-end gap-2">
              {data.salesByDay.map((d) => (
                <div key={d.day} className="group flex flex-1 flex-col items-center gap-1">
                  <div className="relative flex w-full flex-1 items-end">
                    <div
                      className="w-full rounded-t bg-primary/80 transition-all hover:bg-primary"
                      style={{ height: `${Math.max(4, (d.revenue / maxRevenue) * 100)}%` }}
                      title={`${formatMoney(d.revenue)} • ${d.orders} orders`}
                    />
                  </div>
                  <span className="text-[10px] text-muted-foreground">{d.day.slice(5)}</span>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Recent orders */}
        <Card>
          <CardHeader className="flex-row items-center justify-between">
            <CardTitle>Recent orders</CardTitle>
            <Link to="/admin/orders" className="text-sm text-primary hover:underline">View all</Link>
          </CardHeader>
          <CardContent className="p-0">
            {data.recentOrders.length === 0 ? (
              <p className="p-6 text-sm text-muted-foreground">No orders yet.</p>
            ) : (
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Order</TableHead>
                    <TableHead>Total</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead>When</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {data.recentOrders.map((o) => (
                    <TableRow key={o.id}>
                      <TableCell>
                        <Link to={`/admin/orders/${o.id}`} className="font-medium text-primary hover:underline">
                          {o.order_number}
                        </Link>
                        <div className="text-xs text-muted-foreground">{o.customer_email}</div>
                      </TableCell>
                      <TableCell>{formatMoney(o.total)}</TableCell>
                      <TableCell><Badge variant={statusVariant(o.order_status)}>{humanize(o.order_status)}</Badge></TableCell>
                      <TableCell className="text-xs text-muted-foreground">{timeAgo(o.created_at)}</TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            )}
          </CardContent>
        </Card>

        {/* Activity feed */}
        <Card>
          <CardHeader>
            <CardTitle>Activity feed</CardTitle>
          </CardHeader>
          <CardContent>
            {activities.length === 0 ? (
              <EmptyState icon={ActivityIcon} title="No activity yet" description="Store events will appear here." />
            ) : (
              <div className="max-h-96 space-y-3 overflow-y-auto scrollbar-thin pr-1">
                {activities.map((a) => {
                  const Icon = ACTIVITY_ICONS[a.type] || ActivityIcon;
                  return (
                    <div key={a.id} className="flex gap-3">
                      <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary text-muted-foreground">
                        <Icon className="h-4 w-4" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm">{a.message}</p>
                        <p className="text-xs text-muted-foreground">{timeAgo(a.created_at)}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
