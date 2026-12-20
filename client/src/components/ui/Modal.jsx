import { useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X, Trash2 } from 'lucide-react';
import Button from '@/components/ui/Button.jsx';

export function Modal({ title, drawer = false, onClose, busy, children }) {
  const ref = useRef(null);
  useLayoutEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return createPortal(
    <dialog
      ref={ref}
      aria-label={title}
      className={'management-modal ' + (drawer ? 'drawer' : '')}
      onSubmit={(event) => event.stopPropagation()}
      onCancel={(event) => {
        event.preventDefault();
        if (!busy) onClose();
      }}
    >
      <header className="panel-heading sticky top-0 z-10 border-b border-border bg-card">
        <h2>{title}</h2>
        <Button icon={X} aria-label="Close" disabled={busy} onClick={onClose} />
      </header>
      {children}
    </dialog>,
    document.body,
  );
}
export function ConfirmDialog({
  title,
  children,
  onClose,
  onConfirm,
  busy,
  error,
  action = 'Delete',
}) {
  return (
    <Modal {...{ title, onClose, busy }}>
      <div className="space-y-5 p-5 wrap-anywhere">
        <div>{children}</div>
        {error && (
          <p role="alert" className="text-danger">
            {error}
          </p>
        )}
        <div className="actions justify-end">
          <Button icon={X} disabled={busy} onClick={onClose}>
            Cancel
          </Button>
          <Button icon={Trash2} className="button destructive" disabled={busy} onClick={onConfirm}>
            {busy ? 'Please wait…' : action}
          </Button>
        </div>
      </div>
    </Modal>
  );
}
