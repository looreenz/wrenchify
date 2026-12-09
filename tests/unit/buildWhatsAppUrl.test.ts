import { describe, expect, it } from 'vitest'
import { buildWhatsAppUrl } from '../../src/shared/buildWhatsAppUrl'

describe('buildWhatsAppUrl', () => {
  it.each([
    ['+39 333 123-4567', '393331234567'],
    ['0034 (612) 345.678', '34612345678']
  ])('opens the chat for international number %s', (phone, digits) => {
    expect(buildWhatsAppUrl(phone, 'Ciao')).toBe(`https://wa.me/${digits}?text=Ciao`)
  })

  it.each([null, undefined, '', '333 1234567', '+39 abc', '+39 333 1234567 / 333 7654321'])(
    'lets the user choose the chat when the phone is %s',
    (phone) => {
      expect(buildWhatsAppUrl(phone, 'Ciao')).toBe('https://wa.me/?text=Ciao')
    }
  )

  it('preserves special characters and line breaks in the message', () => {
    const message = 'Olio & filtro #1\nTotale: 50,00 € + 10%'
    expect(new URL(buildWhatsAppUrl(null, message)).searchParams.get('text')).toBe(message)
  })
})
