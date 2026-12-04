import {
  createContext,
  forwardRef,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ButtonHTMLAttributes,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from 'react';
import { createPortal } from 'react-dom';
import { Icon, type IconName } from './Icon';
import { cn, formatClock, uid } from '../lib/utils';

/* ------------------------------------------------------------------ buttons */

type ButtonVariant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'quiet';
type ButtonSize = 'sm' | 'md' | 'lg';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  icon?: IconName;
  iconAfter?: IconName;
  block?: boolean;
}

export const Button = ({
  variant = 'secondary',
  size = 'md',
  icon,
  iconAfter,
  block,
  className,
  children,
  type = 'button',
  ...rest
}: ButtonProps) => (
  <button
    type={type}
    className={cn('btn', `btn--${variant}`, `btn--${size}`, block && 'btn--block', className)}
    {...rest}
  >
    {icon ? <Icon name={icon} size={size === 'sm' ? 15 : 17} /> : null}
    {children ? <span>{children}</span> : null}
    {iconAfter ? <Icon name={iconAfter} size={size === 'sm' ? 15 : 17} /> : null}
  </button>
);

interface IconButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  icon: IconName;
  label: string;
  size?: number;
  tone?: 'default' | 'danger' | 'accent';
  active?: boolean;
}

export const IconButton = ({
  icon,
  label,
  size = 18,
  tone = 'default',
  active,
  className,
  type = 'button',
  ...rest
}: IconButtonProps) => (
  <button
    type={type}
    className={cn('icon-btn', active && 'is-active', tone !== 'default' && `icon-btn--${tone}`, className)}
    title={label}
    aria-label={label}
    aria-pressed={active}
    {...rest}
  >
    <Icon name={icon} size={size} />
  </button>
);

/* ------------------------------------------------------------------- inputs */

interface FieldProps {
  label?: string;
  hint?: string;
  htmlFor?: string;
  children: ReactNode;
  className?: string;
}

export const Field = ({ label, hint, htmlFor, children, className }: FieldProps) => (
  <div className={cn('field', className)}>
    {label ? (
      <label className="field__label" htmlFor={htmlFor}>
        {label}
      </label>
    ) : null}
    {children}
    {hint ? <p className="field__hint">{hint}</p> : null}
  </div>
);

interface TextInputProps extends InputHTMLAttributes<HTMLInputElement> {
  icon?: IconName;
}

export const TextInput = forwardRef<HTMLInputElement, TextInputProps>(({ icon, className, ...rest }, ref) => {
  if (icon) {
    return (
      <span className="input-wrap">
        <Icon name={icon} size={16} className="input-wrap__icon" />
        <input ref={ref} className={cn('input', 'input--with-icon', className)} {...rest} />
      </span>
    );
  }
  return <input ref={ref} className={cn('input', className)} {...rest} />;
});
TextInput.displayName = 'TextInput';

export const TextArea = ({ className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement>) => (
  <textarea className={cn('input', 'input--area', className)} {...rest} />
);

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  children: ReactNode;
}

export const Select = ({ className, children, ...rest }: SelectProps) => (
  <span className="select-wrap">
    <select className={cn('input', 'select', className)} {...rest}>
      {children}
    </select>
    <Icon name="chevron-down" size={14} className="select-wrap__chevron" />
  </span>
);

export interface Option {
  value: string;
  label: string;
}

interface CheckboxProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: ReactNode;
  disabled?: boolean;
  size?: 'sm' | 'md';
}

export const Checkbox = ({ checked, onChange, label, disabled, size = 'md' }: CheckboxProps) => (
  <label className={cn('checkbox', `checkbox--${size}`, disabled && 'is-disabled')}>
    <input
      type="checkbox"
      checked={checked}
      disabled={disabled}
      onChange={(event) => onChange(event.target.checked)}
    />
    <span className="checkbox__box" aria-hidden="true">
      {checked ? <Icon name="check" size={12} /> : null}
    </span>
    {label ? <span className="checkbox__label">{label}</span> : null}
  </label>
);

interface SwitchProps {
  checked: boolean;
  onChange: (checked: boolean) => void;
  label?: string;
  description?: string;
  disabled?: boolean;
  id?: string;
}

export const Switch = ({ checked, onChange, label, description, disabled, id }: SwitchProps) => {
  const generated = useId();
  const inputId = id ?? generated;
  return (
    <div className={cn('switch-row', disabled && 'is-disabled')}>
      {label ? (
        <label className="switch-row__text" htmlFor={inputId}>
          <span className="switch-row__label">{label}</span>
          {description ? <span className="switch-row__description">{description}</span> : null}
        </label>
      ) : null}
      <button
        type="button"
        id={inputId}
        role="switch"
        aria-checked={checked}
        aria-label={label}
        disabled={disabled}
        className={cn('switch', checked && 'is-on')}
        onClick={() => onChange(!checked)}
      >
        <span className="switch__thumb" />
      </button>
    </div>
  );
};

interface SliderProps {
  value: number;
  min: number;
  max: number;
  step?: number;
  onChange: (value: number) => void;
  label?: string;
  format?: (value: number) => string;
}

export const Slider = ({ value, min, max, step = 1, onChange, label, format }: SliderProps) => (
  <div className="slider">
    {label ? (
      <div className="slider__head">
        <span>{label}</span>
        <span className="slider__value">{format ? format(value) : value}</span>
      </div>
    ) : null}
    <input
      type="range"
      min={min}
      max={max}
      step={step}
      value={value}
      aria-label={label}
      onChange={(event) => onChange(Number(event.target.value))}
    />
  </div>
);

interface SegmentedProps<T extends string> {
  value: T;
  options: { value: T; label: string; icon?: IconName }[];
  onChange: (value: T) => void;
  size?: 'sm' | 'md';
  ariaLabel?: string;
}

export const Segmented = <T extends string>({
  value,
  options,
  onChange,
  size = 'md',
  ariaLabel,
}: SegmentedProps<T>) => (
  <div className={cn('segmented', `segmented--${size}`)} role="tablist" aria-label={ariaLabel}>
    {options.map((option) => (
      <button
        key={option.value}
        type="button"
        role="tab"
        aria-selected={value === option.value}
        className={cn('segmented__item', value === option.value && 'is-active')}
        onClick={() => onChange(option.value)}
      >
        {option.icon ? <Icon name={option.icon} size={15} /> : null}
        <span>{option.label}</span>
      </button>
    ))}
  </div>
);

/* ------------------------------------------------------------------ display */

export const Card = ({
  children,
  className,
  as: Tag = 'section',
  ...rest
}: {
  children: ReactNode;
  className?: string;
  as?: 'section' | 'div' | 'article';
} & React.HTMLAttributes<HTMLElement>) => (
  <Tag className={cn('card', className)} {...rest}>
    {children}
  </Tag>
);

export const CardHeader = ({
  title,
  subtitle,
  action,
  icon,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
  icon?: IconName;
}) => (
  <header className="card__header">
    <div className="card__heading">
      <h2 className="card__title">
        {icon ? <Icon name={icon} size={16} /> : null}
        {title}
      </h2>
      {subtitle ? <p className="card__subtitle">{subtitle}</p> : null}
    </div>
    {action ? <div className="card__action">{action}</div> : null}
  </header>
);

type Tone = 'neutral' | 'accent' | 'success' | 'warning' | 'danger' | 'info';

export const Badge = ({
  children,
  tone = 'neutral',
  icon,
  dot,
}: {
  children: ReactNode;
  tone?: Tone;
  icon?: IconName;
  dot?: boolean;
}) => (
  <span className={cn('badge', `badge--${tone}`)}>
    {dot ? <span className="badge__dot" aria-hidden="true" /> : null}
    {icon ? <Icon name={icon} size={13} /> : null}
    {children}
  </span>
);

export const ProgressBar = ({
  value,
  tone = 'accent',
  className,
  label,
}: {
  value: number;
  tone?: Tone;
  className?: string;
  label?: string;
}) => (
  <div
    className={cn('progress', `progress--${tone}`, className)}
    role="progressbar"
    aria-valuenow={Math.round(value * 100)}
    aria-valuemin={0}
    aria-valuemax={100}
    aria-label={label}
  >
    <span className="progress__fill" style={{ width: `${Math.max(0, Math.min(1, value)) * 100}%` }} />
  </div>
);

export const Ring = ({
  progress,
  seconds,
  label,
  size = 220,
  tone = 'accent',
}: {
  progress: number;
  seconds?: number;
  label?: string;
  size?: number;
  tone?: 'accent' | 'break' | 'danger';
}) => {
  const stroke = 8;
  const radius = (size - stroke) / 2;
  const circumference = 2 * Math.PI * radius;
  const safe = Math.max(0, Math.min(1, progress));
  return (
    <div className={cn('ring', `ring--${tone}`)} style={{ width: size, height: size }}>
      <svg width={size} height={size} aria-hidden="true">
        <circle className="ring__track" cx={size / 2} cy={size / 2} r={radius} strokeWidth={stroke} fill="none" />
        <circle
          className="ring__fill"
          cx={size / 2}
          cy={size / 2}
          r={radius}
          strokeWidth={stroke}
          fill="none"
          strokeDasharray={circumference}
          strokeDashoffset={circumference * (1 - safe)}
          strokeLinecap="round"
          transform={`rotate(-90 ${size / 2} ${size / 2})`}
        />
      </svg>
      <div className="ring__center">
        {seconds !== undefined ? <span className="ring__time">{formatClock(seconds)}</span> : null}
        {label ? <span className="ring__label">{label}</span> : null}
      </div>
    </div>
  );
};

export const EmptyState = ({
  icon = 'info',
  title,
  description,
  action,
  compact,
}: {
  icon?: IconName;
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  compact?: boolean;
}) => (
  <div className={cn('empty', compact && 'empty--compact')}>
    <span className="empty__icon">
      <Icon name={icon} size={compact ? 20 : 26} />
    </span>
    <h3>{title}</h3>
    {description ? <p>{description}</p> : null}
    {action ? <div className="empty__action">{action}</div> : null}
  </div>
);

export const Divider = ({ className }: { className?: string }) => (
  <div className={cn('divider', className)} role="separator" />
);

/* ------------------------------------------------------------------- modals */

interface ModalProps {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
  width?: number;
  size?: 'sm' | 'md' | 'lg';
}

export const Modal = ({
  open,
  onClose,
  title,
  description,
  children,
  footer,
  width,
  size = 'md',
}: ModalProps) => {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.stopPropagation();
        onClose();
      }
      if (event.key === 'Tab' && ref.current) {
        const focusables = ref.current.querySelectorAll<HTMLElement>(
          'button:not(:disabled), [href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])',
        );
        if (focusables.length === 0) return;
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        if (event.shiftKey && document.activeElement === first) {
          event.preventDefault();
          last.focus();
        } else if (!event.shiftKey && document.activeElement === last) {
          event.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKeyDown, true);
    const timer = window.setTimeout(() => {
      const focusable = ref.current?.querySelector<HTMLElement>(
        'input, textarea, select, button[data-autofocus]',
      );
      focusable?.focus();
    }, 30);
    return () => {
      document.removeEventListener('keydown', onKeyDown, true);
      window.clearTimeout(timer);
      previous?.focus?.();
    };
  }, [open, onClose]);

  if (!open) return null;
  return createPortal(
    <div className="modal-layer" role="presentation">
      <div className="modal-scrim" onClick={onClose} />
      <div
        ref={ref}
        className={cn('modal', `modal--${size}`)}
        role="dialog"
        aria-modal="true"
        aria-label={title}
        style={width ? { width } : undefined}
      >
        <header className="modal__header">
          <div>
            <h2 className="modal__title">{title}</h2>
            {description ? <p className="modal__description">{description}</p> : null}
          </div>
          <IconButton icon="close" label="Close" onClick={onClose} />
        </header>
        <div className="modal__body">{children}</div>
        {footer ? <footer className="modal__footer">{footer}</footer> : null}
      </div>
    </div>,
    document.body,
  );
};

export const ConfirmDialog = ({
  open,
  title,
  message,
  confirmLabel = 'Confirm',
  cancelLabel = 'Cancel',
  danger,
  onConfirm,
  onCancel,
}: {
  open: boolean;
  title: string;
  message: ReactNode;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}) => (
  <Modal
    open={open}
    onClose={onCancel}
    title={title}
    size="sm"
    footer={
      <>
        <Button variant="ghost" onClick={onCancel}>
          {cancelLabel}
        </Button>
        <Button variant={danger ? 'danger' : 'primary'} onClick={onConfirm}>
          {confirmLabel}
        </Button>
      </>
    }
  >
    <p className="confirm-message">{message}</p>
  </Modal>
);

/* ------------------------------------------------------------------ popover */

export const Popover = ({
  trigger,
  children,
  align = 'right',
  width,
}: {
  trigger: (props: { open: boolean; toggle: () => void }) => ReactNode;
  children: (props: { close: () => void }) => ReactNode;
  align?: 'left' | 'right';
  width?: number;
}) => {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (!ref.current?.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div className="popover" ref={ref}>
      {trigger({ open, toggle: () => setOpen((value) => !value) })}
      {open ? (
        <div className={cn('popover__panel', `popover__panel--${align}`)} style={{ minWidth: width }}>
          {children({ close: () => setOpen(false) })}
        </div>
      ) : null}
    </div>
  );
};

export const MenuItem = ({
  children,
  icon,
  onClick,
  danger,
  disabled,
  hint,
}: {
  children: ReactNode;
  icon?: IconName;
  onClick: () => void;
  danger?: boolean;
  disabled?: boolean;
  hint?: string;
}) => (
  <button
    type="button"
    className={cn('menu-item', danger && 'menu-item--danger')}
    onClick={onClick}
    disabled={disabled}
    title={hint}
  >
    {icon ? <Icon name={icon} size={16} /> : null}
    <span>{children}</span>
  </button>
);

/* ------------------------------------------------------------------- toasts */

interface ToastItem {
  id: string;
  message: string;
  tone: Tone;
}

const ToastContext = createContext<(message: string, tone?: Tone) => void>(() => undefined);

export const ToastProvider = ({ children }: { children: ReactNode }) => {
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const push = useCallback((message: string, tone: Tone = 'neutral') => {
    const id = uid();
    setToasts((current) => [...current, { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((current) => current.filter((item) => item.id !== id));
    }, 3600);
  }, []);
  return (
    <ToastContext.Provider value={push}>
      {children}
      <div className="toast-stack" role="status" aria-live="polite">
        {toasts.map((toast) => (
          <div key={toast.id} className={cn('toast', `toast--${toast.tone}`)}>
            <Icon
              name={toast.tone === 'danger' ? 'warning' : toast.tone === 'success' ? 'check' : 'info'}
              size={16}
            />
            <span>{toast.message}</span>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
};

export const useToast = () => useContext(ToastContext);
