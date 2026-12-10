import { useDialog } from 'naive-ui'
import { useI18n } from 'vue-i18n'

export interface ConfirmOptions {
  title?: string
  positiveText?: string
  danger?: boolean
}

export type Confirm = (content: string, options?: ConfirmOptions) => Promise<boolean>

// In-app replacement for window.confirm: resolves true only when the user
// presses the positive button; closing, Esc or the mask resolve false.
export function useConfirm(): Confirm {
  const dialog = useDialog()
  const { t } = useI18n()

  return (content: string, options: ConfirmOptions = {}): Promise<boolean> =>
    new Promise<boolean>((resolve) => {
      let settled = false
      const settle = (value: boolean): void => {
        if (settled) return
        settled = true
        resolve(value)
      }
      const danger = options.danger ?? true
      dialog[danger ? 'warning' : 'info']({
        title: options.title ?? t('app.confirm'),
        content,
        positiveText: options.positiveText ?? (danger ? t('app.delete') : t('app.confirm')),
        negativeText: t('app.cancel'),
        maskClosable: true,
        onPositiveClick: () => settle(true),
        onNegativeClick: () => settle(false),
        onClose: () => settle(false),
        onMaskClick: () => settle(false),
        onAfterLeave: () => settle(false)
      })
    })
}
