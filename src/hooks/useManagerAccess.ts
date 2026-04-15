import { useMemo } from 'react';
import { useAuth } from '@/context/AuthContext';
import type { ManagerPermissionModule, ManagerPermissionRow } from '@/api/types';

function rowFor(
  rows: ManagerPermissionRow[] | null | undefined,
  module: ManagerPermissionModule,
): ManagerPermissionRow | undefined {
  return rows?.find((r) => r.module === module);
}

/**
 * ADMIN: full access. MANAGER without saved credentials: full access (legacy).
 * MANAGER with credentials: use flags; ADD/EDIT/DELETE require VIEW.
 */
export function useManagerAccess(module: ManagerPermissionModule) {
  const { user } = useAuth();

  return useMemo(() => {
    if (user?.role === 'ADMIN') {
      return {
        restricted: false,
        canView: true,
        canAdd: true,
        canEdit: true,
        canDelete: true,
      };
    }
    if (user?.role !== 'MANAGER') {
      return {
        restricted: false,
        canView: true,
        canAdd: true,
        canEdit: true,
        canDelete: true,
      };
    }
    const rows = user.managerPermissions;
    if (rows == null || rows.length === 0) {
      return {
        restricted: false,
        canView: true,
        canAdd: true,
        canEdit: true,
        canDelete: true,
      };
    }
    const r = rowFor(rows, module);
    const v = Boolean(r?.canView);
    return {
      restricted: true,
      canView: v,
      canAdd: v && Boolean(r?.canAdd),
      canEdit: v && Boolean(r?.canEdit),
      canDelete: v && Boolean(r?.canDelete),
    };
  }, [user, module]);
}

export function useCanViewModule(module: ManagerPermissionModule): boolean {
  return useManagerAccess(module).canView;
}
