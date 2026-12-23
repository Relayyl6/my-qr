import { redirect } from 'next/navigation';
import { getCurrentUser, isPlatformAdminEmail } from '@/lib/auth';
import { WrappedStudioClient } from '@/components/admin/WrappedStudioClient';

export const dynamic = 'force-dynamic';

export default async function AdminWrappedStudioPage() {
  const user = await getCurrentUser();
  const fallbackAdmin = (process.env.ADMIN_EMAIL || 'oseghaleleonard39@gmail.com').trim().toLowerCase();
  const isAdmin = Boolean(user && (isPlatformAdminEmail(user.email) || user.email.trim().toLowerCase() === fallbackAdmin));
  if (!user || !isAdmin) {
    redirect('/#workspace');
  }

  return <WrappedStudioClient />;
}
