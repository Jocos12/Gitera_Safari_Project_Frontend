import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { MarketingFooter } from '@/pages/marketing/MarketingFooter';
import { MarketingNav } from '@/pages/marketing/MarketingNav';
import type { MarketingLang } from '@/pages/marketing/marketingI18n';
import { Mt } from '@/pages/marketing/marketingI18n';
import '@/styles/giteraSafariHome.css';
import '@/styles/giteraAboutPage.css';

const HERO_BG   = '/HomeBackground.jpeg';
const STORY_IMG = '/P1.jpeg';

const VALUES = [
  {
    enTitle: 'Quality & safety',
    frTitle: 'Qualité & sécurité',
    enBody:  'Rigorous processes for materials, workmanship, and compliance — on site and in software.',
    frBody:  'Des processus exigeants sur les matériaux, la finition et la conformité — sur le chantier comme dans le logiciel.',
    icon: (
      <svg viewBox="0 0 24 24">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
      </svg>
    ),
  },
  {
    enTitle: 'Transparency',
    frTitle: 'Transparence',
    enBody:  'Clear stock movements, documented deliveries, and traceability customers and partners can rely on.',
    frBody:  "Des mouvements de stock clairs, des livraisons documentées, une traçabilité sur laquelle clients et partenaires s'appuient.",
    icon: (
      <svg viewBox="0 0 24 24">
        <circle cx="11" cy="11" r="8" />
        <line x1="21" y1="21" x2="16.65" y2="16.65" />
      </svg>
    ),
  },
  {
    enTitle: 'Partnership',
    frTitle: 'Partenariat',
    enBody:  'We listen to operators and evolve TimberTrace with feedback from real Rwandan and regional wood businesses.',
    frBody:  "Nous écoutons les équipes terrain et faisons évoluer TimberTrace avec les retours d'entreprises bois réelles au Rwanda et dans la région.",
    icon: (
      <svg viewBox="0 0 24 24">
        <path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M23 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    ),
  },
] as const;

export function GiteraSafariAboutPage() {
  const [lang, setLang]           = useState<MarketingLang>('en');
  const [logoBroken, setLogoBroken] = useState(false);
  const [navScrolled, setNavScrolled] = useState(false);
  const statEls = useRef<(HTMLSpanElement | null)[]>([]);

  useEffect(() => {
    const prev = document.title;
    document.title = lang === 'en' ? 'Gitera Safari — About' : 'Gitera Safari — À propos';
    return () => { document.title = prev; };
  }, [lang]);

  useEffect(() => {
    const onScroll = () => setNavScrolled(window.scrollY > 60);
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    const obs = new IntersectionObserver(
      (entries) => entries.forEach((e) => { if (e.isIntersecting) e.target.classList.add('gs-visible'); }),
      { threshold: 0.1, rootMargin: '0px 0px -20px 0px' },
    );
    document.querySelectorAll(
      '.gs-about-page .gs-about-intro-text, '
      + '.gs-about-page .gs-about-split-img, '
      + '.gs-about-page .gs-about-split-text, '
      + '.gs-about-page .gs-about-values-head, '
      + '.gs-about-page .gs-about-value-card, '
      + '.gs-about-page .gs-about-cta-inner',
    ).forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    const data = [
      { t: 500, s: '+' },
      { t: 25,  s: ' yrs' },
      { t: 98,  s: '%' },
    ];
    const timeout = window.setTimeout(() => {
      statEls.current.forEach((el, i) => {
        const row = data[i];
        if (!el || !row) return;
        const dur = 1600;
        let start = 0;
        const step = (ts: number) => {
          if (!start) start = ts;
          const p = Math.min((ts - start) / dur, 1);
          const ease = 1 - (1 - p) ** 3;
          el.textContent = `${Math.floor(ease * row.t)}${row.s}`;
          if (p < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      });
    }, 900);
    return () => window.clearTimeout(timeout);
  }, []);

  return (
    <div className="gs-landing gs-about-page">
      <MarketingNav
        lang={lang}
        setLang={setLang}
        logoBroken={logoBroken}
        setLogoBroken={setLogoBroken}
        scrolled={navScrolled}
        page="about"
      />

      {/* ══ HERO ════════════════════════════════════════════════════════ */}
      <header className="gs-about-hero">
        <div className="gs-about-hero-bg" style={{ backgroundImage: `url(${HERO_BG})` }} />
        <div className="gs-about-hero-overlay" aria-hidden />
        <div className="gs-about-hero-glow gs-about-hero-glow--a" aria-hidden />
        <div className="gs-about-hero-glow gs-about-hero-glow--b" aria-hidden />

        <div className="gs-about-hero-inner">
          <div className="gs-about-hero-badge">
            <span className="gs-about-hero-dot" aria-hidden />
            <Mt lang={lang} en="Our story" fr="Notre histoire" />
          </div>
          <h1 className="gs-about-hero-title">
            <Mt lang={lang} en="The art of wood," fr="L'art du bois," />
            <em>
              <Mt lang={lang} en="built by Gitera Safari" fr="bâti par Gitera Safari" />
            </em>
          </h1>
          <p className="gs-about-hero-sub">
            <Mt
              lang={lang}
              en="25 years of wood construction expertise in Rwanda, now powering TimberTrace IT — the e-Wood Management platform built for modern timber businesses."
              fr="25 ans d'expertise en construction bois au Rwanda, aujourd'hui au coeur de TimberTrace IT — la plateforme e-Wood Management pour les entreprises bois modernes."
            />
          </p>
        </div>

        <div className="gs-about-hero-wave" aria-hidden>
          <svg viewBox="0 0 1440 56" fill="none" preserveAspectRatio="none">
            <path d="M0 56 L0 28 Q360 0 720 28 Q1080 56 1440 28 L1440 56 Z" fill="#f7f9f9" />
          </svg>
        </div>
      </header>

      {/* ══ STATS BAND ════════════════════════════════════════════════ */}
      <div style={{ background: 'var(--gs-off-white,#f7f9f9)', padding: '0 80px' }}>
        <div style={{ maxWidth: 1160, margin: '0 auto', display: 'flex', borderBottom: '1px solid rgba(21,87,64,.1)' }}>
          {([
            { label: lang === 'en' ? 'Projects managed'  : 'Projets gérés',      idx: 0 },
            { label: lang === 'en' ? 'Years of expertise' : "Ans d'expertise",    idx: 1 },
            { label: lang === 'en' ? 'Client satisfaction': 'Satisfaction client', idx: 2 },
          ] as const).map((s) => (
            <div key={s.label} style={{ flex: 1, padding: '28px 0', textAlign: 'center', borderRight: '1px solid rgba(21,87,64,.08)' }}>
              <span
                ref={(el) => (statEls.current[s.idx] = el)}
                style={{
                  display: 'block',
                  fontFamily: "'Playfair Display', serif",
                  fontSize: 'clamp(28px,4vw,42px)',
                  fontWeight: 900,
                  color: 'var(--gs-green-mid,#1e7a52)',
                  lineHeight: 1,
                }}
              >
                0+
              </span>
              <span style={{ display: 'block', fontSize: 12, fontWeight: 500, color: 'var(--gs-text-mid,#3d6654)', letterSpacing: '1.5px', textTransform: 'uppercase', marginTop: 6 }}>
                {s.label}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* ══ INTRO ════════════════════════════════════════════════════ */}
      <div className="gs-about-intro-band">
        <div className="gs-about-intro-inner">
          <div className="gs-about-intro-text">
            <p>
              {lang === 'en' ? (
                <>
                  <strong>Gitera Safari Ltd</strong> is a Rwandan company rooted in wood construction and industrial
                  know-how. We combine 25 years of field expertise with a clear digital vision: help builders,
                  workshops, and distributors work faster, with fewer errors, and with full traceability from stock to site.
                </>
              ) : (
                <>
                  <strong>Gitera Safari Ltd</strong> est une entreprise rwandaise ancrée dans la construction bois et le
                  savoir-faire industriel. Nous conjuguons 25 ans d'expertise terrain avec une vision numérique
                  claire : aider ateliers, chantiers et distributeurs à gagner en vitesse, en fiabilité et en traçabilité
                  du stock au chantier.
                </>
              )}
            </p>
            <p>
              {lang === 'en'
                ? 'Our flagship product, TimberTrace IT (e-Wood Management), translates real operational workflows into a single, secure platform — inventory, orders, deliveries, invoicing, and analytics tailored to the timber sector.'
                : 'Notre produit phare, TimberTrace IT (e-Wood Management), transpose vos processus réels dans une plateforme unique et sécurisée — stocks, commandes, livraisons, facturation et analyses adaptées au secteur du bois.'}
            </p>
          </div>
        </div>
      </div>

      {/* ══ SPLIT: photo | story ════════════════════════════════════ */}
      <div className="gs-about-split-section">
        <div className="gs-about-split-inner">
          <div className="gs-about-split-img">
            <img
              src={STORY_IMG}
              alt={lang === 'en' ? 'Gitera Safari — wood construction' : 'Gitera Safari — construction bois'}
              loading="lazy"
            />
          </div>
          <div className="gs-about-split-text">
            <div className="gs-section-tag">
              {lang === 'en' ? 'Heritage & mission' : 'Héritage & mission'}
            </div>
            <h2>
              <Mt lang={lang} en="Born from the field, built for the future" fr="Né du terrain, bâti pour l'avenir" />
            </h2>
            <p>
              {lang === 'en'
                ? "Gitera Safari grows out of GITERA Sarl's long track record in wood construction — structural work, finishing, and project delivery shaped by Rwandan standards and regional demand."
                : 'Gitera Safari s\'appuie sur le parcours de GITERA Sarl en construction bois — charpente, finitions et livraison de projets, au plus près des normes et des besoins de la région.'}
            </p>
            <p>
              {lang === 'en'
                ? 'We believe technology should respect how teams actually work: simple screens for the yard, powerful reporting for management, and data you can trust when decisions matter.'
                : "Nous pensons que la technologie doit respecter le terrain : des écrans simples pour l'atelier, des reportings puissants pour la direction, et des données fiables quand il faut décider."}
            </p>
            <p>
              {lang === 'en'
                ? 'Today, TimberTrace IT is used by wood professionals across Rwanda to track stock, manage orders, issue invoices and keep every project on schedule.'
                : "Aujourd'hui, TimberTrace IT est utilisé par des professionnels du bois à travers le Rwanda pour suivre leurs stocks, gérer les commandes, émettre des factures et garder chaque projet dans les délais."}
            </p>
          </div>
        </div>
      </div>

      {/* ══ VALUES ══════════════════════════════════════════════════ */}
      <div className="gs-about-values-section">
        <div className="gs-about-values-head">
          <div className="gs-section-tag">
            <Mt lang={lang} en="What drives us" fr="Ce qui nous guide" />
          </div>
          <h2>
            <Mt lang={lang} en="Values we build on" fr="Les valeurs sur lesquelles nous bâtissons" />
          </h2>
        </div>

        <div className="gs-about-values-grid">
          {VALUES.map((v, i) => (
            <div
              key={v.enTitle}
              className="gs-about-value-card"
              style={{ transitionDelay: `${0.08 * i}s` }}
            >
              <div className="gs-about-value-icon">{v.icon}</div>
              <h3>{lang === 'en' ? v.enTitle : v.frTitle}</h3>
              <p>{lang  === 'en' ? v.enBody  : v.frBody}</p>
            </div>
          ))}
        </div>
      </div>

      {/* ══ CTA ═════════════════════════════════════════════════════ */}
      <div className="gs-about-cta-section">
        <div className="gs-about-cta-inner">
          <h2>
            <Mt lang={lang} en="Ready to work with us?" fr="Prêts à travailler ensemble ?" />
          </h2>
          <p>
            {lang === 'en'
              ? 'Whether you want a demo of TimberTrace, a partnership discussion, or just to learn more about Gitera Safari — our team is here.'
              : 'Que vous souhaitiez une démo de TimberTrace, discuter partenariat ou simplement en savoir plus sur Gitera Safari — notre équipe est là.'}
          </p>
          <div className="gs-about-cta-btns">
            <Link to="/contact" className="gs-btn-primary">
              <Mt lang={lang} en="Contact our team" fr="Contactez notre équipe" />
            </Link>
            <Link to="/" className="gs-btn-ghost gs-btn-ghost--dark">
              <Mt lang={lang} en="Back to home" fr="Retour à l'accueil" />
            </Link>
          </div>
        </div>
      </div>

      <MarketingFooter lang={lang} logoBroken={logoBroken} setLogoBroken={setLogoBroken} page="about" />
    </div>
  );
}
