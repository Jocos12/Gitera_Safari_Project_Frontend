import type { ReactNode } from 'react';
import type { ManagerPermissionModule } from '@/api/types';
import { useManagerAccess } from '@/hooks/useManagerAccess';

type Action = 'view' | 'add' | 'edit' | 'delete';

export function ManagerPerm({
  module,
  action,
  children,
}: {
  module: ManagerPermissionModule;
  action: Action;
  children: ReactNode;
}) {
  const a = useManagerAccess(module);
  const ok =
    action === 'view'
      ? a.canView
      : action === 'add'
        ? a.canAdd
        : action === 'edit'
          ? a.canEdit
          : a.canDelete;
  if (!ok) return null;
  return <>{children}</>;
}
