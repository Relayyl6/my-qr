import { APP_URL } from '@/lib/config';
import { IntegrationsDirectoryClient } from '@/components/integrations/IntegrationsDirectoryClient';

export const dynamic = 'force-dynamic';

export default function IntegrationsPage() {
  const mcpUrl = `${APP_URL.replace(/\/$/, '')}/api/mcp`;
  return <IntegrationsDirectoryClient mcpUrl={mcpUrl} />;
}
