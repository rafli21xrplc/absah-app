// @vitest-environment jsdom
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { expectNoAxeViolations } from '../test/axe';
import { DecisionDialog, type DecisionDialogProps } from './decision-dialog';

const NOTE = { label: 'Catatan', hint: 'Boleh dikosongkan.', maxLength: 300 };
const base: DecisionDialogProps = {
  open: true,
  onOpenChange: () => undefined,
  title: 'Tolak izin Gilang Ramadhan?',
  description: 'Orang tua diberi tahu bahwa izin ini ditolak.',
  confirmLabel: 'Ya, tolak',
  onConfirm: () => undefined,
};

describe('DecisionDialog', () => {
  it('is an alert dialog named by the question, with the confirm and the way back', async () => {
    render(<DecisionDialog {...base} note={NOTE} cancelLabel="Tidak jadi" />);
    const dialog = screen.getByRole('alertdialog', { name: 'Tolak izin Gilang Ramadhan?' });
    expect(within(dialog).getByText('Orang tua diberi tahu bahwa izin ini ditolak.')).toBeTruthy();
    expect(within(dialog).getByRole('button', { name: 'Ya, tolak' })).toBeTruthy();
    expect(within(dialog).getByRole('button', { name: 'Tidak jadi' })).toBeTruthy();
    await expectNoAxeViolations(dialog);
  });

  it('confirms with ONE tap when the note is left empty (the note never adds a step)', async () => {
    const onConfirm = vi.fn();
    const user = userEvent.setup();
    render(<DecisionDialog {...base} note={NOTE} onConfirm={onConfirm} />);
    await user.click(screen.getByRole('button', { name: 'Ya, tolak' }));
    expect(onConfirm).toHaveBeenCalledExactlyOnceWith('');
  });

  it('sends the trimmed note, optional and limited to the length the API takes', async () => {
    const onConfirm = vi.fn();
    const user = userEvent.setup();
    render(<DecisionDialog {...base} note={NOTE} onConfirm={onConfirm} />);
    const field = screen.getByRole('textbox', { name: /Catatan/ });
    expect(field.getAttribute('maxlength')).toBe('300');
    expect(screen.getAllByText(/boleh dikosongkan/i).length).toBeGreaterThan(0);
    await user.type(field, '  Mohon lampirkan surat dokter.  ');
    await user.click(screen.getByRole('button', { name: 'Ya, tolak' }));
    expect(onConfirm).toHaveBeenCalledWith('Mohon lampirkan surat dokter.');
  });

  it('without a `note` there is no field at all (cancelling an izin has no reason in the contract)', () => {
    render(<DecisionDialog {...base} />);
    expect(screen.queryByRole('textbox')).toBeNull();
  });

  it('cannot be confirmed twice while it works', async () => {
    const onConfirm = vi.fn();
    const user = userEvent.setup();
    render(<DecisionDialog {...base} busy onConfirm={onConfirm} />);
    const confirm = within(screen.getByRole('alertdialog')).getAllByRole('button').find((b) => b.getAttribute('aria-busy') === 'true');
    expect(confirm?.textContent).toContain('Ya, tolak');
    await user.click(confirm as HTMLElement);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('stays open on a failure, says why in words, and keeps the typed note for another try', async () => {
    const onConfirm = vi.fn();
    const user = userEvent.setup();
    const { rerender } = render(<DecisionDialog {...base} note={NOTE} onConfirm={onConfirm} />);
    await user.type(screen.getByRole('textbox', { name: /Catatan/ }), 'Belum lengkap');
    await user.click(screen.getByRole('button', { name: 'Ya, tolak' }));
    rerender(<DecisionDialog {...base} note={NOTE} onConfirm={onConfirm} error="Tidak tersimpan. Coba lagi." />);
    expect(screen.getByRole('alert').textContent).toContain('Tidak tersimpan. Coba lagi.');
    expect(screen.getByRole<HTMLTextAreaElement>('textbox', { name: /Catatan/ }).value).toBe('Belum lengkap');
    await user.click(screen.getByRole('button', { name: 'Ya, tolak' }));
    expect(onConfirm).toHaveBeenLastCalledWith('Belum lengkap');
  });

  it('asks the page to close on Batal and forgets the note', async () => {
    const onOpenChange = vi.fn();
    const user = userEvent.setup();
    const { rerender } = render(<DecisionDialog {...base} note={NOTE} onOpenChange={onOpenChange} />);
    await user.type(screen.getByRole('textbox', { name: /Catatan/ }), 'Salah ketuk');
    await user.click(screen.getByRole('button', { name: 'Batal' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    rerender(<DecisionDialog {...base} open={false} note={NOTE} onOpenChange={onOpenChange} />);
    rerender(<DecisionDialog {...base} open note={NOTE} onOpenChange={onOpenChange} />);
    expect(screen.getByRole<HTMLTextAreaElement>('textbox', { name: /Catatan/ }).value).toBe('');
  });

  // R2-1: the page closes the dialog itself after a saved answer (`open` goes false without onOpenChange).
  it('sent for one student, then opened for another: the note starts empty', async () => {
    const onConfirm = vi.fn();
    const user = userEvent.setup();
    const a = { ...base, note: NOTE, onConfirm, subject: 'izin-a', title: 'Tolak izin Siswa A?' };
    const b = { ...a, subject: 'izin-b', title: 'Tolak izin Siswa B?' };
    const { rerender } = render(<DecisionDialog {...a} />);
    await user.type(screen.getByRole('textbox', { name: /Catatan/ }), 'Catatan untuk A');
    await user.click(screen.getByRole('button', { name: 'Ya, tolak' }));
    rerender(<DecisionDialog {...a} open={false} />);
    rerender(<DecisionDialog {...b} />);
    expect(screen.getByRole<HTMLTextAreaElement>('textbox', { name: /Catatan/ }).value).toBe('');
    await user.click(screen.getByRole('button', { name: 'Ya, tolak' }));
    expect(onConfirm).toHaveBeenLastCalledWith('');
  });

  it('is emptied when the page closes it, even when it opens again for the same one', async () => {
    const user = userEvent.setup();
    const props = { ...base, note: NOTE, subject: 'izin-a' };
    const { rerender } = render(<DecisionDialog {...props} />);
    await user.type(screen.getByRole('textbox', { name: /Catatan/ }), 'Sudah terkirim');
    rerender(<DecisionDialog {...props} open={false} />);
    rerender(<DecisionDialog {...props} />);
    expect(screen.getByRole<HTMLTextAreaElement>('textbox', { name: /Catatan/ }).value).toBe('');
  });

  it('never carries a note over when the page swaps the subject while it stays open, even for two with the same name', async () => {
    const onConfirm = vi.fn();
    const user = userEvent.setup();
    const { rerender } = render(<DecisionDialog {...base} note={NOTE} onConfirm={onConfirm} subject="izin-a" />);
    await user.type(screen.getByRole('textbox', { name: /Catatan/ }), 'Catatan untuk A');
    rerender(<DecisionDialog {...base} note={NOTE} onConfirm={onConfirm} subject="izin-b" />);
    expect(screen.getByRole<HTMLTextAreaElement>('textbox', { name: /Catatan/ }).value).toBe('');
    await user.click(screen.getByRole('button', { name: 'Ya, tolak' }));
    expect(onConfirm).toHaveBeenLastCalledWith('');
  });

  it('keeps the note while the same question is busy and then fails', async () => {
    const user = userEvent.setup();
    const props = { ...base, note: NOTE, subject: 'izin-a' };
    const { rerender } = render(<DecisionDialog {...props} />);
    await user.type(screen.getByRole('textbox', { name: /Catatan/ }), 'Belum lengkap');
    rerender(<DecisionDialog {...props} busy />);
    rerender(<DecisionDialog {...props} error="Tidak tersimpan. Coba lagi." />);
    expect(screen.getByRole<HTMLTextAreaElement>('textbox', { name: /Catatan/ }).value).toBe('Belum lengkap');
  });
});
