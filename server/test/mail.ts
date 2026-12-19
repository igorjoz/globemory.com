const mail = 'http://127.0.0.1:18025/api/v1'
const since = Date.now() - 1000
const seen = new Set<string>()
export async function link(email: string, reset = false, pl = false) {
  for (let attempt = 0; attempt < 50; attempt++) {
    const data = (await (
      await fetch(mail + '/search?query=' + encodeURIComponent('to:' + email))
    ).json()) as { messages: { ID: string; Subject: string; Created: string }[] }
    const message = data.messages.find(
      (m) =>
        Date.parse(m.Created) > since &&
        !seen.has(m.ID) &&
        m.Subject.startsWith(pl ? (reset ? 'Zmień' : 'Witaj') : reset ? 'Reset' : 'Welcome'),
    )
    if (message) {
      const { Text, HTML } = (await (await fetch(mail + '/message/' + message.ID)).json()) as {
        Text: string
        HTML: string
      }
      const link = Text.match(/http:\/\/127\.0\.0\.1:4173\/\S+/)?.[0]
      if (!link || !HTML.includes('href="' + link + '"')) throw Error('Missing matching HTML link')
      seen.add(message.ID)
      return link
    }
    await new Promise((resolve) => setTimeout(resolve, 100))
  }
  throw Error('Mailpit message missing')
}
