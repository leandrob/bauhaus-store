import { useState, useEffect } from 'react';
import { useNavigate, Navigate, Link } from 'react-router-dom';
import { Lock, CreditCard } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ProductImage } from '@/components/ProductImage';
import { Spinner } from '@/components/ui/feedback';
import { formatMoney, cn } from '@/lib/utils';
import { api } from '@/lib/api';
import { useCart } from '@/contexts/CartContext';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';

const SHIPPING_OPTIONS = [
  { id: 'standard', label: 'Standard', detail: '5–7 business days', cost: 5.99 },
  { id: 'express', label: 'Express', detail: '1–2 business days', cost: 19.99 },
  { id: 'pickup', label: 'Local pickup', detail: 'Ready in 24 hours', cost: 0 },
];

const emptyAddress = {
  name: '', line1: '', line2: '', city: '', state: '', postal_code: '', country: 'USA', phone: '',
};

export default function Checkout() {
  const { items, subtotal, clearCart } = useCart();
  const { customer } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [shipping, setShipping] = useState({ ...emptyAddress });
  const [billing, setBilling] = useState({ ...emptyAddress });
  const [billingSame, setBillingSame] = useState(true);
  const [shippingMethod, setShippingMethod] = useState('standard');
  const [card, setCard] = useState({ number: '', expiry: '', cvc: '' });
  const [simulateFailure, setSimulateFailure] = useState(false);
  const [notes, setNotes] = useState('');
  const [errors, setErrors] = useState({});
  const [submitting, setSubmitting] = useState(false);

  // Prefill from logged-in customer profile.
  useEffect(() => {
    if (customer) {
      setEmail((e) => e || customer.email || '');
      setShipping((s) => ({
        ...s,
        name: s.name || `${customer.first_name || ''} ${customer.last_name || ''}`.trim(),
        phone: s.phone || customer.phone || '',
      }));
    }
  }, [customer]);

  if (items.length === 0) return <Navigate to="/cart" replace />;

  const shippingCost = SHIPPING_OPTIONS.find((o) => o.id === shippingMethod)?.cost ?? 0;
  const tax = Math.round(subtotal * 0.08 * 100) / 100;
  const total = Math.round((subtotal + tax + shippingCost) * 100) / 100;

  const setShip = (field) => (e) => setShipping((s) => ({ ...s, [field]: e.target.value }));
  const setBill = (field) => (e) => setBilling((b) => ({ ...b, [field]: e.target.value }));

  const validate = () => {
    const errs = {};
    if (!email.trim() || !/\S+@\S+\.\S+/.test(email)) errs.email = 'Valid email required';
    if (!shipping.name.trim()) errs.name = 'Required';
    if (!shipping.line1.trim()) errs.line1 = 'Required';
    if (!shipping.city.trim()) errs.city = 'Required';
    if (!shipping.postal_code.trim()) errs.postal_code = 'Required';
    setErrors(errs);
    return Object.keys(errs).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) {
      toast.error('Please fill in the required fields.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await api.post('/orders/checkout', {
        items: items.map((it) => ({ productId: it.productId, quantity: it.quantity })),
        email: email.trim(),
        shippingAddress: shipping,
        billingAddress: billingSame ? shipping : billing,
        shippingMethod,
        paymentMethod: 'card',
        notes,
        simulateFailure,
      });
      clearCart();
      toast.success('Order placed successfully!');
      navigate(`/order-confirmation/${res.order.id}`, { state: { order: res.order } });
    } catch (err) {
      if (err.status === 402) {
        toast.error('Payment failed — please try again.');
      } else if (err.status === 409) {
        toast.error(err.message);
      } else {
        toast.error(err.message || 'Checkout failed.');
      }
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-6xl px-4 py-8">
      <h1 className="mb-6 text-2xl font-bold">Checkout</h1>

      <form onSubmit={handleSubmit} className="grid gap-8 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Contact */}
          <Card>
            <CardHeader><CardTitle>Contact information</CardTitle></CardHeader>
            <CardContent>
              <Field label="Email" error={errors.email}>
                <Input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                />
              </Field>
            </CardContent>
          </Card>

          {/* Shipping address */}
          <Card>
            <CardHeader><CardTitle>Shipping address</CardTitle></CardHeader>
            <CardContent className="grid gap-4 sm:grid-cols-2">
              <Field label="Full name" error={errors.name} className="sm:col-span-2">
                <Input value={shipping.name} onChange={setShip('name')} />
              </Field>
              <Field label="Address" error={errors.line1} className="sm:col-span-2">
                <Input value={shipping.line1} onChange={setShip('line1')} placeholder="Street address" />
              </Field>
              <Field label="Apartment, suite (optional)" className="sm:col-span-2">
                <Input value={shipping.line2} onChange={setShip('line2')} />
              </Field>
              <Field label="City" error={errors.city}>
                <Input value={shipping.city} onChange={setShip('city')} />
              </Field>
              <Field label="State / Province">
                <Input value={shipping.state} onChange={setShip('state')} />
              </Field>
              <Field label="Postal code" error={errors.postal_code}>
                <Input value={shipping.postal_code} onChange={setShip('postal_code')} />
              </Field>
              <Field label="Country">
                <Input value={shipping.country} onChange={setShip('country')} />
              </Field>
              <Field label="Phone (optional)" className="sm:col-span-2">
                <Input value={shipping.phone} onChange={setShip('phone')} />
              </Field>
            </CardContent>
          </Card>

          {/* Billing */}
          <Card>
            <CardHeader><CardTitle>Billing address</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <label className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={billingSame}
                  onChange={(e) => setBillingSame(e.target.checked)}
                  className="h-4 w-4 rounded border-input"
                />
                Same as shipping address
              </label>
              {!billingSame && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Full name" className="sm:col-span-2">
                    <Input value={billing.name} onChange={setBill('name')} />
                  </Field>
                  <Field label="Address" className="sm:col-span-2">
                    <Input value={billing.line1} onChange={setBill('line1')} />
                  </Field>
                  <Field label="City"><Input value={billing.city} onChange={setBill('city')} /></Field>
                  <Field label="State / Province"><Input value={billing.state} onChange={setBill('state')} /></Field>
                  <Field label="Postal code"><Input value={billing.postal_code} onChange={setBill('postal_code')} /></Field>
                  <Field label="Country"><Input value={billing.country} onChange={setBill('country')} /></Field>
                </div>
              )}
            </CardContent>
          </Card>

          {/* Shipping method */}
          <Card>
            <CardHeader><CardTitle>Shipping method</CardTitle></CardHeader>
            <CardContent className="space-y-2">
              {SHIPPING_OPTIONS.map((opt) => (
                <label
                  key={opt.id}
                  className={cn(
                    'flex cursor-pointer items-center justify-between rounded-lg border p-3 transition-colors',
                    shippingMethod === opt.id ? 'border-primary bg-accent' : 'hover:bg-secondary'
                  )}
                >
                  <div className="flex items-center gap-3">
                    <input
                      type="radio"
                      name="shipping"
                      checked={shippingMethod === opt.id}
                      onChange={() => setShippingMethod(opt.id)}
                      className="h-4 w-4"
                    />
                    <div>
                      <div className="text-sm font-medium">{opt.label}</div>
                      <div className="text-xs text-muted-foreground">{opt.detail}</div>
                    </div>
                  </div>
                  <span className="text-sm font-medium">
                    {opt.cost === 0 ? 'Free' : formatMoney(opt.cost)}
                  </span>
                </label>
              ))}
            </CardContent>
          </Card>

          {/* Payment (simulated) */}
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <CreditCard className="h-4 w-4" /> Payment
              </CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="flex items-center gap-1.5 rounded-md bg-secondary p-2 text-xs text-muted-foreground">
                <Lock className="h-3.5 w-3.5" /> Simulated payment — no real charge will be made.
              </p>
              <Field label="Card number">
                <Input
                  value={card.number}
                  onChange={(e) => setCard((c) => ({ ...c, number: e.target.value }))}
                  placeholder="4242 4242 4242 4242"
                />
              </Field>
              <div className="grid grid-cols-2 gap-4">
                <Field label="Expiry">
                  <Input
                    value={card.expiry}
                    onChange={(e) => setCard((c) => ({ ...c, expiry: e.target.value }))}
                    placeholder="MM/YY"
                  />
                </Field>
                <Field label="CVC">
                  <Input
                    value={card.cvc}
                    onChange={(e) => setCard((c) => ({ ...c, cvc: e.target.value }))}
                    placeholder="123"
                  />
                </Field>
              </div>
              <label className="flex items-center gap-2 text-sm text-amber-600">
                <input
                  type="checkbox"
                  checked={simulateFailure}
                  onChange={(e) => setSimulateFailure(e.target.checked)}
                  className="h-4 w-4 rounded border-input"
                />
                Simulate a failed payment (for testing)
              </label>
            </CardContent>
          </Card>
        </div>

        {/* Order summary */}
        <div>
          <Card className="sticky top-20">
            <CardHeader><CardTitle>Order summary</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              <div className="space-y-3">
                {items.map((it) => (
                  <div key={it.productId} className="flex gap-3">
                    <div className="relative">
                      <ProductImage src={it.image} alt={it.name} className="h-14 w-14 rounded-md" />
                      <span className="absolute -right-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-xs font-bold text-primary-foreground">
                        {it.quantity}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-1 text-sm font-medium">{it.name}</p>
                      <p className="text-xs text-muted-foreground">{formatMoney(it.price)}</p>
                    </div>
                    <span className="text-sm font-medium">{formatMoney(it.price * it.quantity)}</span>
                  </div>
                ))}
              </div>

              <div className="space-y-2 border-t pt-4 text-sm">
                <Row label="Subtotal" value={formatMoney(subtotal)} />
                <Row label="Tax (8%)" value={formatMoney(tax)} />
                <Row label="Shipping" value={shippingCost === 0 ? 'Free' : formatMoney(shippingCost)} />
                <div className="flex justify-between border-t pt-2 text-base font-semibold">
                  <span>Total</span>
                  <span>{formatMoney(total)}</span>
                </div>
              </div>

              <Button type="submit" className="w-full" disabled={submitting}>
                {submitting ? <><Spinner className="h-4 w-4 text-primary-foreground" /> Processing…</> : `Pay ${formatMoney(total)}`}
              </Button>
              <Link to="/cart" className="block text-center text-sm text-muted-foreground hover:text-primary">
                Back to cart
              </Link>
            </CardContent>
          </Card>
        </div>
      </form>
    </div>
  );
}

function Field({ label, error, children, className }) {
  return (
    <div className={cn('space-y-1.5', className)}>
      <Label>{label}</Label>
      {children}
      {error && <p className="text-xs text-destructive">{error}</p>}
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
