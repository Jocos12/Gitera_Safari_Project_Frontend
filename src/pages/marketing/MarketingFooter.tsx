import { Link } from 'react-router-dom';
import { LOGO_GITERA_URL } from '@/assets/logo';
import type { MarketingLang } from '@/pages/marketing/marketingI18n';
import { Mt } from '@/pages/marketing/marketingI18n';

type Page = 'home' | 'contact' | 'about';

type Props = {
  lang: MarketingLang;
  logoBroken: boolean;
  setLogoBroken: (v: boolean) => void;
  page: Page;
};

function h(page: Page, id: string) {
  return page === 'home' ? `#${id}` : `/#${id}`;
}

export function MarketingFooter({ lang, logoBroken, setLogoBroken, page }: Props) {
  return (
    <footer className="gs-footer">
      <div className="gs-footer-top">
        <div className="gs-footer-brand">
          {page === 'home' ? (
            <a href="#home" className="gs-logo">
              <FooterLogo logoBroken={logoBroken} setLogoBroken={setLogoBroken} />
              <LogoText />
            </a>
          ) : (
            <Link to="/" className="gs-logo">
              <FooterLogo logoBroken={logoBroken} setLogoBroken={setLogoBroken} />
              <LogoText />
            </Link>
          )}
          <p>
            <Mt
              lang={lang}
              en="Advanced wood construction management — born from field expertise, built for excellence."
              fr="La plateforme de gestion bois la plus aboutie. Née du terrain, conçue pour l'excellence."
            />
          </p>
        </div>
        <div className="gs-footer-col">
          <h4>
            <Mt lang={lang} en="Navigation" fr="Navigation" />
          </h4>
          <ul>
            <li>
              <a href={h(page, 'home')}>
                <Mt lang={lang} en="Home" fr="Accueil" />
              </a>
            </li>
            <li>
              <a href={h(page, 'features')}>
                <Mt lang={lang} en="Features" fr="Fonctionnalités" />
              </a>
            </li>
            <li>
              <a href={h(page, 'gallery')}>
                <Mt lang={lang} en="Gallery" fr="Galerie" />
              </a>
            </li>
            <li>
              <Link to="/about">
                <Mt lang={lang} en="About" fr="À propos" />
              </Link>
            </li>
            <li>
              <Link to="/contact">
                <Mt lang={lang} en="Contact" fr="Contact" />
              </Link>
            </li>
          </ul>
        </div>
        <div className="gs-footer-col">
          <h4>
            <Mt lang={lang} en="Product" fr="Produit" />
          </h4>
          <ul>
            <li>
              <Link to="/login">
                <Mt lang={lang} en="Dashboard" fr="Tableau de bord" />
              </Link>
            </li>
            <li>
              <a href={h(page, 'features')}>
                <Mt lang={lang} en="Analytics" fr="Analytiques" />
              </a>
            </li>
            <li>
              <a href={h(page, 'features')}>
                <Mt lang={lang} en="Reports" fr="Rapports" />
              </a>
            </li>
            <li>
              <a href={h(page, 'features')}>
                <Mt lang={lang} en="Inventory" fr="Inventaire" />
              </a>
            </li>
          </ul>
        </div>
        <div className="gs-footer-col">
          <h4>
            <Mt lang={lang} en="Legal" fr="Légal" />
          </h4>
          <ul>
            <li>
              <Link to="/contact">
                <Mt lang={lang} en="Privacy" fr="Confidentialité" />
              </Link>
            </li>
            <li>
              <Link to="/contact">
                <Mt lang={lang} en="Terms" fr="Conditions" />
              </Link>
            </li>
            <li>
              <a href="mailto:contact@giterasafari.com">
                <Mt lang={lang} en="Support" fr="Support" />
              </a>
            </li>
          </ul>
        </div>
      </div>
      <div className="gs-footer-bottom">
        <p>
          <Mt lang={lang} en="© 2026 Gitera Safari. All rights reserved." fr="© 2026 Gitera Safari. Tous droits réservés." />
        </p>
        <div className="gs-socials">
          <span className="gs-soc-link" aria-hidden>
            <svg viewBox="0 0 24 24">
              <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
              <rect x="2" y="9" width="4" height="12" />
              <circle cx="4" cy="4" r="2" />
            </svg>
          </span>
          <span className="gs-soc-link" aria-hidden>
            <svg viewBox="0 0 24 24">
              <path d="M23 3a10.9 10.9 0 0 1-3.14 1.53 4.48 4.48 0 0 0-7.86 3v1A10.66 10.66 0 0 1 3 4s-4 9 5 13a11.64 11.64 0 0 1-7 2c9 5 20 0 20-11.5a4.5 4.5 0 0 0-.08-.83A7.72 7.72 0 0 0 23 3z" />
            </svg>
          </span>
          <span className="gs-soc-link" aria-hidden>
            <svg viewBox="0 0 24 24">
              <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
            </svg>
          </span>
        </div>
      </div>
    </footer>
  );
}

function FooterLogo({
  logoBroken,
  setLogoBroken,
}: {
  logoBroken: boolean;
  setLogoBroken: (v: boolean) => void;
}) {
  if (!logoBroken) {
    return <img className="gs-logo-img" src={LOGO_GITERA_URL} alt="" onError={() => setLogoBroken(true)} />;
  }
  return <div className="gs-logo-fallback">GS</div>;
}

function LogoText() {
  return (
    <div className="gs-logo-text">
      <span className="gs-ln1">Gitera Safari</span>
      <span className="gs-ln2">Wood Construction</span>
    </div>
  );
}
