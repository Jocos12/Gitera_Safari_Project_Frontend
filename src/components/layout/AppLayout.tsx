import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Header } from './Header';
import { Sidebar } from './Sidebar';

export function AppLayout() {
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="app-shell">
      <Sidebar collapsed={collapsed} mobileOpen={mobileOpen} />
      <div id="main" className={collapsed ? 'expanded' : ''}>
        <Header
          onMenu={() => {
            if (window.innerWidth <= 768) setMobileOpen((m) => !m);
            else setCollapsed((c) => !c);
          }}
        />
        <div className="content">
          <Outlet />
        </div>
      </div>
    </div>
  );
}
