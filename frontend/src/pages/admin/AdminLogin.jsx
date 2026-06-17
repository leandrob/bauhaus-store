import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Store, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { BauhausMark } from '@/components/BauhausMark';
import { useAuth } from '@/contexts/AuthContext';
import { useToast } from '@/contexts/ToastContext';

export default function AdminLogin() {
  const { login, logout } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [email, setEmail] = useState('admin@store.test');
  const [password, setPassword] = useState('admin123');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user = await login(email, password);
      if (user.role !== 'admin') {
        logout();
        setError('Admin access required. Use an administrator account.');
        return;
      }
      toast.success('Welcome back');
      navigate('/admin');
    } catch (err) {
      setError(err.message || 'Invalid email or password');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen">
      {/* Branded Bauhaus panel */}
      <div className="relative hidden w-1/2 flex-col justify-between overflow-hidden bg-primary p-12 text-primary-foreground lg:flex">
        {/* Geometric primary-color shapes */}
        <div className="pointer-events-none absolute inset-0">
          <div className="absolute -right-16 -top-16 h-64 w-64 rounded-full bg-bauhaus-yellow" />
          <div className="absolute bottom-24 right-12 h-40 w-40 bg-bauhaus-red" />
          <div className="absolute -left-12 bottom-8 h-36 w-36 rotate-45 bg-bauhaus-yellow" />
        </div>
        <div className="relative flex items-center gap-2 text-lg font-extrabold uppercase tracking-tight">
          <span className="flex h-9 w-9 items-center justify-center bg-white/15">
            <BauhausMark className="h-6 w-6" />
          </span>
          Bauhaus Store
        </div>
        <div className="relative space-y-4">
          <h1 className="text-5xl font-extrabold uppercase leading-[0.95] tracking-tight">Form follows function.</h1>
          <p className="max-w-md text-primary-foreground/80">
            Products, orders, customers, and inventory — all in one bold, geometric dashboard with real-time updates.
          </p>
        </div>
        <p className="relative text-sm uppercase tracking-widest text-primary-foreground/60">Admin console</p>
      </div>

      {/* Form */}
      <div className="flex w-full items-center justify-center p-6 lg:w-1/2">
        <Card className="w-full max-w-sm border-0 shadow-none sm:border sm:shadow-sm">
          <CardHeader className="space-y-1 text-center">
            <div className="mx-auto mb-2 flex h-12 w-12 items-center justify-center rounded-xl bg-primary text-primary-foreground">
              <Store className="h-6 w-6" />
            </div>
            <CardTitle className="text-2xl">Admin sign in</CardTitle>
            <CardDescription>Enter your credentials to continue</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="space-y-2">
                <Label htmlFor="email">Email</Label>
                <Input id="email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="password">Password</Label>
                <Input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} required />
              </div>
              {error && <p className="text-sm text-destructive">{error}</p>}
              <Button type="submit" className="w-full" disabled={loading}>
                {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                Sign in
              </Button>
            </form>
            <p className="mt-4 rounded-md bg-secondary p-3 text-center text-xs text-muted-foreground">
              Demo admin: <span className="font-medium text-foreground">admin@store.test</span> / <span className="font-medium text-foreground">admin123</span>
            </p>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
