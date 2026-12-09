import { describe, it, expect } from 'vitest'
import { buildQuoteMessage } from '../../src/shared/buildQuoteMessage'
import type { Quote, QuoteItem } from '../../src/shared/types'

const strings = {
  greeting: 'Ciao Giorgio!',
  intro: 'Ecco il preventivo.',
  workLabel: 'Lavoro',
  partsHeader: 'Ricambi',
  laborLabel: 'Manodopera',
  laborUnitHours: 'h',
  laborUnitRate: 'h',
  totalLabel: 'Totale',
  notesLabel: 'Note',
  closing: 'A presto!'
}

const quote: Quote = {
  id: 1,
  vehicle_id: 1,
  customer_id: 1,
  quote_number: 'Q-20261209-001',
  date: '2026-12-09',
  status: 'draft',
  description: null,
  labor_hours: 0,
  hourly_rate: 40,
  vat_rate: 0.22,
  customer_total: 182,
  workshop_total: 0,
  notes: null,
  created_at: '',
  updated_at: ''
}

function item(overrides: Partial<QuoteItem>): QuoteItem {
  return {
    id: 1,
    quote_id: 1,
    description: 'Item',
    quantity: 1,
    customer_price: 0,
    workshop_price: 0,
    item_type: 'parts',
    vat_exempt: false,
    created_at: '',
    updated_at: '',
    ...overrides
  }
}

function normalizeSpaces(text: string): string {
  return text.replace(/ | /g, ' ')
}

describe('buildQuoteMessage', () => {
  it('adds VAT to taxed parts and shows exempt parts at face value', () => {
    const message = normalizeSpaces(
      buildQuoteMessage(
        quote,
        [
          item({ description: 'Pastiglie', customer_price: 100 }),
          item({ id: 2, description: 'Convergenza', customer_price: 60, vat_exempt: true })
        ],
        'Alfa Romeo Giulietta',
        strings
      )
    )

    expect(message).toContain('- Pastiglie: 122,00 €')
    expect(message).toContain('- Convergenza: 60,00 €')
  })
})
