import { NotFoundMessage } from '@/components/not-found-message/not-found-message';

export function NotFoundPage() {
  return (
    <main className="mx-auto max-w-xl p-6 sm:p-10">
      <NotFoundMessage />
    </main>
  );
}
