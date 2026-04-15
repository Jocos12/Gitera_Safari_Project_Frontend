/** Standard error strip at top of modal body (see inventory.css `.inventory-modal__error`). */
export function ModalErrorBanner({ message }: { message: string | null | undefined }) {
  if (!message || !message.trim()) return null;
  return (
    <div className="inventory-modal__error" role="alert">
      {message}
    </div>
  );
}
