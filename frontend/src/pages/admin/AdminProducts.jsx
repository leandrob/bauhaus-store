import { useState, useEffect, useCallback } from 'react';
import { Plus, Search, Pencil, Trash2, Star, Package } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import { Badge, statusVariant } from '@/components/ui/badge';
import { Card, CardContent } from '@/components/ui/card';
import { Table, TableHeader, TableBody, TableRow, TableHead, TableCell } from '@/components/ui/table';
import { Dialog, DialogHeader, DialogTitle, DialogDescription, DialogFooter } from '@/components/ui/dialog';
import { ConfirmDialog } from '@/components/ui/confirm-dialog';
import { Loading, EmptyState } from '@/components/ui/feedback';
import { ProductImage } from '@/components/ProductImage';
import { api } from '@/lib/api';
import { formatMoney, humanize } from '@/lib/utils';
import { useToast } from '@/contexts/ToastContext';
import { useWsEvent } from '@/hooks/useWebSocket';

const BLANK = {
  name: '', slug: '', short_description: '', description: '', sku: '',
  price: '', compare_at_price: '', category_id: '', inventory_qty: '0',
  status: 'draft', featured: false, images: '',
};

export default function AdminProducts() {
  const toast = useToast();
  const [products, setProducts] = useState([]);
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const [editing, setEditing] = useState(null); // product or null
  const [form, setForm] = useState(BLANK);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(() => {
    api.get('/products?limit=200')
      .then((data) => setProducts(data.products))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
    api.get('/categories').then(setCategories);
  }, [load]);

  useWsEvent('product_created', load);
  useWsEvent('product_updated', load);
  useWsEvent('product_deleted', load);

  const openCreate = () => {
    setEditing(null);
    setForm(BLANK);
  };

  const openEdit = (p) => {
    setEditing(p);
    setForm({
      name: p.name, slug: p.slug, short_description: p.short_description || '',
      description: p.description || '', sku: p.sku || '',
      price: String(p.price), compare_at_price: p.compare_at_price != null ? String(p.compare_at_price) : '',
      category_id: p.category_id != null ? String(p.category_id) : '',
      inventory_qty: String(p.inventory_qty), status: p.status, featured: !!p.featured,
      images: (p.images || []).map((i) => i.url).join('\n'),
    });
  };

  const [dialogOpen, setDialogOpen] = useState(false);

  // open dialog whenever we start create/edit
  const startCreate = () => { openCreate(); setDialogOpen(true); };
  const startEdit = (p) => { openEdit(p); setDialogOpen(true); };

  const save = async (e) => {
    e.preventDefault();
    if (!form.name.trim()) { toast.error('Name is required'); return; }
    setSaving(true);
    const payload = {
      name: form.name.trim(),
      slug: form.slug.trim() || undefined,
      short_description: form.short_description,
      description: form.description,
      sku: form.sku,
      price: Number(form.price) || 0,
      compare_at_price: form.compare_at_price ? Number(form.compare_at_price) : null,
      category_id: form.category_id ? Number(form.category_id) : null,
      inventory_qty: Number(form.inventory_qty) || 0,
      status: form.status,
      featured: form.featured,
      images: form.images.split('\n').map((s) => s.trim()).filter(Boolean),
    };
    try {
      if (editing) await api.put(`/products/${editing.id}`, payload);
      else await api.post('/products', payload);
      toast.success(editing ? 'Product updated' : 'Product created');
      setDialogOpen(false);
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const confirmDelete = async () => {
    setDeleting(true);
    try {
      await api.del(`/products/${deleteTarget.id}`);
      toast.success('Product deleted');
      setDeleteTarget(null);
      load();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDeleting(false);
    }
  };

  const filtered = products.filter((p) => {
    if (statusFilter && p.status !== statusFilter) return false;
    if (search && !`${p.name} ${p.sku}`.toLowerCase().includes(search.toLowerCase())) return false;
    return true;
  });

  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold">Products</h1>
          <p className="text-muted-foreground">{products.length} products in your catalog.</p>
        </div>
        <Button onClick={startCreate}><Plus className="h-4 w-4" /> New product</Button>
      </div>

      <Card>
        <CardContent className="p-4">
          <div className="flex flex-col gap-3 sm:flex-row">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input className="pl-9" placeholder="Search by name or SKU…" value={search} onChange={(e) => setSearch(e.target.value)} />
            </div>
            <Select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)} className="sm:w-48">
              <option value="">All statuses</option>
              <option value="draft">Draft</option>
              <option value="active">Active</option>
              <option value="archived">Archived</option>
            </Select>
          </div>
        </CardContent>
      </Card>

      {loading ? (
        <Loading />
      ) : filtered.length === 0 ? (
        <EmptyState icon={Package} title="No products found" description="Try adjusting your filters or add a new product."
          action={<Button onClick={startCreate}><Plus className="h-4 w-4" /> New product</Button>} />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Product</TableHead>
                <TableHead>SKU</TableHead>
                <TableHead>Category</TableHead>
                <TableHead>Price</TableHead>
                <TableHead>Stock</TableHead>
                <TableHead>Status</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((p) => (
                <TableRow key={p.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <ProductImage src={p.images?.[0]?.url} alt={p.name} className="h-10 w-10 rounded-md" />
                      <div className="flex items-center gap-1 font-medium">
                        {p.name}
                        {p.featured ? <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" /> : null}
                      </div>
                    </div>
                  </TableCell>
                  <TableCell className="text-muted-foreground">{p.sku || '—'}</TableCell>
                  <TableCell>{p.category_name || '—'}</TableCell>
                  <TableCell>{formatMoney(p.price)}</TableCell>
                  <TableCell className={p.inventory_qty <= 0 ? 'font-medium text-red-600' : ''}>{p.inventory_qty}</TableCell>
                  <TableCell><Badge variant={statusVariant(p.status)}>{humanize(p.status)}</Badge></TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button size="icon" variant="ghost" onClick={() => startEdit(p)} aria-label="Edit"><Pencil className="h-4 w-4" /></Button>
                      <Button size="icon" variant="ghost" onClick={() => setDeleteTarget(p)} aria-label="Delete"><Trash2 className="h-4 w-4 text-destructive" /></Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      {/* Create / edit dialog */}
      <Dialog open={dialogOpen} onClose={() => setDialogOpen(false)} className="max-w-2xl">
        <DialogHeader>
          <DialogTitle>{editing ? 'Edit product' : 'New product'}</DialogTitle>
          <DialogDescription>{editing ? 'Update the product details below.' : 'Add a new product to your catalog.'}</DialogDescription>
        </DialogHeader>
        <form onSubmit={save} className="space-y-4">
          <div className="space-y-2">
            <Label>Name *</Label>
            <Input value={form.name} onChange={set('name')} placeholder="Aurora Wireless Headphones" />
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Slug</Label>
              <Input value={form.slug} onChange={set('slug')} placeholder="auto-generated if blank" />
            </div>
            <div className="space-y-2">
              <Label>SKU</Label>
              <Input value={form.sku} onChange={set('sku')} />
            </div>
          </div>
          <div className="space-y-2">
            <Label>Short description</Label>
            <Input value={form.short_description} onChange={set('short_description')} />
          </div>
          <div className="space-y-2">
            <Label>Description</Label>
            <Textarea value={form.description} onChange={set('description')} rows={3} />
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="space-y-2">
              <Label>Price</Label>
              <Input type="number" step="0.01" value={form.price} onChange={set('price')} />
            </div>
            <div className="space-y-2">
              <Label>Compare-at price</Label>
              <Input type="number" step="0.01" value={form.compare_at_price} onChange={set('compare_at_price')} />
            </div>
            <div className="space-y-2">
              <Label>Inventory</Label>
              <Input type="number" value={form.inventory_qty} onChange={set('inventory_qty')} />
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label>Category</Label>
              <Select value={form.category_id} onChange={set('category_id')}>
                <option value="">Uncategorized</option>
                {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
              </Select>
            </div>
            <div className="space-y-2">
              <Label>Status</Label>
              <Select value={form.status} onChange={set('status')}>
                <option value="draft">Draft</option>
                <option value="active">Active</option>
                <option value="archived">Archived</option>
              </Select>
            </div>
          </div>
          <div className="space-y-2">
            <Label>Image URLs (one per line)</Label>
            <Textarea value={form.images} onChange={set('images')} rows={2} placeholder="https://…/image.jpg" />
          </div>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" className="h-4 w-4 rounded border-input" checked={form.featured}
              onChange={(e) => setForm((f) => ({ ...f, featured: e.target.checked }))} />
            Featured product
          </label>
          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)}>Cancel</Button>
            <Button type="submit" disabled={saving}>{saving ? 'Saving…' : editing ? 'Save changes' : 'Create product'}</Button>
          </DialogFooter>
        </form>
      </Dialog>

      <ConfirmDialog
        open={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
        loading={deleting}
        title="Delete product?"
        description={deleteTarget ? `"${deleteTarget.name}" will be permanently removed.` : ''}
        confirmLabel="Delete"
      />
    </div>
  );
}
