import styles from '@/app/page.module.css';

export interface ModeButton {
  label: string;
  /** Absent: the school does not use this mode, so there is no button. */
  onClick?: () => void;
}

/** School and connection status, with the buttons that switch the kiosk's mode beside them (never on top). */
export function KioskHeader({ title, status, buttons }: { title: string; status: string; buttons: ModeButton[] }) {
  return (
    <div className={styles.top}>
      <header className={styles.bar}>
        <span>{title}</span>
        <span data-testid="kiosk-status">{status}</span>
      </header>
      <div className={styles.modeButtons}>
        {buttons.map(({ label, onClick }) =>
          onClick ? (
            <button key={label} type="button" className={styles.guestButton} onClick={onClick}>
              {label}
            </button>
          ) : null,
        )}
      </div>
    </div>
  );
}
