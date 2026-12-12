import { useEffect, useState } from 'react';
import { showLoadingPage } from '@/lib/api-status/api-status';

const SLOW_AFTER_MS = 5_000;

export function useSlowLoadingPage() {
  const [slow, setSlow] = useState(false);

  useEffect(() => showLoadingPage(), []);

  useEffect(() => {
    const timer = setTimeout(() => setSlow(true), SLOW_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);

  return slow;
}
