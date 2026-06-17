import { Link } from 'react-router-dom';
import { ShoppingCart } from 'lucide-react';
import { ProductImage } from './ProductImage';
import { Button } from './ui/button';
import { Badge } from './ui/badge';
import { formatMoney } from '@/lib/utils';
import { useCart } from '@/contexts/CartContext';
import { useToast } from '@/contexts/ToastContext';

export function ProductCard({ product }) {
  const { addItem } = useCart();
  const toast = useToast();
  const outOfStock = product.inventory_qty <= 0;
  const onSale = product.compare_at_price && product.compare_at_price > product.price;

  const handleAdd = (e) => {
    e.preventDefault();
    addItem(product, 1);
    toast.success(`${product.name} added to cart`);
  };

  return (
    <Link
      to={`/product/${product.slug}`}
      className="group flex flex-col overflow-hidden rounded-xl border bg-card transition-shadow hover:shadow-md"
    >
      <div className="relative aspect-square overflow-hidden bg-secondary">
        <ProductImage
          src={product.images?.[0]?.url}
          alt={product.name}
          className="h-full w-full transition-transform duration-300 group-hover:scale-105"
        />
        <div className="absolute left-2 top-2 flex flex-col gap-1">
          {onSale && <Badge variant="danger">Sale</Badge>}
          {product.featured && <Badge variant="info">Featured</Badge>}
        </div>
        {outOfStock && (
          <div className="absolute inset-0 flex items-center justify-center bg-background/70">
            <Badge variant="muted">Out of stock</Badge>
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col p-4">
        {product.category_name && (
          <span className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
            {product.category_name}
          </span>
        )}
        <h3 className="mt-1 line-clamp-1 font-medium group-hover:text-primary">{product.name}</h3>
        <p className="mt-1 line-clamp-2 flex-1 text-sm text-muted-foreground">
          {product.short_description}
        </p>

        <div className="mt-3 flex items-center justify-between">
          <div className="flex items-baseline gap-2">
            <span className="font-semibold">{formatMoney(product.price)}</span>
            {onSale && (
              <span className="text-sm text-muted-foreground line-through">
                {formatMoney(product.compare_at_price)}
              </span>
            )}
          </div>
          <Button size="icon" variant="secondary" onClick={handleAdd} disabled={outOfStock} aria-label="Add to cart">
            <ShoppingCart className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </Link>
  );
}
