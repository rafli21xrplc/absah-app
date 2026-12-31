import type { ReactNode } from 'react';
import styles from '@/app/page.module.css';

/**
 * The kiosk's large middle area. A `color` means a result is on screen: the background and the marker for the text
 * colour that goes with it are set here together, so neither can be forgotten.
 */
export function Stage({ color, live = 'assertive', children }: { color?: string; live?: 'assertive' | 'polite'; children: ReactNode }) {
  return (
    <section className={styles.stage} style={color ? { background: color } : undefined} data-result={color ? '' : undefined} aria-live={live} data-testid="kiosk-feedback">
      <div className={styles.answer}>{children}</div>
    </section>
  );
}

/** What happened to one card: the verdict, who, and one line more. */
export function Answer({ label, name, detail }: { label: string; name: string | null; detail: string }) {
  return (
    <>
      <p className={styles.label}>{label}</p>
      {name ? <p className={styles.name}>{name}</p> : null}
      <p className={styles.detail}>{detail}</p>
    </>
  );
}

/** While the kiosk waits for a card. */
export function Prompt({ title, hint }: { title: string; hint: string }) {
  return (
    <>
      <p className={styles.idle}>{title}</p>
      <p className={styles.hint}>{hint}</p>
    </>
  );
}
