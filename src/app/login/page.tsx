'use client';
import { useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { useRouter } from 'next/navigation';

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError('');
    const data = new FormData(event.currentTarget);
    const { error } = await createClient().auth.signInWithPassword({
      email: String(data.get('email')),
      password: String(data.get('password')),
    });
    if (error) {
      setError('Unable to sign in. Check your email and password.');
      setLoading(false);
      return;
    }
    router.replace('/dashboard');
    router.refresh();
  }
  return (
    <main
      style={{
        minHeight: '100vh',
        display: 'grid',
        placeItems: 'center',
        padding: 20,
      }}
    >
      <section
        className='panel'
        style={{ width: 'min(420px,100%)', padding: 32 }}
      >
        <div
          style={{
            fontSize: 12,
            letterSpacing: '.12em',
            color: '#176b5b',
            fontWeight: 700,
          }}
        >
          FIELDWORK / OPERATIONS
        </div>
        <h1 style={{ margin: '12px 0 4px', fontSize: 30 }}>Welcome back</h1>
        <p className='muted'>Sign in to manage service operations.</p>
        <form
          onSubmit={submit}
          style={{ display: 'grid', gap: 16, marginTop: 26 }}
        >
          <label>
            Email
            <input name='email' type='email' autoComplete='email' required />
          </label>
          <label>
            Password
            <input
              name='password'
              type='password'
              autoComplete='current-password'
              required
            />
          </label>
          {error && (
            <p role='alert' style={{ color: '#b42318', margin: 0 }}>
              {error}
            </p>
          )}
          <button disabled={loading}>
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
      </section>
    </main>
  );
}
