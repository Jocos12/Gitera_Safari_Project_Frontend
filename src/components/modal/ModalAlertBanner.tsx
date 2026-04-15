import { useEffect, useState } from 'react';

type ModalAlertBannerProps = {
  error?: string | null;
  success?: string | null;
};

/** Modal-top alert container with auto-hide behavior. */
export function ModalAlertBanner({ error, success }: ModalAlertBannerProps) {
  const [visibleError, setVisibleError] = useState(error ?? '');
  const [visibleSuccess, setVisibleSuccess] = useState(success ?? '');

  useEffect(() => {
    setVisibleError(error ?? '');
  }, [error]);

  useEffect(() => {
    setVisibleSuccess(success ?? '');
    if (!success || !success.trim()) return;
    const id = window.setTimeout(() => setVisibleSuccess(''), 4000);
    return () => window.clearTimeout(id);
  }, [success]);

  return (
    <>
      {visibleError && visibleError.trim() ? (
        <div className="inventory-modal__error" role="alert">
          {visibleError}
        </div>
      ) : null}
      {visibleSuccess && visibleSuccess.trim() ? (
        <div
          role="status"
          style={{
            marginBottom: 12,
            borderRadius: 10,
            border: '1px solid rgba(34,197,94,.35)',
            background: 'rgba(22,163,74,.14)',
            color: '#bbf7d0',
            padding: '10px 12px',
            fontSize: 13,
            lineHeight: 1.4,
          }}
        >
          {visibleSuccess}
        </div>
      ) : null}
    </>
  );
}
