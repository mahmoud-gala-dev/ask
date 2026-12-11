import { useEffect } from 'react';
import type { ReactNode } from 'react';
import { Check, Info, Loader2, TriangleAlert, X } from 'lucide-react';
import { useStore } from '../store';

export function IconBtn(props: {
  icon: ReactNode;
  label: string;
  onClick?: (event: React.MouseEvent) => void;
  active?: boolean;
  danger?: boolean;
  ai?: boolean;
  disabled?: boolean;
  busy?: boolean;
  className?: string;
}) {
  const { icon, label, onClick, active, danger, ai, disabled, busy } = props;
  const classes = ['icon-btn'];
  if (active) classes.push('is-on');
  if (danger) classes.push('is-danger');
  if (ai) classes.push('is-ai');
  if (busy) classes.push('is-busy');
  if (props.className) classes.push(props.className);
  return (
    <button
      type="button"
      className={classes.join(' ')}
      title={label}
      aria-label={label}
      onClick={onClick}
      disabled={disabled || busy}
    >
      {busy ? <Loader2 size={16} /> : icon}
    </button>
  );
}

export function Switch(props: { on: boolean; onChange: (next: boolean) => void; label: string }) {
  return (
    <button
      type="button"
      className={`switch${props.on ? ' is-on' : ''}`}
      role="switch"
      aria-checked={props.on}
      aria-label={props.label}
      title={props.label}
      onClick={() => props.onChange(!props.on)}
    />
  );
}

export function Modal(props: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  children: ReactNode;
  footer?: ReactNode;
  wide?: boolean;
  headIcon?: ReactNode;
}) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        props.onClose();
      }
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [props]);

  return (
    <div className="backdrop" onMouseDown={(e) => e.target === e.currentTarget && props.onClose()}>
      <div className={`modal${props.wide ? ' is-wide' : ''}`} role="dialog" aria-modal="true" aria-label={props.title}>
        <div className="modal-head">
          {props.headIcon}
          <div>
            <h2>{props.title}</h2>
            {props.subtitle ? <p>{props.subtitle}</p> : null}
          </div>
          <IconBtn icon={<X size={17} />} label="إغلاق" onClick={props.onClose} />
        </div>
        <div className="modal-body">{props.children}</div>
        {props.footer ? <div className="modal-foot">{props.footer}</div> : null}
      </div>
    </div>
  );
}

export function Toasts() {
  const { toasts, dismissToast } = useStore();
  if (!toasts.length) return null;
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast is-${t.kind}`} role="status">
          {t.kind === 'ok' ? <Check size={15} /> : t.kind === 'err' ? <TriangleAlert size={15} /> : <Info size={15} />}
          <span>{t.message}</span>
          {t.action ? (
            <button
              type="button"
              className="mini-btn"
              onClick={() => {
                t.action?.onClick();
                dismissToast(t.id);
              }}
            >
              {t.action.label}
            </button>
          ) : null}
        </div>
      ))}
    </div>
  );
}
