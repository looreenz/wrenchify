/**
 * Build a WhatsApp link with a prefilled message.
 *
 * Only numbers with an explicit international prefix (+ or 00) open a specific
 * chat. Otherwise the user picks the chat, as guessing the country could send
 * the quote to the wrong person.
 */
export function buildWhatsAppUrl(phone: string | null | undefined, message: string): string {
  const compact = (phone ?? '').replace(/[\s().-]/g, '')
  const digits = /^(?:\+|00)([1-9]\d{6,14})$/.exec(compact)?.[1] ?? ''
  return `https://wa.me/${digits}?text=${encodeURIComponent(message)}`
}
