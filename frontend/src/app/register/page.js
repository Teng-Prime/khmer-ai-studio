'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Film, User, Mail, Lock, ArrowRight } from 'lucide-react';
import toast from 'react-hot-toast';
import Button from '../../components/ui/Button';
import Input from '../../components/ui/Input';
import { useAuth } from '../../hooks/useAuth';

export default function RegisterPage() {
  const router = useRouter();
  const { register, isLoading } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (password.length < 6) {
      setError('ពាក្យសម្ងាត់ត្រូវមានយ៉ាងតិច 6 តួអក្សរ');
      return;
    }

    if (password !== confirmPassword) {
      setError('ពាក្យសម្ងាត់បញ្ជាក់មិនត្រូវគ្នាទេ');
      return;
    }

    try {
      await register(name, email, password);
      toast.success('ចុះឈ្មោះជោគជ័យ!');
      router.push('/studio');
    } catch (err) {
      const msg =
        err.response?.data?.message || 'ការចុះឈ្មោះបរាជ័យ សូមព្យាយាមម្តងទៀត';
      setError(msg);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-[#0a0e1a] via-[#0d1225] to-[#111827] flex items-center justify-center p-4 relative overflow-hidden">
      <div className="absolute -top-40 -left-40 w-96 h-96 rounded-full bg-[#3b82f6]/10 blur-3xl pointer-events-none" />
      <div className="absolute -bottom-40 -right-40 w-96 h-96 rounded-full bg-[#8b5cf6]/10 blur-3xl pointer-events-none" />

      <div className="w-full max-w-md glass-card rounded-3xl p-8 relative z-10 shadow-2xl">
        <div className="text-center mb-7">
          <div className="w-14 h-14 mx-auto mb-4 rounded-2xl bg-gradient-to-br from-[#3b82f6] to-[#8b5cf6] flex items-center justify-center shadow-glow">
            <Film className="w-7 h-7 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-[#f1f5f9]">
            បង្កើតគណនីថ្មី
          </h1>
          <p className="text-sm text-[#94a3b8] mt-1.5">
            ស្ទូឌីយោភាពយន្ត AI ខ្មែរ • បកប្រែ និងបញ្ចូលសំឡេងខ្មែរ
          </p>
        </div>

        {error && (
          <div className="mb-5 rounded-xl bg-red-500/10 border border-red-500/30 px-4 py-3 text-sm text-red-400">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <Input
            id="name"
            type="text"
            label="ឈ្មោះពេញ"
            placeholder="ឈ្មោះរបស់អ្នក"
            icon={User}
            value={name}
            onChange={(e) => setName(e.target.value)}
            required
          />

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
            placeholder="យ៉ាងតិច 6 តួអក្សរ"
            icon={Lock}
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
          />

          <Input
            id="confirmPassword"
            type="password"
            label="បញ្ជាក់ពាក្យសម្ងាត់"
            placeholder="វាយពាក្យសម្ងាត់ម្តងទៀត"
            icon={Lock}
            value={confirmPassword}
            onChange={(e) => setConfirmPassword(e.target.value)}
            required
          />

          <Button
            type="submit"
            loading={isLoading}
            className="w-full mt-2"
            size="lg"
          >
            <span>បង្កើតគណនី</span>
            <ArrowRight className="w-4 h-4" />
          </Button>
        </form>

        <p className="text-center text-sm text-[#94a3b8] mt-6">
          មានគណនីរួចហើយមែនទេ?{' '}
          <Link
            href="/login"
            className="text-[#3b82f6] hover:text-[#60a5fa] font-medium"
          >
            ចូលប្រើប្រាស់
          </Link>
        </p>
      </div>
    </div>
  );
}
