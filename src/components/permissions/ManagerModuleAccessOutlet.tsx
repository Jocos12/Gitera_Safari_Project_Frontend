import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { isExtraStaffPath, managerModuleForPath } from '@/constants/managerModules';
import type { ManagerPermissionModule } from '@/api/types';

function canView(permissions: { module: ManagerPermissionModule; canView: boolean }[], mod: ManagerPermissionModule) {
  return permissions.some((p) => p.module === mod && p.canView);
}

/**
 * Blocks direct URL access when a manager lacks VIEW or hits non-module staff pages.
 */
export function ManagerModuleAccessOutlet() {
  const { user } = useAuth();
  const { pathname } = useLocation();

  if (user?.role !== 'MANAGER') {
    return <Outlet />;
  }

  const rows = user.managerPermissions;
  if (rows == null || rows.length === 0) {
    return <Navigate to="/app/dashboard" replace />;
  }

  const mod = managerModuleForPath(pathname);
  if (mod != null) {
    if (!canView(rows, mod)) {
      return <Navigate to="/app/dashboard" replace />;
    }
    return <Outlet />;
  }

  if (isExtraStaffPath(pathname)) {
    return <Navigate to="/app/dashboard" replace />;
  }

  return <Outlet />;
}
