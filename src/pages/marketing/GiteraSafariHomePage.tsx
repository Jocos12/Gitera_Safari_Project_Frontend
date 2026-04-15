import { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import '@/styles/giteraSafariHome.css';
import { MarketingFooter } from '@/pages/marketing/MarketingFooter';
import { MarketingNav } from '@/pages/marketing/MarketingNav';
import { Mt as T, type MarketingLang as Lang } from '@/pages/marketing/marketingI18n';

/** Served from `public/` (Vite root). */
const HERO_BG = '/HomeBackground.jpeg';
const ABOUT_MAIN = '/P1.jpeg';

/** Project photos: `public/G1.jpeg` … `public/G5.jpeg`. */
const GALLERY = [
  {
    src: '/G1.jpeg',
    alt: 'Gitera Safari project 1',
    title: { en: 'Architectural framework', fr: 'Charpente architecturale' },
    sub: { en: 'Custom wood structure', fr: 'Structure bois sur mesure' },
  },
  {
    src: '/G2.jpeg',
    alt: 'Gitera Safari project 2',
    title: { en: 'Deck & outdoor', fr: 'Terrasse & extérieur' },
    sub: { en: 'Premium timber', fr: 'Essences nobles' },
  },
  {
    src: '/G3.jpeg',
    alt: 'Gitera Safari project 3',
    title: { en: 'Workshop excellence', fr: "Atelier d'excellence" },
    sub: { en: 'Handcrafted finish', fr: 'Finition main' },
  },
  {
    src: '/G4.jpeg',
    alt: 'Gitera Safari project 4',
    title: { en: 'Timber framing', fr: 'Ossature bois' },
    sub: { en: 'Eco structure', fr: 'Structure écologique' },
  },
  {
    src: '/G5.jpeg',
    alt: 'Gitera Safari project 5',
    title: { en: 'Contemporary home', fr: 'Habitat contemporain' },
    sub: { en: 'Design & comfort', fr: 'Design & confort' },
  },
] as const;

export function GiteraSafariHomePage() {
  const [lang, setLang] = useState<Lang>('en');
  const [logoBroken, setLogoBroken] = useState(false);
  const [navScrolled, setNavScrolled] = useState(false);
  const [activeSection, setActiveSection] = useState('home');
  const [demoOpen, setDemoOpen] = useState(false);
  const statEls = useRef<(HTMLSpanElement | null)[]>([]);

  const txt = useCallback(
    (en: string, fr: string) => (lang === 'en' ? en : fr),
    [lang],
  );

  useEffect(() => {
    const prev = document.title;
    document.title =
      lang === 'en' ? 'Gitera Safari — Building with passion' : 'Gitera Safari — Construire avec passion';
    return () => {
      document.title = prev;
    };
  }, [lang]);

  useEffect(() => {
    const hash = window.location.hash.replace('#', '');
    if (hash) {
      const target = document.getElementById(hash);
      if (target) {
        setTimeout(() => target.scrollIntoView({ behavior: 'smooth', block: 'start' }), 200);
      }
    }
  }, []);

  useEffect(() => {
    const obs = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) e.target.classList.add('gs-visible');
        });
      },
      { threshold: 0.1, rootMargin: '0px 0px -36px 0px' },
    );
    document.querySelectorAll('.gs-landing .gs-reveal, .gs-landing .gs-feat-card, .gs-landing .gs-gallery-item').forEach((el) => {
      obs.observe(el);
    });
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    const onScroll = () => {
      setNavScrolled(window.scrollY > 60);
      const ids = ['home', 'features', 'gallery'];
      let cur = 'home';
      ids.forEach((id) => {
        const el = document.getElementById(id);
        if (el && window.scrollY >= el.offsetTop - 90) cur = id;
      });
      setActiveSection(cur);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const data = [
      { t: 500, s: '+' },
      { t: 35, s: '%' },
      { t: 12, s: 'K+' },
      { t: 98, s: '%' },
    ];
    const t0 = window.setTimeout(() => {
      statEls.current.forEach((el, i) => {
        const row = data[i];
        if (!el || !row) return;
        const dur = 1800;
        let start = 0;
        const step = (ts: number) => {
          if (!start) start = ts;
          const p = Math.min((ts - start) / dur, 1);
          const e = 1 - (1 - p) ** 3;
          el.textContent = `${Math.floor(e * row.t)}${row.s}`;
          if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });
    }, 1400);
    return () => window.clearTimeout(t0);
  }, []);

  return (
    <div className="gs-landing">
      <MarketingNav
        lang={lang}
        setLang={setLang}
        logoBroken={logoBroken}
        setLogoBroken={setLogoBroken}
        scrolled={navScrolled}
        page="home"
        activeSection={activeSection}
      />

      <section id="home" className="gs-home">
        <div
          className="gs-hero-bg"
          style={{ backgroundImage: `linear-gradient(135deg, rgba(13,59,46,.5) 0%, rgba(21,87,64,.35) 55%, rgba(13,59,46,.5) 100%), url(${HERO_BG})` }}
        />
        <div className="gs-hero-body">
          <div className="gs-hero-content">
            <div className="gs-hero-badge">
              <span className="gs-hero-badge-dot" />
              <T lang={lang} en="Building with passion" fr="Construire avec passion" />
            </div>
            <h1 className="gs-hero-title">
              <T lang={lang} en="The art of wood," fr="L'art du bois," />
              <em>
                <T lang={lang} en="elevated by Gitera Safari" fr="sublimé par Gitera Safari" />
              </em>
            </h1>
            <p className="gs-hero-sub">
              <T
                lang={lang}
                en="25 years of wood construction expertise. We turn field know-how into powerful software that streamlines operations and drives growth."
                fr="25 ans d'expertise en construction bois. Nous transformons notre savoir-faire en solutions logicielles puissantes qui rationalisent vos opérations et stimulent la croissance."
              />
            </p>
            <div className="gs-hero-ctas">
              <a href="#features" className="gs-btn-primary">
                <T lang={lang} en="Explore features" fr="Explorer les fonctionnalités" />
              </a>
              <a href="#about" className="gs-btn-ghost">
                <T lang={lang} en="Our story" fr="Notre histoire" />
              </a>
            </div>
          </div>
        </div>
        <div className="gs-hero-stats">
          <div className="gs-stat-item">
            <span className="gs-stat-num" ref={(el) => (statEls.current[0] = el)}>
              0+
            </span>
            <span className="gs-stat-lbl">
              <T lang={lang} en="Projects managed" fr="Projets gérés" />
            </span>
          </div>
          <div className="gs-stat-item">
            <span className="gs-stat-num" ref={(el) => (statEls.current[1] = el)}>
              0%
            </span>
            <span className="gs-stat-lbl">
              <T lang={lang} en="Optimization" fr="Optimisation" />
            </span>
          </div>
          <div className="gs-stat-item">
            <span className="gs-stat-num" ref={(el) => (statEls.current[2] = el)}>
              0K+
            </span>
            <span className="gs-stat-lbl">
              <T lang={lang} en="Hours saved" fr="Heures économisées" />
            </span>
          </div>
          <div className="gs-stat-item">
            <span className="gs-stat-num" ref={(el) => (statEls.current[3] = el)}>
              0%
            </span>
            <span className="gs-stat-lbl">
              <T lang={lang} en="Client satisfaction" fr="Satisfaction client" />
            </span>
          </div>
        </div>
      </section>

      <section id="features" className="gs-features">
        <div className="gs-section-header gs-reveal">
          <div className="gs-section-tag">
            <T lang={lang} en="Our solutions" fr="Nos solutions" />
          </div>
          <h2 className="gs-section-title">
            <T lang={lang} en="Key features" fr="Fonctionnalités clés" />
          </h2>
        </div>
        <div className="gs-features-grid">
          {[
            {
              title: { en: 'Project dashboard', fr: 'Tableau de bord projets' },
              desc: {
                en: 'Real-time insights and full tracking for wood construction projects.',
                fr: 'Insights en temps réel et suivi complet de tous vos projets de construction bois.',
              },
              svg: (
                <svg viewBox="0 0 24 24">
                  <rect x="3" y="3" width="7" height="7" />
                  <rect x="14" y="3" width="7" height="7" />
                  <rect x="3" y="14" width="7" height="7" />
                  <path d="M14 17.5h7M17.5 14v7" />
                </svg>
              ),
            },
            {
              title: { en: 'Resource allocation', fr: 'Allocation des ressources' },
              desc: {
                en: 'Smart distribution of machinery and workforce across your sites.',
                fr: 'Distribution intelligente des machines et de la main-d’œuvre sur vos chantiers.',
              },
              svg: (
                <svg viewBox="0 0 24 24">
                  <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                  <circle cx="9" cy="7" r="4" />
                  <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
                  <path d="M16 3.13a4 4 0 0 1 0 7.75" />
                </svg>
              ),
            },
            {
              title: { en: 'Performance analytics', fr: 'Analyses de performance' },
              desc: {
                en: 'Data-driven decisions with clear reports and trends.',
                fr: 'Décisions basées sur les données avec des rapports exhaustifs.',
              },
              svg: (
                <svg viewBox="0 0 24 24">
                  <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
                </svg>
              ),
            },
            {
              title: { en: 'Quality control', fr: 'Contrôle qualité' },
              desc: {
                en: 'Track wood standards and certifications with automated checklists.',
                fr: 'Suivi rigoureux des normes et certifications bois.',
              },
              svg: (
                <svg viewBox="0 0 24 24">
                  <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                </svg>
              ),
            },
            {
              title: { en: 'Automated invoicing', fr: 'Facturation automatique' },
              desc: {
                en: 'Invoice generation and payment tracking to improve cash flow.',
                fr: 'Génération automatique des factures et suivi des paiements.',
              },
              svg: (
                <svg viewBox="0 0 24 24">
                  <rect x="1" y="4" width="22" height="16" rx="2" ry="2" />
                  <line x1="1" y1="10" x2="23" y2="10" />
                </svg>
              ),
            },
            {
              title: { en: 'Alerts & notifications', fr: 'Alertes & notifications' },
              desc: {
                en: 'Stay informed of critical events with smart notifications.',
                fr: 'Restez informé en temps réel des événements critiques sur vos chantiers.',
              },
              svg: (
                <svg viewBox="0 0 24 24">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="8" x2="12" y2="12" />
                  <line x1="12" y1="16" x2="12.01" y2="16" />
                </svg>
              ),
            },
          ].map((f, i) => (
            <div key={f.title.en} className="gs-feat-card" style={{ transitionDelay: `${0.08 * (i + 1)}s` }}>
              <div className="gs-feat-icon">{f.svg}</div>
              <h3 className="gs-feat-title">{txt(f.title.en, f.title.fr)}</h3>
              <p className="gs-feat-desc">{txt(f.desc.en, f.desc.fr)}</p>
            </div>
          ))}
        </div>
      </section>

      <section id="gallery" className="gs-gallery">
        <div className="gs-section-header gs-reveal">
          <div className="gs-section-tag">
            <T lang={lang} en="Our craftsmanship" fr="Notre savoir-faire" />
          </div>
          <h2 className="gs-section-title">
            <T lang={lang} en="Project gallery" fr="Galerie de réalisations" />
          </h2>
        </div>
        <div className="gs-gallery-grid">
          {GALLERY.map((g) => (
            <div key={g.src} className="gs-gallery-item gs-reveal">
              <img className="gs-gallery-img" src={g.src} alt={g.alt} loading="lazy" />
              <div className="gs-gallery-overlay">
                <h4>{txt(g.title.en, g.title.fr)}</h4>
                <p>{txt(g.sub.en, g.sub.fr)}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section id="about" className="gs-about">
        <div className="gs-about-grid-bg" />
        <div className="gs-about-glow" />
        <div className="gs-about-inner">
          <div className="gs-about-img-wrap gs-reveal">
            <img className="gs-about-img-main" src={ABOUT_MAIN} alt="Gitera Safari — mission" loading="lazy" />
            <div className="gs-about-badge">
              <span className="gs-bn">25</span>
              <span className="gs-bl">
                <T lang={lang} en="years expertise" fr="ans d'expertise" />
              </span>
            </div>
          </div>
          <div className="gs-about-content">
            <div className="gs-section-tag gs-reveal">
              <T lang={lang} en="Our mission" fr="Notre mission" />
            </div>
            <h2 className="gs-section-title gs-reveal">
              {lang === 'en' ? (
                'Why we built GITERA SAFARI'
              ) : (
                <>
                  Pourquoi nous avons créé
                  <br />
                  GITERA SAFARI
                </>
              )}
            </h2>
            <p className="gs-about-text gs-reveal">
              <T
                lang={lang}
                en="Born from GITERA Sarl — 25 years of wood construction expertise. Gitera Safari meets the challenges of modern builders by turning field knowledge into software that streamlines operations and drives growth."
                fr="Né de GITERA Sarl, 25 ans d'expertise en construction bois. Gitera Safari répond aux défis des entreprises modernes en transformant notre savoir-faire en logiciels puissants."
              />
            </p>
            <ul className="gs-about-list gs-reveal">
              {[
                {
                  en: 'Industry-specific solutions for wood sector challenges',
                  fr: "Solutions spécifiques aux défis de l'industrie du bois",
                },
                {
                  en: 'Real-time visibility across all project phases',
                  fr: 'Visibilité en temps réel sur toutes les phases du projet',
                },
                {
                  en: 'Automated resource optimization',
                  fr: "Algorithmes d'optimisation automatique des ressources",
                },
                {
                  en: 'Comprehensive reporting and analytics',
                  fr: 'Rapports et analyses complets',
                },
              ].map((line) => (
                <li key={line.en}>
                  <span className="gs-check-icon">
                    <svg viewBox="0 0 10 10">
                      <polyline points="1.5,5 4,7.5 8.5,2.5" />
                    </svg>
                  </span>
                  <span>{txt(line.en, line.fr)}</span>
                </li>
              ))}
            </ul>
            <div className="gs-reveal gs-about-ctas">
              <a href="#features" className="gs-btn-primary">
                <T lang={lang} en="View features" fr="Voir les fonctionnalités" />
              </a>
              <Link to="/about" className="gs-btn-ghost">
                <T lang={lang} en="About Gitera Safari" fr="À propos de Gitera Safari" />
              </Link>
            </div>
          </div>
        </div>
      </section>

      <section id="contact" className="gs-contact">
        <div className="gs-contact-inner">
          <div className="gs-section-tag gs-reveal">
            <T lang={lang} en="Ready to start?" fr="Prêt à démarrer ?" />
          </div>
          <h2 className="gs-section-title gs-reveal" style={{ marginBottom: 12 }}>
            <T lang={lang} en="Schedule a demo" fr="Planifiez une démonstration" />
          </h2>
          <p className="gs-reveal" style={{ marginBottom: 20 }}>
            <Link
              to="/contact"
              style={{
                fontSize: 15,
                fontWeight: 600,
                color: 'var(--gs-green-mid, #1e7a52)',
                textDecoration: 'none',
              }}
            >
              <T lang={lang} en="Open the full contact page →" fr="Ouvrir la page contact complète →" />
            </Link>
          </p>
          <p
            style={{ fontSize: 16, fontWeight: 300, color: 'var(--gs-text-mid)', marginBottom: 44 }}
            className="gs-reveal"
          >
            <T
              lang={lang}
              en="Discover how Gitera Safari can transform your wood construction operations. Our team is ready to guide you."
              fr="Découvrez comment Gitera Safari peut transformer vos opérations de construction bois."
            />
          </p>
          <div style={{ display: 'flex', gap: 14, justifyContent: 'center', flexWrap: 'wrap' }} className="gs-reveal">
            <button type="button" className="gs-btn-primary" onClick={() => setDemoOpen(true)}>
              <T lang={lang} en="Schedule a demo" fr="Planifier une démo" />
            </button>
            <a href="mailto:contact@giterasafari.com" className="gs-btn-ghost gs-btn-ghost--dark">
              <T lang={lang} en="Email us" fr="Nous écrire" />
            </a>
            <Link to="/login" className="gs-btn-ghost gs-btn-ghost--dark" style={{ textAlign: 'center' }}>
              <T lang={lang} en="Sign in to app" fr="Accéder à l'application" />
            </Link>
          </div>
          <div className="gs-info-cards gs-reveal">
            <div className="gs-info-card">
              <div className="gs-info-card-label">
                <T lang={lang} en="Address" fr="Adresse" />
              </div>
              <div className="gs-info-card-val">
                Kigali, Rwanda
                <br />
                Gitera Safari Ltd
              </div>
            </div>
            <div className="gs-info-card">
              <div className="gs-info-card-label">Email</div>
              <div className="gs-info-card-val">contact@giterasafari.com</div>
            </div>
            <div className="gs-info-card">
              <div className="gs-info-card-label">
                <T lang={lang} en="Hours" fr="Horaires" />
              </div>
              <div className="gs-info-card-val">
                <T lang={lang} en="Mon–Fri: 8am–6pm" fr="Lun–Ven : 8h–18h" />
              </div>
              <div className="gs-info-card-sub">
                <T lang={lang} en="Sat: 9am–1pm" fr="Sam : 9h–13h" />
              </div>
            </div>
          </div>
        </div>
      </section>

      <MarketingFooter lang={lang} logoBroken={logoBroken} setLogoBroken={setLogoBroken} page="home" />

      <div
        className={`gs-modal-overlay ${demoOpen ? 'gs-open' : ''}`}
        role="presentation"
        onClick={(e) => e.target === e.currentTarget && setDemoOpen(false)}
      >
        <div className="gs-modal" role="dialog" aria-modal="true" aria-labelledby="gs-demo-title">
          <button type="button" className="gs-modal-close" onClick={() => setDemoOpen(false)} aria-label="Close">
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M1 1l10 10M11 1L1 11" />
            </svg>
          </button>
          <h2 className="gs-modal-title" id="gs-demo-title">
            <T lang={lang} en="Schedule a demo" fr="Planifier une démo" />
          </h2>
          <p className="gs-modal-sub">
            <T lang={lang} en="Our team will get back to you within 24 hours." fr="Notre équipe vous contactera sous 24h." />
          </p>
          <div className="gs-fgrp">
            <label className="gs-flbl">
              <T lang={lang} en="Full name" fr="Nom complet" />
            </label>
            <input type="text" className="gs-finp" name="name" autoComplete="name" />
          </div>
          <div className="gs-fgrp">
            <label className="gs-flbl">
              <T lang={lang} en="Work email" fr="Email professionnel" />
            </label>
            <input type="email" className="gs-finp" name="email" autoComplete="email" />
          </div>
          <div className="gs-fgrp">
            <label className="gs-flbl">
              <T lang={lang} en="Company" fr="Entreprise" />
            </label>
            <input type="text" className="gs-finp" name="company" />
          </div>
          <button type="button" className="gs-fbtn" onClick={() => setDemoOpen(false)}>
            <T lang={lang} en="Request demo" fr="Demander une démo" />
          </button>
          <p style={{ textAlign: 'center', marginTop: 14, fontSize: 13 }}>
            <Link to="/register" onClick={() => setDemoOpen(false)} style={{ color: 'var(--gs-green-mid)', fontWeight: 600 }}>
              <T lang={lang} en="Create an account" fr="Créer un compte" />
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
