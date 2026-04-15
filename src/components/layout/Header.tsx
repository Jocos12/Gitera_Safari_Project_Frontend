import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '@/context/AuthContext';
import { filePublicUrl } from '@/api/api';
import { useI18n } from '@/i18n/I18nContext';
import { LanguageSwitcher } from '@/components/LanguageSwitcher';
import { NotificationBell } from '@/components/NotificationBell';

export function Header({ onMenu }: { onMenu: () => void }) {
  const { user, logout } = useAuth();
  const { t } = useI18n();
  const nav = useNavigate();
  const [theme, setTheme] = useState<'dark' | 'light'>(() => {
    try {
      const s = localStorage.getItem('timbertrace_theme');
      if (s === 'dark' || s === 'light') return s;
    } catch {
      /* ignore */
    }
    return 'light';
  });
  const [unread, setUnread] = useState(0);
  const [openProfile, setOpenProfile] = useState(false);
  const [openNotif, setOpenNotif] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem('timbertrace_theme', theme);
    } catch {
      /* ignore */
    }
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  const initials =
    user?.firstName && user?.lastName
      ? `${user.firstName[0] ?? ''}${user.lastName[0] ?? ''}`.toUpperCase()
      : 'TT';

  const photo = user?.profilePhotoUrl ? filePublicUrl(user.profilePhotoUrl) : null;

  return (
    <header>
      <button type="button" className="header-toggle" onClick={onMenu} aria-label={t('header.menu')}>
        <i className="fa-solid fa-bars" />
      </button>

      <div className="header-search">
        <i className="fa-solid fa-search" style={{ color: 'var(--text3)' }} />
        <input type="search" placeholder={t('header.searchPlaceholder')} readOnly />
      </div>

      <div className="header-actions">
        <LanguageSwitcher />
        <div className="theme-toggle">
          <button
            type="button"
            className={`theme-btn ${theme === 'dark' ? 'active' : ''}`}
            onClick={() => setTheme('dark')}
            aria-label={t('header.dark')}
          >
            <i className="fa-solid fa-moon" />
          </button>
          <button
            type="button"
            className={`theme-btn ${theme === 'light' ? 'active' : ''}`}
            onClick={() => setTheme('light')}
            aria-label={t('header.light')}
          >
            <i className="fa-solid fa-sun" />
          </button>
        </div>

        {user && <NotificationBell />}

        <div style={{ position: 'relative' }}>
          <button
            type="button"
            className="profile-btn"
            onClick={() => {
              setOpenProfile(!openProfile);
            }}
          >
            {photo ? (
              <img
                src={photo}
                alt=""
                style={{ width: 32, height: 32, borderRadius: '50%', objectFit: 'cover' }}
              />
            ) : (
              <div className="profile-avatar">{initials}</div>
            )}
            <div>
              <div className="profile-name">
                {user?.firstName} {user?.lastName}
              </div>
              <div className="profile-role">
                {user?.role === 'ADMIN'
                  ? t('header.roles.ADMIN')
                  : user?.role === 'MANAGER'
                    ? t('header.roles.MANAGER')
                    : user?.role === 'CUSTOMER'
                      ? t('header.roles.CUSTOMER')
                      : user?.role}
              </div>
            </div>
          </button>
          <div className={`dropdown ${openProfile ? 'open' : ''}`}>
            <button
              type="button"
              className="dropdown-item"
              onClick={() => {
                setOpenProfile(false);
                nav('/app/profile');
              }}
            >
              <i className="fa-solid fa-user" /> {t('header.myProfile')}
            </button>
            <button
              type="button"
              className="dropdown-item"
              onClick={() => {
                setOpenProfile(false);
                nav('/app/settings');
              }}
            >
              <i className="fa-solid fa-gear" /> {t('nav.settings')}
            </button>
            <div className="dropdown-divider" />
            <button
              type="button"
              className="dropdown-item"
              style={{ color: 'var(--danger)' }}
              onClick={async () => {
                setOpenProfile(false);
                await logout();
                nav('/login');
              }}
            >
              <i className="fa-solid fa-right-from-bracket" /> {t('header.signOut')}
            </button>
          </div>
        </div>
      </div>
    </header>
  );
}
