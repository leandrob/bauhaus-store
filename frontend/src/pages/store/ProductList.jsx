import { useState, useEffect, useCallback } from 'react';
import { useParams, useSearchParams, useLocation } from 'react-router-dom';
import { PackageSearch, SlidersHorizontal, Search } from 'lucide-react';
import { api } from '@/lib/api';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select } from '@/components/ui/select';
import { Button } from '@/components/ui/button';
import { Loading, EmptyState } from '@/components/ui/feedback';
import { ProductCard } from '@/components/ProductCard';
import { useWsEvent } from '@/hooks/useWebSocket';

export default function ProductList() {
  const { slug } = useParams();          // present on /category/:slug
  const location = useLocation();
  const isSearch = location.pathname.startsWith('/search');
  const [searchParams, setSearchParams] = useSearchParams();

  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [showFilters, setShowFilters] = useState(false);

  // Current filter values come from the URL so they persist across reloads.
  const q = searchParams.get('q') || '';
  const category = slug || searchParams.get('category') || '';
  const minPrice = searchParams.get('minPrice') || '';
  const maxPrice = searchParams.get('maxPrice') || '';
  const sort = searchParams.get('sort') || '';

  const [queryInput, setQueryInput] = useState(q);
  useEffect(() => { setQueryInput(q); }, [q]);

  useEffect(() => {
    api.get('/categories').then(setCategories).catch(() => {});
  }, []);

  const load = useCallback(() => {
    setLoading(true);
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (category) params.set('category', category);
    if (minPrice) params.set('minPrice', minPrice);
    if (maxPrice) params.set('maxPrice', maxPrice);
    if (sort) params.set('sort', sort);
    params.set('limit', '60');
    api.get(`/products?${params.toString()}`)
      .then((d) => { setProducts(d.products); setTotal(d.total); })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [q, category, minPrice, maxPrice, sort]);

  useEffect(() => { load(); }, [load]);
  useWsEvent('product_updated', load);

  // Updates a single search param while preserving the rest.
  const setParam = (key, value) => {
    const next = new URLSearchParams(searchParams);
    if (value) next.set(key, value);
    else next.delete(key);
    setSearchParams(next);
  };

  const onSearchSubmit = (e) => {
    e.preventDefault();
    setParam('q', queryInput.trim());
  };

  const activeCategory = categories.find((c) => c.slug === category);
  const heading = isSearch
    ? `Search${q ? `: "${q}"` : ''}`
    : activeCategory
      ? activeCategory.name
      : 'All products';

  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">{heading}</h1>
          <p className="text-sm text-muted-foreground">{total} product{total === 1 ? '' : 's'}</p>
        </div>
        <Button variant="outline" size="sm" className="lg:hidden" onClick={() => setShowFilters((v) => !v)}>
          <SlidersHorizontal className="h-4 w-4" /> Filters
        </Button>
      </div>

      <div className="grid gap-8 lg:grid-cols-[240px_1fr]">
        {/* Filters */}
        <aside className={`${showFilters ? 'block' : 'hidden'} space-y-5 lg:block`}>
          <form onSubmit={onSearchSubmit} className="space-y-2">
            <Label>Search</Label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={queryInput}
                onChange={(e) => setQueryInput(e.target.value)}
                placeholder="Search…"
                className="pl-9"
              />
            </div>
          </form>

          <div className="space-y-2">
            <Label>Category</Label>
            <Select value={category} onChange={(e) => setParam('category', e.target.value)}>
              <option value="">All categories</option>
              {categories.map((c) => (
                <option key={c.id} value={c.slug}>{c.name}</option>
              ))}
            </Select>
          </div>

          <div className="space-y-2">
            <Label>Price range</Label>
            <div className="flex items-center gap-2">
              <Input
                type="number" min="0" placeholder="Min"
                defaultValue={minPrice}
                onBlur={(e) => setParam('minPrice', e.target.value)}
              />
              <span className="text-muted-foreground">–</span>
              <Input
                type="number" min="0" placeholder="Max"
                defaultValue={maxPrice}
                onBlur={(e) => setParam('maxPrice', e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label>Sort by</Label>
            <Select value={sort} onChange={(e) => setParam('sort', e.target.value)}>
              <option value="">Newest</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="name_asc">Name: A to Z</option>
            </Select>
          </div>

          <Button
            variant="ghost"
            size="sm"
            className="w-full"
            onClick={() => setSearchParams(slug ? {} : new URLSearchParams())}
          >
            Clear filters
          </Button>
        </aside>

        {/* Results */}
        <div>
          {loading ? (
            <Loading />
          ) : products.length === 0 ? (
            <EmptyState
              icon={PackageSearch}
              title="No products found"
              description="Try adjusting your search or filters to find what you're looking for."
            />
          ) : (
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-4">
              {products.map((p) => <ProductCard key={p.id} product={p} />)}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
