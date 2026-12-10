import { describe, it, expect } from 'vitest'
import { errorMessageKey } from '../../src/renderer/composables/useNotify'

describe('errorMessageKey', () => {
  it('maps a duplicate license plate to its own message', () => {
    const error = new Error(
      "Error invoking remote method 'vehicles:create': Error: License plate AA123BB is already registered"
    )
    expect(errorMessageKey(error)).toBe('vehicle.messages.duplicatePlate')
  })

  it('maps a vehicle with work orders to its own message', () => {
    expect(errorMessageKey('Error: Cannot delete vehicle with existing work orders')).toBe(
      'vehicle.messages.cannotDeleteWithWorkOrders'
    )
  })

  it('maps billing guard codes from the repositories', () => {
    expect(errorMessageKey('Error: CUSTOMER_HAS_HISTORY')).toBe('customer.messages.deleteBlocked')
    expect(errorMessageKey('Error: TOTAL_BELOW_PAID')).toBe('workOrder.view.totalBelowPaid')
    expect(errorMessageKey('Error: WORK_ORDER_PAID_LOCKED')).toBe('workOrder.view.paidLocked')
    expect(errorMessageKey('Error: Cannot edit line items on a paid work order')).toBe('workOrder.view.paidLocked')
  })

  it('maps quote validation codes', () => {
    expect(errorMessageKey('Error: QUOTE_EMPTY')).toBe('quote.validation.empty')
    expect(errorMessageKey('Error: LINE_ITEM_DESCRIPTION_REQUIRED')).toBe('lineItem.descriptionRequired')
  })

  it('falls back to the generic error', () => {
    expect(errorMessageKey(new Error('SQLITE_BUSY'))).toBe('app.error')
    expect(errorMessageKey(undefined)).toBe('app.error')
  })
})
