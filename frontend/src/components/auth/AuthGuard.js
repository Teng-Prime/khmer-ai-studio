'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '../../hooks/useAuth';
import Spinner from '../ui/Spinner';

export default function AuthGuard({ children }) {
  return children;
}
