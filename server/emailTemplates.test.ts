import { it, expect } from 'vitest'
import { emailTemplate, mailLanguage } from './emailTemplates.js'
for (const path of ['verify-email', 'reset-password'] as const) {
  it('renders matching text and HTML for ' + path, () => {
    const origin = 'https://globemory.com'
    const { html, text } = emailTemplate(origin, path, 'sample-token&"')
    const link = origin + '/' + path + '#sample-token%26%22'
    expect(html.split('href="' + link + '"')).toHaveLength(3)
    expect(text).toContain(link)
    for (const version of [html, text])
      expect(version).toContain(path === 'verify-email' ? '1 hour' : '30 minutes')
    expect(html).not.toContain('sample-token&')
    expect(html).toContain('src="https://globemory.com/mail/flight.jpg"')
  })
}

it('resolves supported languages by priority and defaults to English', () => {
  expect(mailLanguage('fr, pl-PL;q=0.9, en;q=0.4')).toBe('pl')
  expect(mailLanguage('pl;q=0.2, en-US')).toBe('en')
  expect(mailLanguage('de,pl;q=0')).toBe('en')
  expect(mailLanguage()).toBe('en')
})
for (const path of ['verify-email', 'reset-password'] as const) {
  it('localizes both formats of ' + path, () => {
    const { subject, text, html } = emailTemplate('https://globemory.com', path, 'a&b', 'pl')
    expect(html).toContain('lang="pl"')
    for (const version of [html, text]) {
      expect(version).toContain(subject)
      expect(version).toContain(path + '#a%26b')
      expect(version).toContain(path === 'verify-email' ? '1 godzinę' : '30 minut')
      expect(version).toContain('Każda podróż zostawia ślad.')
    }
  })
}
