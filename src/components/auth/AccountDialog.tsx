import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { Eye, EyeOff, X } from 'lucide-react';
import './account.css';

interface DialogProps {
  title: string;
  children: ReactNode;
  onDismiss?: () => void;
  illustration?: boolean;
}

export function AccountDialog({ title, children, onDismiss, illustration }: DialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    dialog.querySelector<HTMLElement>('[data-initial]')?.focus({ preventScroll: true });
    return () => dialog.close();
  }, []);
  return (
    <dialog className="account-dialog" aria-labelledby="dialog-title" ref={ref}
      onCancel={event => { event.preventDefault(); onDismiss?.(); }}
      onClick={event => { if (event.target === event.currentTarget) onDismiss?.(); }}>
      <div className="account-body">
        {illustration && <svg className="meeting" viewBox="0 0 240 78" aria-hidden="true" fill="none" strokeWidth="12">
          <circle cx="98" cy="39" r="31" stroke="currentColor" strokeDasharray="165 40" transform="rotate(24 98 39)" />
          <circle cx="142" cy="39" r="31" stroke="var(--action)" strokeDasharray="165 40" transform="rotate(204 142 39)" />
        </svg>}
        <h2 id="dialog-title">{title}</h2>
        {onDismiss && <button type="button" className="account-icon dismiss" aria-label="Tutup" onClick={onDismiss}><X /></button>}
        {children}
      </div>
    </dialog>
  );
}

export function PasswordField({ id, label, create = false, hint }: {
  id: string; label: string; create?: boolean; hint?: string;
}) {
  const [visible, setVisible] = useState(false);
  return <div>
    <label htmlFor={id}>{label}</label>
    <div className="secret-field">
      <input name={id} id={id} type={visible ? 'text' : 'password'} required={create}
        autoComplete={create ? 'new-password' : 'current-password'} minLength={create ? 6 : undefined}
        aria-describedby={hint ? id + '-hint' : undefined} />
      <button type="button" className="account-icon" aria-label={(visible ? 'Sembunyikan ' : 'Lihat ') + label.toLowerCase()}
        aria-pressed={visible} onClick={() => setVisible(!visible)}>{visible ? <EyeOff /> : <Eye />}</button>
    </div>
    {hint && <small id={id + '-hint'}>{hint}</small>}
  </div>;
}

export function FormError({ message }: { message: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => { if (message) ref.current?.focus(); }, [message]);
  return message ? <p className="account-error" role="alert" tabIndex={-1} ref={ref}>{message}</p> : null;
}
