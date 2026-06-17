import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Sparkles } from 'lucide-react';
import { api } from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Loading } from '@/components/ui/feedback';
import { ProductCard } from '@/components/ProductCard';
import { useSettings } from '@/hooks/useSettings';
import { useWsEvent } from '@/hooks/useWebSocket';

export default function Home() {
  const settings = useSettings();
  const [categories, setCategories] = useState([]);
  const [featured, setFeatured] = useState([]);
  const [latest, setLatest] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadFeatured = useCallback(() => {
    api.get('/products?featured=true&limit=8').then((d) => setFeatured(d.products)).catch(() => {});
  }, []);

  const loadAll = useCallback(() => {
    setLoading(true);
    Promise.all([
      api.get('/categories'),
      api.get('/products?featured=true&limit=8'),
      api.get('/products?limit=8'),
    ])
      .then(([cats, feat, recent]) => {
        setCategories(cats);
        setFeatured(feat.products);
        setLatest(recent.products);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => { loadAll(); }, [loadAll]);

  // Keep the storefront fresh when admins change products.
  useWsEvent('product_updated', loadFeatured);
  useWsEvent('product_created', loadFeatured);

  const storeName = settings.store_name || 'Bauhaus Store';

  return (
    <div>
      {/* Bauhaus hero: bold type on the left, geometric primary-color grid on the right */}
      <section className="border-b-4 border-foreground bg-background">
        <div className="mx-auto grid max-w-7xl grid-cols-1 lg:grid-cols-2">
          <div className="px-4 py-16 sm:py-24 lg:pr-12">
            <span className="inline-flex items-center gap-2 border-2 border-foreground bg-bauhaus-yellow px-3 py-1 text-sm font-bold uppercase tracking-wide text-foreground">
              <Sparkles className="h-4 w-4" /> New season, fresh finds
            </span>
            <h1 className="mt-6 text-5xl font-extrabold uppercase leading-[0.9] tracking-tight sm:text-6xl">
              Form,<br />
              <span className="text-bauhaus-red">function,</span><br />
              <span className="text-bauhaus-blue">everyday.</span>
            </h1>
            <p className="mt-6 max-w-md text-lg text-muted-foreground">
              Welcome to {storeName} — a curated collection of bold, useful goods you'll
              actually love to use.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link
                to="/products"
                className="inline-flex items-center gap-2 border-2 border-foreground bg-primary px-6 py-3 text-base font-bold uppercase tracking-wide text-primary-foreground transition-transform hover:-translate-y-0.5"
              >
                Shop all products <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          {/* Geometric composition */}
          <div className="relative hidden min-h-[420px] border-l-4 border-foreground bg-card lg:block">
            <div className="absolute inset-0 grid grid-cols-2 grid-rows-2">
              <div className="border-b-4 border-r-4 border-foreground bg-bauhaus-blue" />
              <div className="flex items-center justify-center border-b-4 border-foreground bg-bauhaus-yellow">
                <div className="h-28 w-28 rounded-full bg-foreground" />
              </div>
              <div className="flex items-center justify-center border-r-4 border-foreground bg-card">
                <div className="h-0 w-0 border-b-[120px] border-l-[70px] border-r-[70px] border-b-[#cf1f37] border-l-transparent border-r-transparent" />
              </div>
              <div className="bg-bauhaus-red" />
            </div>
          </div>
        </div>
      </section>

      {loading ? (
        <Loading />
      ) : (
        <div className="mx-auto max-w-7xl px-4 py-8 space-y-14">
          {/* Categories */}
          {categories.length > 0 && (
            <section>
              <h2 className="mb-5 text-2xl font-bold tracking-tight">Shop by category</h2>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-6">
                {categories.map((c) => (
                  <Link
                    key={c.id}
                    to={`/category/${c.slug}`}
                    className="group flex flex-col items-center justify-center gap-2 rounded-xl border bg-card p-6 text-center transition-shadow hover:shadow-md"
                  >
                    <span className="font-medium group-hover:text-primary">{c.name}</span>
                    <span className="text-xs text-muted-foreground">{c.product_count} items</span>
                  </Link>
                ))}
              </div>
            </section>
          )}

          {/* Featured */}
          {featured.length > 0 && (
            <section>
              <div className="mb-5 flex items-center justify-between">
                <h2 className="text-2xl font-bold tracking-tight">Featured products</h2>
                <Link to="/products" className="text-sm font-medium text-primary hover:underline">
                  View all
                </Link>
              </div>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                {featured.map((p) => <ProductCard key={p.id} product={p} />)}
              </div>
            </section>
          )}

          {/* New arrivals */}
          {latest.length > 0 && (
            <section>
              <h2 className="mb-5 text-2xl font-bold tracking-tight">New arrivals</h2>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
                {latest.map((p) => <ProductCard key={p.id} product={p} />)}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
