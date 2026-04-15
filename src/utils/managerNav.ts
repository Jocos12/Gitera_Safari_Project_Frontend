import type { ManagerPermissionModule, UserResponse } from '@/api/types';

export function managerNavCanViewModule(user: UserResponse | null | undefined, mod: ManagerPermissionModule): boolean {
  if (!user || user.role === 'ADMIN') return true;
  if (user.role !== 'MANAGER') return true;
  if (user.managerPermissions == null || user.managerPermissions.length === 0) return true;
  return user.managerPermissions.some((p) => p.module === mod && p.canView);
}

export function managerNavIsRestricted(user: UserResponse | null | undefined): boolean {
  return (
    user?.role === 'MANAGER' &&
    user.managerPermissions != null &&
    user.managerPermissions.length > 0
  );
}
