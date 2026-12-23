import { redirect } from 'next/navigation';
import { getCurrentUser, isPlatformAdminEmail } from '@/lib/auth';
import { WrappedStudioClient } from '@/components/admin/WrappedStudioClient';

export const dynamic = 'force-dynamic';

export default async function AdminWrappedStudioPage() {
  const user = await getCurrentUser();
  if (!user || !isPlatformAdminEmail(user.email)) {
    redirect('/#workspace');
  }

  return <WrappedStudioClient />;
}
