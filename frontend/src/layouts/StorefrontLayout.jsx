import { useState } from 'react';
import { Outlet, Link, useNavigate, NavLink } from 'react-router-dom';
import { ShoppingCart, Search, Menu, X, User, Package, LogOut } from 'lucide-react';
import { BauhausMark } from '@/components/BauhausMark';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useCart } from '@/contexts/CartContext';
import { useAuth } from '@/contexts/AuthContext';
import { useSettings } from '@/hooks/useSettings';
import { cn } from '@/lib/utils';

export default function StorefrontLayout() {
  const { count } = useCart();
  const { isAuthenticated, user, logout } = useAuth();
  const settings = useSettings();
  const navigate = useNavigate();
  const [query, setQuery] = useState('');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);

  const onSearch = (e) => {
    e.preventDefault();
    if (query.trim()) navigate(`/search?q=${encodeURIComponent(query.trim())}`);
  };

  const navLinks = (
    <>
      <NavLink to="/products" className={({ isActive }) => cn('text-sm font-medium hover:text-primary', isActive && 'text-primary')}>
        All Products
      </NavLink>
      <NavLink to="/category/electronics" className="text-sm font-medium hover:text-primary">Electronics</NavLink>
      <NavLink to="/category/home-kitchen" className="text-sm font-medium hover:text-primary">Home</NavLink>
      <NavLink to="/category/apparel" className="text-sm font-medium hover:text-primary">Apparel</NavLink>
    </>
  );

  return (
    <div className="flex min-h-screen flex-col">
      <header className="sticky top-0 z-40 border-b bg-background/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-7xl items-center gap-4 px-4">
          <button className="md:hidden" onClick={() => setMobileOpen((v) => !v)} aria-label="Menu">
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>

          <Link to="/" className="flex items-center gap-2 text-lg font-extrabold uppercase tracking-tight">
            <BauhausMark className="h-8 w-8" />
            <span className="hidden sm:inline">{settings.store_name || 'Bauhaus Store'}</span>
          </Link>

          <nav className="ml-6 hidden items-center gap-6 md:flex">{navLinks}</nav>

          <form onSubmit={onSearch} className="ml-auto hidden flex-1 max-w-xs items-center sm:flex">
            <div className="relative w-full">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search products…"
                className="pl-9"
              />
            </div>
          </form>

          <div className="ml-auto flex items-center gap-1 sm:ml-2">
            {isAuthenticated ? (
              <div className="relative">
                <Button variant="ghost" size="icon" onClick={() => setMenuOpen((v) => !v)} aria-label="Account">
                  <User className="h-5 w-5" />
                </Button>
                {menuOpen && (
                  <>
                    <div className="fixed inset-0 z-10" onClick={() => setMenuOpen(false)} />
                    <div className="absolute right-0 z-20 mt-1 w-52 rounded-lg border bg-card p-1 shadow-lg">
                      <div className="border-b px-3 py-2 text-sm">
                        <div className="font-medium">{user.email}</div>
                      </div>
                      <MenuItem to="/account/orders" icon={Package} onClick={() => setMenuOpen(false)}>My Orders</MenuItem>
                      {user.role === 'admin' && (
                        <MenuItem to="/admin" icon={User} onClick={() => setMenuOpen(false)}>Admin Dashboard</MenuItem>
                      )}
                      <button
                        onClick={() => { logout(); setMenuOpen(false); navigate('/'); }}
                        className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-left hover:bg-secondary"
                      >
                        <LogOut className="h-4 w-4" /> Log out
                      </button>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <Button variant="ghost" asChild={false} onClick={() => navigate('/login')} className="hidden sm:inline-flex" size="sm">
                Sign in
              </Button>
            )}

            <Link to="/cart" className="relative">
              <Button variant="ghost" size="icon" aria-label="Cart">
                <ShoppingCart className="h-5 w-5" />
              </Button>
              {count > 0 && (
                <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-primary px-1 text-xs font-bold text-primary-foreground">
                  {count}
                </span>
              )}
            </Link>
          </div>
        </div>

        {/* Mobile nav */}
        {mobileOpen && (
          <div className="border-t md:hidden">
            <nav className="flex flex-col gap-3 p-4" onClick={() => setMobileOpen(false)}>
              {navLinks}
              {!isAuthenticated && <Link to="/login" className="text-sm font-medium">Sign in</Link>}
            </nav>
          </div>
        )}
      </header>

      <main className="flex-1">
        <Outlet />
      </main>

      <footer className="border-t bg-secondary/30">
        <div className="mx-auto max-w-7xl px-4 py-10 text-sm text-muted-foreground">
          <div className="flex flex-col items-center justify-between gap-4 sm:flex-row">
            <span className="font-extrabold uppercase tracking-tight text-foreground">{settings.store_name || 'Bauhaus Store'}</span>
            <span>A demo storefront. Payments are simulated.</span>
            <Link to="/admin/login" className="hover:text-primary">Admin</Link>
          </div>
        </div>
      </footer>
    </div>
  );
}

function MenuItem({ to, icon: Icon, children, onClick }) {
  return (
    <Link to={to} onClick={onClick} className="flex items-center gap-2 rounded-md px-3 py-2 text-sm hover:bg-secondary">
      <Icon className="h-4 w-4" /> {children}
    </Link>
  );
}
