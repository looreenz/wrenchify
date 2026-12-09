import type { DocumentTotals, QuoteItem, WorkOrderItem } from './types'

type LineItem = Pick<QuoteItem | WorkOrderItem, 'quantity' | 'customer_price' | 'workshop_price' | 'item_type'> & {
  vat_exempt?: boolean
}

function round2(value: number): number {
  return Math.round(value * 100) / 100
}

/**
 * Pure function to calculate document totals from line items and labor.
 *
 * - Parts items use dual pricing (customer_price / workshop_price).
 * - Labor items use the document hourly_rate; workshop cost for labor is zero.
 * - Document-level labor_hours is added to the labor subtotal.
 * - VAT is applied ONLY to parts (not to labor).
 * - Parts flagged `vat_exempt` (e.g. outsourced services already billed with VAT)
 *   are added at face value on both customer and workshop side, with no VAT.
 */
export function calcTotals(
  items: LineItem[],
  laborHours: number,
  hourlyRate: number,
  vatRate: number
): DocumentTotals {
  let taxedCustomerSubtotal = 0
  let taxedWorkshopSubtotal = 0
  let exemptCustomerSubtotal = 0
  let exemptWorkshopSubtotal = 0
  let laborItemSubtotal = 0

  for (const item of items) {
    const quantity = item.quantity ?? 1

    if (item.item_type === 'labor') {
      laborItemSubtotal += hourlyRate * quantity
    } else if (item.vat_exempt) {
      exemptCustomerSubtotal += item.customer_price * quantity
      exemptWorkshopSubtotal += item.workshop_price * quantity
    } else {
      taxedCustomerSubtotal += item.customer_price * quantity
      taxedWorkshopSubtotal += item.workshop_price * quantity
    }
  }

  const documentLaborSubtotal = laborHours * hourlyRate
  const laborSubtotal = documentLaborSubtotal + laborItemSubtotal

  // VAT only on non-exempt parts, never on labor
  const partsTotal = round2(taxedCustomerSubtotal * (1 + vatRate)) + exemptCustomerSubtotal
  const workshopTotal = round2(taxedWorkshopSubtotal * (1 + vatRate)) + exemptWorkshopSubtotal
  const customerTotal = partsTotal + laborSubtotal
  const vatAmount = round2(taxedCustomerSubtotal * vatRate)

  return {
    customer_subtotal: round2(taxedCustomerSubtotal + exemptCustomerSubtotal),
    workshop_subtotal: round2(taxedWorkshopSubtotal + exemptWorkshopSubtotal),
    labor_subtotal: round2(laborSubtotal),
    vat_amount: vatAmount,
    exempt_subtotal: round2(exemptCustomerSubtotal),
    customer_total: round2(customerTotal),
    workshop_total: round2(workshopTotal),
    parts_total: round2(partsTotal),
    net_profit: round2(laborSubtotal + partsTotal - workshopTotal)
  }
}
