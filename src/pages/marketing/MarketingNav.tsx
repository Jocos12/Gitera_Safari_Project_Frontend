import { Link, NavLink, useNavigate } from 'react-router-dom';
import { LOGO_GITERA_URL } from '@/assets/logo';
import type { MarketingLang } from '@/pages/marketing/marketingI18n';
import { Mt } from '@/pages/marketing/marketingI18n';

type Page = 'home' | 'contact' | 'about';

type Props = {
  lang: MarketingLang;
  setLang: (l: MarketingLang) => void;
  logoBroken: boolean;
  setLogoBroken: (v: boolean) => void;
  scrolled: boolean;
  page: Page;
  /** Scroll-spy section ids when `page` is `home`. */
  activeSection?: string;
};

export function MarketingNav({
  lang,
  setLang,
  logoBroken,
  setLogoBroken,
  scrolled,
  page,
  activeSection = 'home',
}: Props) {
  const navigate = useNavigate();
  const navClass = (id: string) => (page === 'home' && activeSection === id ? 'gs-active' : undefined);
  const contactClass = page === 'contact' ? 'gs-active' : undefined;

  function handleHashNav(e: React.MouseEvent, id: string) {
    if (page === 'home') {
      e.preventDefault();
      document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    } else {
      e.preventDefault();
      navigate(`/#${id}`);
      setTimeout(() => {
        document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 300);
    }
  }

  return (
    <nav className={`gs-nav ${scrolled ? 'gs-nav--scrolled' : ''}`} id="gs-navbar">
      {page === 'home' ? (
        <a href="#home" className="gs-logo">
          <LogoImg logoBroken={logoBroken} setLogoBroken={setLogoBroken} />
          <LogoText />
        </a>
      ) : (
        <Link to="/" className="gs-logo">
          <LogoImg logoBroken={logoBroken} setLogoBroken={setLogoBroken} />
          <LogoText />
        </Link>
      )}

      <ul className="gs-nav-links">
        <li>
          {page === 'home' ? (
            <a href="#home" className={navClass('home')}>
              <Mt lang={lang} en="Home" fr="Accueil" />
            </a>
          ) : (
            <Link to="/">
              <Mt lang={lang} en="Home" fr="Accueil" />
            </Link>
          )}
        </li>
        <li>
          <NavLink
            to="/about"
            className={({ isActive }) => (isActive && page !== 'home' ? 'gs-active' : undefined)}
          >
            <Mt lang={lang} en="About" fr="À propos" />
          </NavLink>
        </li>
        <li>
          <a href="#features" className={navClass('features')} onClick={(e) => handleHashNav(e, 'features')}>
            <Mt lang={lang} en="Features" fr="Fonctionnalités" />
          </a>
        </li>
        <li>
          <a href="#gallery" className={navClass('gallery')} onClick={(e) => handleHashNav(e, 'gallery')}>
            <Mt lang={lang} en="Gallery" fr="Galerie" />
          </a>
        </li>
        <li>
          <Link to="/contact" className={contactClass}>
            <Mt lang={lang} en="Contact" fr="Contact" />
          </Link>
        </li>
      </ul>

      <div className="gs-nav-right">
        <div className="gs-lang-toggle">
          <button
            type="button"
            className={`gs-lang-btn ${lang === 'en' ? 'gs-lang-btn--active' : ''}`}
            onClick={() => setLang('en')}
          >
            EN
          </button>
          <button
            type="button"
            className={`gs-lang-btn ${lang === 'fr' ? 'gs-lang-btn--active' : ''}`}
            onClick={() => setLang('fr')}
          >
            FR
          </button>
        </div>
        <Link to="/login" className="gs-btn-login">
          <Mt lang={lang} en="Login" fr="Connexion" />
        </Link>
      </div>
    </nav>
  );
}

function LogoImg({
  logoBroken,
  setLogoBroken,
}: {
  logoBroken: boolean;
  setLogoBroken: (v: boolean) => void;
}) {
  if (!logoBroken) {
    return (
      <img
        className="gs-logo-img"
        src={LOGO_GITERA_URL}
        alt="Gitera Safari"
        onError={() => setLogoBroken(true)}
      />
    );
  }
  return (
    <div className="gs-logo-fallback" aria-hidden>
      GS
    </div>
  );
}

function LogoText() {
  return (
    <div className="gs-logo-text">
      <span className="gs-ln1">Gitera Safari</span>
      <span className="gs-ln2">Wood Construction</span>
    </div>
  );
}
