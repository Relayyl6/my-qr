import React from 'react';
import { WorkspaceSubpageServerShell } from '@/components/WorkspaceSubpageServerShell';

export default function IntegrationsLayout({ children }: { children: React.ReactNode }) {
  return <WorkspaceSubpageServerShell>{children}</WorkspaceSubpageServerShell>;
}
