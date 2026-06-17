import { useState, useEffect } from 'react';
import { Boxes, AlertTriangle } from 'lucide-react';
import { api } from '@/lib/api';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { Loading, EmptyState } from '@/components/ui/feedback';
import { useToast } from '@/contexts/ToastContext';
import { useWsEvent } from '@/hooks/useWebSocket';

export default function AdminInventory() {
  const toast = useToast();
  const [products, setProducts] = useState([]);
  const [threshold, setThreshold] = useState(5);
  const [loading, setLoading] = useState(true);
  const [drafts, setDrafts] = useState({});
  const [saving, setSaving] = useState({});

  useEffect(() => {
    api.get('/inventory')
      .then((data) => {
        setProducts(data.products);
        setThreshold(data.threshold);
      })
      .catch((err) => toast.error(err.message))
      .finally(() => setLoading(false));
  }, [toast]);

  // Live inventory changes (orders or other admins).
  useWsEvent('inventory_changed', ({ productId, inventory_qty }) => {
    setProducts((prev) =>
      prev.map((p) => (p.id === productId ? { ...p, inventory_qty, low_stock: inventory_qty <= threshold } : p))
    );
  });

  const adjust = async (product) => {
    const raw = drafts[product.id];
    const quantity = Number(raw);
    if (raw === undefined || raw === '' || Number.isNaN(quantity) || quantity < 0) {
      toast.error('Enter a valid quantity');
      return;
    }
    setSaving((s) => ({ ...s, [product.id]: true }));
    try {
      const res = await api.post(`/inventory/${product.id}/adjust`, { quantity });
      setProducts((prev) =>
        prev.map((p) => (p.id === product.id ? { ...p, inventory_qty: res.inventory_qty, low_stock: res.inventory_qty <= threshold } : p))
      );
      setDrafts((d) => ({ ...d, [product.id]: '' }));
      toast.success(`${product.name} stock set to ${res.inventory_qty}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving((s) => ({ ...s, [product.id]: false }));
    }
  };

  const lowCount = products.filter((p) => p.low_stock).length;

  if (loading) return <Loading label="Loading inventory…" />;

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Inventory</h1>
        <p className="text-sm text-muted-foreground">Track stock levels and update quantities. Low-stock threshold: {threshold}.</p>
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <Card><CardContent className="p-5"><div className="text-sm text-muted-foreground">Total products</div><div className="mt-1 text-2xl font-bold">{products.length}</div></CardContent></Card>
        <Card className={lowCount ? 'border-amber-300 bg-amber-50' : ''}>
          <CardContent className="p-5">
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              {lowCount > 0 && <AlertTriangle className="h-4 w-4 text-amber-600" />} Low stock
            </div>
            <div className="mt-1 text-2xl font-bold">{lowCount}</div>
          </CardContent>
        </Card>
        <Card><CardContent className="p-5"><div className="text-sm text-muted-foreground">Units in stock</div><div className="mt-1 text-2xl font-bold">{products.reduce((s, p) => s + p.inventory_qty, 0)}</div></CardContent></Card>
      </div>

      {products.length === 0 ? (
        <EmptyState icon={Boxes} title="No products" description="Add products to track their inventory." />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead>SKU</TableHead>
                <TableHead>In stock</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="w-64">Set quantity</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {products.map((p) => (
                <TableRow key={p.id}>
                  <TableCell className="font-medium">{p.name}</TableCell>
                  <TableCell className="text-muted-foreground">{p.sku || '—'}</TableCell>
                  <TableCell className="font-semibold">{p.inventory_qty}</TableCell>
                  <TableCell>
                    {p.inventory_qty <= 0 ? (
                      <Badge variant="danger">Out of stock</Badge>
                    ) : p.low_stock ? (
                      <Badge variant="warning">Low</Badge>
                    ) : (
                      <Badge variant="success">In stock</Badge>
                    )}
                  </TableCell>
                  <TableCell>
                    <div className="flex items-center gap-2">
                      <Input
                        type="number"
                        min="0"
                        className="h-9 w-24"
                        placeholder={String(p.inventory_qty)}
                        value={drafts[p.id] ?? ''}
                        onChange={(e) => setDrafts((d) => ({ ...d, [p.id]: e.target.value }))}
                      />
                      <Button size="sm" variant="outline" onClick={() => adjust(p)} disabled={saving[p.id]}>
                        {saving[p.id] ? '…' : 'Update'}
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}
    </div>
  );
}
