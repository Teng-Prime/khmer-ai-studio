'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Spinner from '../components/ui/Spinner';

export default function HomePage() {
  const router = useRouter();

  useEffect(() => {
    const token =
      typeof window !== 'undefined'
        ? localStorage.getItem('khmer_studio_token')
        : null;
    if (token) {
      router.replace('/studio');
    } else {
      router.replace('/login');
    }
  }, [router]);

  return (
    <div className="min-h-screen bg-[#0a0e1a] flex flex-col items-center justify-center gap-3">
      <Spinner size="lg" />
      <p className="text-sm text-[#94a3b8]">កំពុងបើកស្ទូឌីយោ...</p>
    </div>
  );
}
