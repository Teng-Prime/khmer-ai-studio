'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Film, Mail, Lock, ArrowRight } from 'lucide-react';
import toast from 'react-hot-toast';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { useAuth } from '../../hooks/useAuth';

export default function LoginPage() {
  const router = useRouter();
  const { login, isLoading } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await login(email, password);
      toast.success('ចូលប្រើប្រាស់ជោគជ័យ!');
      router.push('/studio');
    } catch (err) {
      const msg =
        err.response?.data?.message || 'អ៊ីមែល ឬពាក្យសម្ងាត់មិនត្រឹមត្រូវ';
      setError(msg);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0a0e1a] via-[#0d1225] to-[#111827] flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute -top-40 -left-40 w-96 h-96 rounded-full bg-[#3b82f6]/10 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-40 -right-40 w-96 h-96 rounded-full bg-[#8b5cf6]/10 blur-3xl pointer-events-none" />

      <div className="w-full max-w-md glass-card rounded-3xl p-8 relative z-10 shadow-2xl">
        <div className="text-center mb-8">
          <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-[#3b82f6] to-[#8b5cf6] flex items-center justify-center shadow-glow">
            <Film className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-[#f1f5f9]">
            ស្ទូឌីយោភាពយន្ត AI ខ្មែរ
          </h1>
          <p className="text-sm text-[#94a3b8] mt-1.5">
            ចូលគណនីរបស់អ្នកដើម្បីចាប់ផ្តើមបញ្ចូលសំឡេងភាពយន្ត
          </p>
        </div>

        {error && (
          <div className="mb-5 rounded-xl bg-red-500/10 border border-red-500/30 px-4 py-3 text-sm text-red-400">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            id="email"
            type="email"
            label="អ៊ីមែល"
            placeholder="name@example.com"
            icon={Mail}
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
          />

          <Input
            id="password"
            type="password"
            label="ពាក្យសម្ងាត់"
            placeholder="••••••••"
            icon={Lock}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          <Button
            type="submit"
            loading={isLoading}
            className="w-full mt-2"
            size="lg"
          >
            <span>ចូលប្រើប្រាស់</span>
            <ArrowRight className="w-4 h-4" />
          </Button>
        </form>

        <p className="text-center text-sm text-[#94a3b8] mt-6">
          មិនទាន់មានគណនីមែនទេ?{' '}
          <Link
            href="/register"
            className="text-[#3b82f6] hover:text-[#60a5fa] font-medium"
          >
            ចុះឈ្មោះនៅទីនេះ
          </Link>
        </p>
      </div>
    </div>
  );
}
