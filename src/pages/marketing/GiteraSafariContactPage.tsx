import { useCallback, useEffect, useState } from 'react';
import * as api from '@/api/api';
import { apiErrorMessage } from '@/api/client';
import { Link } from 'react-router-dom';
import { MarketingFooter } from '@/pages/marketing/MarketingFooter';
import { MarketingNav } from '@/pages/marketing/MarketingNav';
import type { MarketingLang } from '@/pages/marketing/marketingI18n';
import { Mt } from '@/pages/marketing/marketingI18n';
import '@/styles/giteraSafariHome.css';
import '@/styles/giteraContactPage.css';

const HERO_BG = '/HomeBackground.jpeg';

export function GiteraSafariContactPage() {
  const [lang, setLang]             = useState<MarketingLang>('en');
  const [logoBroken, setLogoBroken]   = useState(false);
  const [navScrolled, setNavScrolled] = useState(false);
  const [toast, setToast]             = useState('');
  const [sending, setSending]         = useState(false);

  useEffect(() => {
    const prev = document.title;
    document.title = lang === 'en' ? 'Gitera Safari — Contact' : 'Gitera Safari — Nous contacter';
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
      { threshold: 0.1, rootMargin: '0px 0px -24px 0px' },
    );
    document.querySelectorAll('.gs-contact-card, .gs-contact-map').forEach((el) => obs.observe(el));
    return () => obs.disconnect();
  }, []);

  useEffect(() => {
    if (!toast) return;
    const id = window.setTimeout(() => setToast(''), 5000);
    return () => window.clearTimeout(id);
  }, [toast]);

  const submit = useCallback(
    async (e: React.FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const fd      = new FormData(e.currentTarget);
      const name    = String(fd.get('name')    ?? '').trim();
      const email   = String(fd.get('email')   ?? '').trim();
      const company = String(fd.get('company') ?? '').trim();
      const phone   = String(fd.get('phone')   ?? '').trim();
      const subject = String(fd.get('subject') ?? '').trim();
      const message = String(fd.get('message') ?? '').trim();
      if (!email || !message) {
        setToast(lang === 'en' ? 'Please fill in email and message.' : "Veuillez renseigner l'e-mail et le message.");
        return;
      }
      setSending(true);
      try {
        await api.sendContactMessage({ name: name || undefined, email, company: company || undefined, phone: phone || undefined, subject: subject || undefined, message });
        setToast(
          lang === 'en'
            ? 'Your message has been sent! We will respond within one business day.'
            : 'Votre message a été envoyé ! Nous vous répondrons sous un jour ouvré.',
        );
        (e.target as HTMLFormElement).reset();
      } catch (ex) {
        setToast(
          lang === 'en'
            ? `Failed to send: ${apiErrorMessage(ex)}. Please email contact@giterasafari.com directly.`
            : `Echec d'envoi: ${apiErrorMessage(ex)}. Veuillez écrire directement à contact@giterasafari.com.`,
        );
      } finally {
        setSending(false);
      }
    },
    [lang],
  );

  return (
    <div className="gs-landing gs-contact-page">
      <MarketingNav
        lang={lang}
        setLang={setLang}
        logoBroken={logoBroken}
        setLogoBroken={setLogoBroken}
        scrolled={navScrolled}
        page="contact"
      />

      {/* ── HERO ─────────────────────────────────────────────────── */}
      <header className="gs-contact-hero">
        <div className="gs-contact-hero-bg" style={{ backgroundImage: `url(${HERO_BG})` }} />
        <div className="gs-contact-hero-overlay" aria-hidden />
        <div className="gs-contact-hero-glow gs-contact-hero-glow--a" aria-hidden />
        <div className="gs-contact-hero-glow gs-contact-hero-glow--b" aria-hidden />

        <div className="gs-contact-hero-inner">
          <div className="gs-contact-hero-badge">
            <span className="gs-contact-hero-dot" aria-hidden />
            <Mt lang={lang} en="Get in touch" fr="Contactez-nous" />
          </div>
          <h1 className="gs-contact-hero-title">
            <Mt lang={lang} en="Let's build something remarkable" fr="Construisons ensemble l'excellence" />
          </h1>
          <p className="gs-contact-hero-sub">
            <Mt
              lang={lang}
              en="Questions, demos, or partnerships — our team responds within one business day."
              fr="Questions, démonstrations ou partenariats — notre équipe répond sous un jour ouvré."
            />
          </p>
        </div>

        <div className="gs-contact-hero-wave" aria-hidden>
          <svg viewBox="0 0 1440 56" fill="none" preserveAspectRatio="none">
            <path d="M0 56 L0 28 Q360 0 720 28 Q1080 56 1440 28 L1440 56 Z" fill="#f7f9f9" />
          </svg>
        </div>
      </header>

      {/* ── BODY (white) ─────────────────────────────────────────── */}
      <div className="gs-contact-body">
        <div className="gs-contact-body-inner">

          {/* Left — form */}
          <form className="gs-contact-form-card" onSubmit={submit}>
            <h2 className="gs-contact-form-title">
              <Mt lang={lang} en="Send us a message" fr="Envoyez-nous un message" />
            </h2>
            <p className="gs-contact-form-hint">
              <Mt
                lang={lang}
                en="All fields help us route your request faster. We never share your data."
                fr="Ces informations nous aident à traiter votre demande. Nous ne partageons pas vos données."
              />
            </p>

            <div className="gs-contact-form-row">
              <div className="gs-fgrp">
                <label className="gs-flbl" htmlFor="gs-c-name">
                  <Mt lang={lang} en="Full name" fr="Nom complet" />
                </label>
                <input id="gs-c-name" name="name" className="gs-finp" autoComplete="name" />
              </div>
              <div className="gs-fgrp">
                <label className="gs-flbl" htmlFor="gs-c-email">
                  <Mt lang={lang} en="Email *" fr="E-mail *" />
                </label>
                <input id="gs-c-email" name="email" type="email" className="gs-finp" required autoComplete="email" />
              </div>
            </div>

            <div className="gs-contact-form-row">
              <div className="gs-fgrp">
                <label className="gs-flbl" htmlFor="gs-c-co">
                  <Mt lang={lang} en="Company" fr="Entreprise" />
                </label>
                <input id="gs-c-co" name="company" className="gs-finp" autoComplete="organization" />
              </div>
              <div className="gs-fgrp">
                <label className="gs-flbl" htmlFor="gs-c-ph">
                  <Mt lang={lang} en="Phone" fr="Téléphone" />
                </label>
                <input id="gs-c-ph" name="phone" type="tel" className="gs-finp" autoComplete="tel" />
              </div>
            </div>

            <div className="gs-fgrp">
              <label className="gs-flbl" htmlFor="gs-c-sub">
                <Mt lang={lang} en="Subject" fr="Sujet" />
              </label>
              <input id="gs-c-sub" name="subject" className="gs-finp" />
            </div>

            <div className="gs-fgrp">
              <label className="gs-flbl" htmlFor="gs-c-msg">
                <Mt lang={lang} en="Message *" fr="Message *" />
              </label>
              <textarea id="gs-c-msg" name="message" className="gs-finp gs-contact-textarea" required rows={5} />
            </div>

            <button type="submit" className="gs-fbtn gs-contact-submit" disabled={sending}>
              {sending
                ? <Mt lang={lang} en="Sending…" fr="Envoi en cours…" />
                : <Mt lang={lang} en="Send message" fr="Envoyer le message" />
              }
            </button>
            {toast && <div className="gs-contact-toast gs-contact-toast--ok">{toast}</div>}
          </form>

          {/* Right — info cards */}
          <aside className="gs-contact-side">
            <div className="gs-contact-card" style={{ transitionDelay: '0.05s' }}>
              <div className="gs-contact-card-icon" aria-hidden>
                <svg viewBox="0 0 24 24">
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
              </div>
              <h3><Mt lang={lang} en="Visit" fr="Adresse" /></h3>
              <p>Gisozi, Kigali — Rwanda</p>
              <p style={{ marginTop: 4, fontSize: 13, opacity: .8 }}>Gitera Safari Ltd</p>
            </div>

            <div className="gs-contact-card" style={{ transitionDelay: '0.12s' }}>
              <div className="gs-contact-card-icon" aria-hidden>
                <svg viewBox="0 0 24 24">
                  <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                  <polyline points="22,6 12,13 2,6" />
                </svg>
              </div>
              <h3>Email</h3>
              <p><a href="mailto:contact@giterasafari.com">contact@giterasafari.com</a></p>
            </div>

            <div className="gs-contact-card" style={{ transitionDelay: '0.19s' }}>
              <div className="gs-contact-card-icon" aria-hidden>
                <svg viewBox="0 0 24 24">
                  <path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07A19.5 19.5 0 0 1 4.68 12a19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 3.59 1h3a2 2 0 0 1 2 1.72c.127.96.361 1.903.7 2.81a2 2 0 0 1-.45 2.11L7.91 8.56a16 16 0 0 0 6 6l1.16-1.16a2 2 0 0 1 2.11-.45c.907.339 1.85.573 2.81.7A2 2 0 0 1 21.73 16l.19.92z" />
                </svg>
              </div>
              <h3><Mt lang={lang} en="WhatsApp" fr="WhatsApp" /></h3>
              <p>
                <a
                  href="https://wa.me/250781333778"
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ display: 'block' }}
                >
                  +250 781 333 778
                </a>
                <a
                  href="https://wa.me/250798686537"
                  target="_blank"
                  rel="noopener noreferrer"
                  style={{ display: 'block', marginTop: 4 }}
                >
                  +250 798 686 537
                </a>
              </p>
            </div>

            <div className="gs-contact-card" style={{ transitionDelay: '0.26s' }}>
              <div className="gs-contact-card-icon" aria-hidden>
                <svg viewBox="0 0 24 24">
                  <circle cx="12" cy="12" r="10" />
                  <polyline points="12 6 12 12 16 14" />
                </svg>
              </div>
              <h3><Mt lang={lang} en="Hours" fr="Horaires" /></h3>
              <p>
                <Mt lang={lang} en="Mon – Fri · 8am – 6pm" fr="Lun – Ven · 8h – 18h" />
                <br />
                <Mt lang={lang} en="Sat · 9am – 1pm" fr="Sam · 9h – 13h" />
              </p>
            </div>

            <div className="gs-contact-map">
              {lang === 'en'
                ? 'TimberTrace & Gitera Safari — wood construction software built in Rwanda.'
                : 'TimberTrace & Gitera Safari — logiciel métier bois, pensé au Rwanda.'}
            </div>
          </aside>
        </div>

        <div style={{ maxWidth: 1180, margin: '0 auto' }}>
          <Link to="/" className="gs-contact-back">
            <Mt lang={lang} en="Back to home" fr="Retour à l'accueil" />
          </Link>
        </div>
      </div>

      <MarketingFooter lang={lang} logoBroken={logoBroken} setLogoBroken={setLogoBroken} page="contact" />
    </div>
  );
}
