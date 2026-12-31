import { cva } from 'class-variance-authority';

/** The class names of a button. Pure (no React), so a server component or a plain link can use it too. */
export const buttonStyles = cva(
  'box-border inline-flex select-none items-center justify-center gap-2 px-4 text-isi-strong font-semibold transition-colors duration-(--motion-cepat)',
  {
    variants: {
      variant: { primary: '', stabilo: '', secondary: '', soft: '', outline: '', ghost: '', danger: '' },
      // Controls are 44 px on every screen. 36 and 40 are the small buttons of a row: 36 px with a mouse (from 1024 px), 44 on a phone.
      size: { '36': 'min-h-11 rounded-md px-3 lg:min-h-9', '40': 'min-h-11 rounded-md px-4 lg:min-h-9 lg:px-3', '44': 'min-h-11 rounded-kontrol', '48': 'min-h-12 rounded-kontrol lg:min-h-11', '52': 'min-h-13 rounded-kontrol px-5 lg:min-h-11', '64': 'min-h-16 rounded-kontrol px-6', quick: 'min-h-11 rounded-kontrol px-3 text-small lg:min-h-9 aria-pressed:border-papan aria-pressed:bg-papan-soft' },
      blocked: { true: 'cursor-not-allowed border border-transparent bg-garis text-tinta-muted', false: 'cursor-pointer' },
      // Working is not the same as unavailable (Motion-UI 2): the button keeps its colour, shows the ring and ignores presses.
      busy: { true: '!cursor-progress', false: '' },
    },
    // Colours live here, not in `variant`, so a blocked button replaces them instead of fighting them.
    compoundVariants: [
      {
        variant: 'primary',
        blocked: false,
        // papan-deep keeps the label readable in both themes since tokens v3 (checked in tokens.test.ts).
        class: 'border border-transparent bg-papan text-on-papan hover:bg-papan-deep active:bg-papan-deep',
      },
      { variant: 'stabilo', blocked: false, class: 'border border-transparent bg-stabilo text-on-stabilo shadow-aksi hover:brightness-95 active:brightness-90' },
      { variant: 'secondary', blocked: false, class: 'border border-batas-lembut bg-kapur-raised text-tinta hover:border-garis-kuat hover:bg-ubin active:border-garis-kuat active:bg-ubin' },
      // soft = papan-soft fill (second action inside a card); secondary and outline = a labelled button with the soft border. Input fields keep garis-kuat.
      { variant: 'soft', blocked: false, class: 'border border-transparent bg-papan-soft text-papan hover:bg-papan-tipis active:bg-papan-tipis' },
      { variant: 'outline', blocked: false, class: 'border border-batas-lembut bg-kapur-raised text-tinta hover:border-garis-kuat hover:bg-ubin active:border-garis-kuat active:bg-ubin' },
      { variant: 'ghost', blocked: false, class: 'border border-transparent bg-transparent text-papan hover:bg-papan-soft active:bg-papan-soft' },
      // Outlined on a page; solid inside a dialog, drawer or sheet, where it is the action being confirmed. A popover is role=dialog too, hence the :not().
      {
        variant: 'danger',
        blocked: false,
        class:
          'border border-alpa bg-kapur-raised text-alpa hover:bg-alpa-soft active:bg-alpa-soft [:is([role=dialog]:not(.popover-surface),[role=alertdialog])_&]:bg-alpa [:is([role=dialog]:not(.popover-surface),[role=alertdialog])_&]:text-on-papan [:is([role=dialog]:not(.popover-surface),[role=alertdialog])_&]:hover:brightness-95',
      },
    ],
    defaultVariants: { variant: 'primary', size: '44', blocked: false, busy: false },
  },
);
