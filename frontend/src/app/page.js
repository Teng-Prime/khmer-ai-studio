'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Spinner from '../components/ui/Spinner';

export default function HomePage() {
  const router = useRouter();

  useEffect(() => {
    router.replace('/studio');
  }, [router]);

  return (
    <div className="min-h-screen bg-[#0a0e1a] flex flex-col items-center justify-center gap-3">
      <Spinner size="lg" />
      <p className="text-sm text-[#94a3b8]">Loading studio...</p>
    </div>
  );
}
