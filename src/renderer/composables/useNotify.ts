import { useMessage } from 'naive-ui'
import { useI18n } from 'vue-i18n'

// Repository errors reach the renderer as text inside the IPC error message.
// Each known fragment maps to a translated explanation; anything else falls
// back to the generic error.
const KNOWN_ERRORS: Array<{ match: string; key: string }> = [
  { match: 'is already registered', key: 'vehicle.messages.duplicatePlate' },
  { match: 'QUOTE_EMPTY', key: 'quote.validation.empty' },
  { match: 'LINE_ITEM_DESCRIPTION_REQUIRED', key: 'lineItem.descriptionRequired' },
  { match: 'CUSTOMER_HAS_HISTORY', key: 'customer.messages.deleteBlocked' },
  { match: 'TOTAL_BELOW_PAID', key: 'workOrder.view.totalBelowPaid' },
  { match: 'WORK_ORDER_PAID_LOCKED', key: 'workOrder.view.paidLocked' },
  { match: 'paid work order', key: 'workOrder.view.paidLocked' },
  { match: 'Cannot delete vehicle with existing work orders', key: 'vehicle.messages.cannotDeleteWithWorkOrders' }
]

const DURATION_MS = 5000

export interface Notify {
  error: (error?: unknown) => void
  errorText: (text: string) => void
  success: (text: string) => void
}

export function errorMessageKey(error: unknown): string {
  const text = error instanceof Error ? error.message : String(error ?? '')
  return KNOWN_ERRORS.find((known) => text.includes(known.match))?.key ?? 'app.error'
}

export function useNotify(): Notify {
  const message = useMessage()
  const { t } = useI18n()

  return {
    error: (error?: unknown): void => {
      message.error(t(errorMessageKey(error)), { duration: DURATION_MS, closable: true })
    },
    errorText: (text: string): void => {
      message.error(text, { duration: DURATION_MS, closable: true })
    },
    success: (text: string): void => {
      message.success(text)
    }
  }
}
