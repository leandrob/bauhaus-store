import { useState, useEffect, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Minus, Plus, ShoppingCart, PackageX, ChevronLeft } from 'lucide-react';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Loading, EmptyState } from '@/components/ui/feedback';
import { ProductImage } from '@/components/ProductImage';
import { ProductCard } from '@/components/ProductCard';
import { formatMoney } from '@/lib/utils';
import { useCart } from '@/contexts/CartContext';
import { useToast } from '@/contexts/ToastContext';
import { useWsEvent } from '@/hooks/useWebSocket';

export default function ProductDetail() {
  const { slug } = useParams();
  const { addItem } = useCart();
  const toast = useToast();

  const [product, setProduct] = useState(null);
  const [related, setRelated] = useState([]);
  const [loading, setLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [activeImage, setActiveImage] = useState(0);
  const [qty, setQty] = useState(1);

  useEffect(() => {
    setLoading(true);
    setNotFound(false);
    setQty(1);
    setActiveImage(0);
    api.get(`/products/${slug}`)
      .then((p) => {
        setProduct(p);
        if (p.category_slug) {
          api.get(`/products?category=${p.category_slug}&limit=5`)
            .then((d) => setRelated(d.products.filter((x) => x.id !== p.id).slice(0, 4)))
            .catch(() => {});
        }
      })
      .catch(() => setNotFound(true))
      .finally(() => setLoading(false));
  }, [slug]);

  // Live stock updates for this product.
  useWsEvent('inventory_changed', useCallback(({ productId, inventory_qty }) => {
    setProduct((prev) => (prev && prev.id === productId ? { ...prev, inventory_qty } : prev));
  }, []));

  if (loading) return <Loading />;
  if (notFound || !product) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-8">
        <EmptyState
          icon={PackageX}
          title="Product not found"
          description="The product you're looking for doesn't exist or was removed."
          action={<Button asChild={false}><Link to="/products">Browse products</Link></Button>}
        />
      </div>
    );
  }

  const stock = product.inventory_qty;
  const onSale = product.compare_at_price && product.compare_at_price > product.price;
  const images = product.images?.length ? product.images : [{ url: null, alt: product.name }];

  const stockBadge =
    stock <= 0 ? <Badge variant="danger">Out of stock</Badge>
      : stock <= 5 ? <Badge variant="warning">Only {stock} left</Badge>
        : <Badge variant="success">In stock</Badge>;

  const handleAdd = () => {
    addItem(product, qty);
    toast.success(`${product.name} added to cart`);
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <Link to="/products" className="mb-6 inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary">
        <ChevronLeft className="h-4 w-4" /> Back to products
      </Link>

      <div className="grid gap-10 lg:grid-cols-2">
        {/* Gallery */}
        <div>
          <div className="aspect-square overflow-hidden rounded-xl border bg-secondary">
            <ProductImage src={images[activeImage]?.url} alt={product.name} className="h-full w-full" />
          </div>
          {images.length > 1 && (
            <div className="mt-3 flex gap-3">
              {images.map((img, i) => (
                <button
                  key={i}
                  onClick={() => setActiveImage(i)}
                  className={`h-20 w-20 overflow-hidden rounded-lg border-2 ${i === activeImage ? 'border-primary' : 'border-transparent'}`}
                >
                  <ProductImage src={img.url} alt={img.alt} className="h-full w-full" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Details */}
        <div>
          {product.category_name && (
            <Link to={`/category/${product.category_slug}`} className="text-sm font-medium uppercase tracking-wide text-muted-foreground hover:text-primary">
              {product.category_name}
            </Link>
          )}
          <h1 className="mt-1 text-3xl font-bold tracking-tight">{product.name}</h1>

          <div className="mt-4 flex items-center gap-3">
            <span className="text-3xl font-bold">{formatMoney(product.price)}</span>
            {onSale && (
              <>
                <span className="text-lg text-muted-foreground line-through">{formatMoney(product.compare_at_price)}</span>
                <Badge variant="danger">Sale</Badge>
              </>
            )}
          </div>

          <div className="mt-3">{stockBadge}</div>

          {product.short_description && (
            <p className="mt-5 text-muted-foreground">{product.short_description}</p>
          )}

          {/* Quantity + add to cart */}
          <div className="mt-6 flex flex-wrap items-center gap-4">
            <div className="flex items-center rounded-md border">
              <button
                className="flex h-10 w-10 items-center justify-center text-muted-foreground hover:bg-secondary disabled:opacity-40"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                disabled={qty <= 1}
                aria-label="Decrease"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-10 text-center text-sm font-medium">{qty}</span>
              <button
                className="flex h-10 w-10 items-center justify-center text-muted-foreground hover:bg-secondary disabled:opacity-40"
                onClick={() => setQty((q) => Math.min(stock, q + 1))}
                disabled={qty >= stock}
                aria-label="Increase"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
            <Button size="lg" onClick={handleAdd} disabled={stock <= 0} className="flex-1 sm:flex-none">
              <ShoppingCart className="h-4 w-4" /> Add to cart
            </Button>
          </div>

          {/* Full description */}
          {product.description && (
            <div className="mt-8 border-t pt-6">
              <h2 className="mb-2 font-semibold">Description</h2>
              <p className="whitespace-pre-line text-sm leading-relaxed text-muted-foreground">{product.description}</p>
            </div>
          )}

          {product.sku && (
            <p className="mt-4 text-xs text-muted-foreground">SKU: {product.sku}</p>
          )}
        </div>
      </div>

      {/* Related */}
      {related.length > 0 && (
        <section className="mt-16">
          <h2 className="mb-5 text-2xl font-bold tracking-tight">You might also like</h2>
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
            {related.map((p) => <ProductCard key={p.id} product={p} />)}
          </div>
        </section>
      )}
    </div>
  );
}
