import { it, expect } from 'vitest'
import { emailTemplate } from './emailTemplates.js'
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
