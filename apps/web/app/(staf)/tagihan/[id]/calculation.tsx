import type { InvoiceDetail } from '@absah/contracts';
import { DataCard, fill, messages, Table, TableBody, TableHead, TableRow, Td, Th } from '@absah/ui';
import { rupiah, seats, share, tierRange } from '@/lib/billing';

const t = messages.subscription;

/** How the total came to be: the tier table, or the one-price formula of an invoice issued before tiers. */
export function Calculation({ invoice }: { invoice: InvoiceDetail }) {
  const { tiers, exemptDays, daysInMonth } = invoice;

  if (!tiers) {
    return (
      <p className="m-0 text-small text-tinta-muted">
        {fill(t.flatFormula, { price: rupiah(invoice.unitPrice), billedDays: invoice.billedDays, days: daysInMonth })}
        {exemptDays > 0 ? fill(t.flatExempt, { exempt: exemptDays }) : ''}. {t.roundedInTotal}
      </p>
    );
  }

  return (
    <DataCard title={t.tiersTitle}>
      <Table caption={t.tiersTitle} bare dense>
        <TableHead>
          <tr>
            <Th>{t.tier}</Th>
            <Th className="text-right">{t.students}</Th>
            <Th className="text-right">{t.price}</Th>
            <Th className="text-right">{t.amount}</Th>
          </tr>
        </TableHead>
        <TableBody>
          {tiers.map((tier) => (
            <TableRow key={tier.from}>
              <Th scope="row">{tierRange(tier.from, tier.upTo)}</Th>
              <Td className="text-right tabular-nums">{seats(tier.students)}</Td>
              <Td className="text-right tabular-nums">{rupiah(tier.price)}</Td>
              <Td className="text-right tabular-nums">{share(tier.amount)}</Td>
            </TableRow>
          ))}
        </TableBody>
      </Table>
      <p className="m-0 text-small text-tinta-muted">
        {exemptDays > 0 ? `${fill(t.exemptFactor, { billable: daysInMonth - exemptDays, days: daysInMonth, exempt: exemptDays })} ` : ''}
        {t.roundedInTotal}
      </p>
    </DataCard>
  );
}
