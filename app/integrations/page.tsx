import { APP_URL } from '@/lib/config';
import { getCurrentUser } from '@/lib/auth';
import { ensureActiveWorkspace } from '@/lib/rbac/workspace';
import { IntegrationsDirectoryClient } from '@/components/integrations/IntegrationsDirectoryClient';

export const dynamic = 'force-dynamic';

export default async function IntegrationsPage() {
  const mcpUrl = `${APP_URL.replace(/\/$/, '')}/api/mcp`;
  let ownerTier: string = 'free';
  try {
    const user = await getCurrentUser();
    if (user) {
      const ws = await ensureActiveWorkspace(user.id);
      ownerTier = ws.ownerTier;
    }
  } catch {
    ownerTier = 'free';
  }
  return <IntegrationsDirectoryClient mcpUrl={mcpUrl} ownerTier={ownerTier} />;
}
