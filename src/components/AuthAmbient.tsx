import { useMemo, useState } from 'react';

/**
 * Forest backdrop: animated orbs, particles, tree silhouettes, optional video,
 * Ken Burns still image, and scrim. Optional video: `public/auth-background.mp4`.
 */
export function AuthAmbient() {
  const [videoFailed, setVideoFailed] = useState(false);
  const [videoReady, setVideoReady] = useState(false);

  const particles = useMemo(
    () =>
      Array.from({ length: 28 }, (_, i) => ({
        id: i,
        left: `${(Math.sin(i * 1.7) * 0.5 + 0.5) * 100}%`,
        duration: `${8 + (i % 14)}s`,
        delay: `${(i * 0.41) % 12}s`,
        size: 2 + (i % 5),
      })),
    [],
  );

  return (
    <div className="auth-ambient" aria-hidden>
      <div className="auth-forest-orbs">
        <div className="auth-orb auth-orb-1" />
        <div className="auth-orb auth-orb-2" />
        <div className="auth-orb auth-orb-3" />
      </div>

      <div className="auth-particles">
        {particles.map((p) => (
          <span
            key={p.id}
            className="auth-particle"
            style={{
              left: p.left,
              animationDuration: p.duration,
              animationDelay: p.delay,
              width: p.size,
              height: p.size,
            }}
          />
        ))}
      </div>

      <svg className="auth-trees" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1440 220" preserveAspectRatio="none">
        <defs>
          <linearGradient id="authTreeGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#1e5c2a" stopOpacity="0.7" />
            <stop offset="100%" stopColor="#0a1f0e" stopOpacity="1" />
          </linearGradient>
        </defs>
        <polygon points="0,220 60,80 120,220" fill="url(#authTreeGrad)" />
        <polygon points="40,220 110,40 180,220" fill="url(#authTreeGrad)" />
        <polygon points="90,220 150,70 210,220" fill="url(#authTreeGrad)" />
        <rect x="97" y="185" width="10" height="35" fill="#0d2d12" />
        <rect x="147" y="180" width="10" height="40" fill="#0d2d12" />
        <polygon points="560,220 630,50 700,220" fill="url(#authTreeGrad)" />
        <polygon points="610,220 680,80 750,220" fill="url(#authTreeGrad)" />
        <rect x="627" y="180" width="10" height="40" fill="#0d2d12" />
        <rect x="677" y="190" width="10" height="30" fill="#0d2d12" />
        <polygon points="1200,220 1270,60 1340,220" fill="url(#authTreeGrad)" />
        <polygon points="1260,220 1330,40 1400,220" fill="url(#authTreeGrad)" />
        <polygon points="1320,220 1380,80 1440,220" fill="url(#authTreeGrad)" />
        <rect x="1267" y="178" width="10" height="42" fill="#0d2d12" />
        <rect x="1327" y="185" width="10" height="35" fill="#0d2d12" />
        <rect x="0" y="210" width="1440" height="10" fill="#0a1f0e" />
      </svg>

      <div className={`auth-bg-image ${videoReady ? 'auth-bg-image--behind-video' : ''}`} />
      {!videoFailed && (
        <video
          className={videoReady ? 'auth-bg-video auth-bg-video--visible' : 'auth-bg-video'}
          autoPlay
          muted
          loop
          playsInline
          preload="metadata"
          onLoadedData={() => setVideoReady(true)}
          onError={() => setVideoFailed(true)}
        >
          <source src="/auth-background.mp4" type="video/mp4" />
        </video>
      )}
      <div className="auth-bg-scrim" />
    </div>
  );
}
