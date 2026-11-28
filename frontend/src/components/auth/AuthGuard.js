'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../hooks/useAuth';
import Spinner from '../ui/Spinner';

export default function AuthGuard({ children }) {
  const router = useRouter();
  const { token, user, getMe } = useAuth();
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    let active = true;
    const verify = async () => {
      const storedToken =
        typeof window !== 'undefined'
          ? localStorage.getItem('khmer_studio_token')
          : null;

      if (!storedToken && !token) {
        router.replace('/login');
        return;
      }

      if (!user) {
        try {
          await getMe();
        } catch {
          router.replace('/login');
          return;
        }
      }

      if (active) setChecking(false);
    };

    verify();
    return () => {
      active = false;
    };
  }, [token, user, getMe, router]);

  if (checking) {
    return (
      <div className="min-h-screen bg-[#0a0e1a] flex flex-col items-center justify-center gap-3">
        <Spinner size="lg" />
        <p className="text-sm text-[#94a3b8]">កំពុងផ្ទៀងផ្ទាត់គណនី...</p>
      </div>
    );
  }

  return children;
}
