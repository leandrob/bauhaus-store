import { Link } from 'react-router-dom';
import { ShoppingCart, Trash2, Minus, Plus, AlertTriangle, ArrowRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { EmptyState } from '@/components/ui/feedback';
import { ProductImage } from '@/components/ProductImage';
import { formatMoney } from '@/lib/utils';
import { useCart } from '@/contexts/CartContext';

export default function Cart() {
  const { items, updateQuantity, removeItem, subtotal } = useCart();

  const hasStockIssue = items.some(
    (it) => it.inventory_qty <= 0 || it.quantity > it.inventory_qty
  );
  const estimatedTax = subtotal * 0.08;
  const estimatedTotal = subtotal + estimatedTax;

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-16">
        <EmptyState
          icon={ShoppingCart}
          title="Your cart is empty"
          description="Looks like you haven't added anything yet. Let's fix that."
          action={
            <Button asChild={false}>
              <Link to="/products">Start shopping</Link>
            </Button>
          }
        />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <h1 className="mb-6 text-2xl font-bold">Shopping Cart</h1>

      <div className="grid gap-8 lg:grid-cols-3">
        {/* Items */}
        <div className="space-y-4 lg:col-span-2">
          {items.map((item) => {
            const outOfStock = item.inventory_qty <= 0;
            const overStock = item.quantity > item.inventory_qty;
            const lineTotal = item.price * item.quantity;
            return (
              <Card key={item.productId}>
                <CardContent className="flex gap-4 p-4">
                  <Link to={`/product/${item.slug}`} className="shrink-0">
                    <ProductImage
                      src={item.image}
                      alt={item.name}
                      className="h-24 w-24 rounded-lg"
                    />
                  </Link>

                  <div className="flex min-w-0 flex-1 flex-col">
                    <div className="flex items-start justify-between gap-2">
                      <Link
                        to={`/product/${item.slug}`}
                        className="line-clamp-2 font-medium hover:text-primary"
                      >
                        {item.name}
                      </Link>
                      <button
                        onClick={() => removeItem(item.productId)}
                        className="text-muted-foreground hover:text-destructive"
                        aria-label="Remove"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="mt-1 text-sm text-muted-foreground">
                      {formatMoney(item.price)} each
                    </div>

                    {(outOfStock || overStock) && (
                      <Badge variant="warning" className="mt-2 w-fit gap-1">
                        <AlertTriangle className="h-3 w-3" />
                        {outOfStock
                          ? 'Out of stock'
                          : `Only ${item.inventory_qty} in stock`}
                      </Badge>
                    )}

                    <div className="mt-auto flex items-center justify-between pt-3">
                      <div className="flex items-center rounded-md border">
                        <button
                          className="flex h-8 w-8 items-center justify-center text-muted-foreground hover:bg-secondary disabled:opacity-40"
                          onClick={() => updateQuantity(item.productId, item.quantity - 1)}
                          disabled={item.quantity <= 1}
                          aria-label="Decrease"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <span className="w-10 text-center text-sm font-medium">
                          {item.quantity}
                        </span>
                        <button
                          className="flex h-8 w-8 items-center justify-center text-muted-foreground hover:bg-secondary disabled:opacity-40"
                          onClick={() => updateQuantity(item.productId, item.quantity + 1)}
                          disabled={item.quantity >= item.inventory_qty}
                          aria-label="Increase"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                      <span className="font-semibold">{formatMoney(lineTotal)}</span>
                    </div>
                  </div>
                </CardContent>
              </Card>
            );
          })}

          <Link to="/products" className="inline-block text-sm font-medium text-primary hover:underline">
            ← Continue shopping
          </Link>
        </div>

        {/* Summary */}
        <div>
          <Card className="sticky top-20">
            <CardHeader>
              <CardTitle>Order Summary</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-muted-foreground">Subtotal</span>
                <span>{formatMoney(subtotal)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Estimated tax</span>
                <span>{formatMoney(estimatedTax)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-muted-foreground">Shipping</span>
                <span className="text-muted-foreground">Calculated at checkout</span>
              </div>
              <div className="flex justify-between border-t pt-3 text-base font-semibold">
                <span>Estimated total</span>
                <span>{formatMoney(estimatedTotal)}</span>
              </div>

              {hasStockIssue && (
                <p className="flex items-center gap-1.5 text-xs text-amber-600">
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Resolve stock issues to continue.
                </p>
              )}

              <Button asChild={false} className="w-full" disabled={hasStockIssue}>
                <Link to="/checkout" className="flex items-center justify-center gap-2">
                  Proceed to checkout <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
