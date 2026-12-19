const messages = {
  'verify-email': {
    subject: 'Welcome to Globemory — confirm your email',
    preheader: 'Confirm your email to start your private travel atlas.',
    title: 'Your world starts',
    accent: 'here.',
    body: 'Welcome to Globemory. Confirm your email to activate your account, then sign in to your private travel atlas.',
    action: 'Confirm my email',
    duration: '1 hour',
    security: 'If you didn’t create a Globemory account, you can ignore this email.',
  },
  'reset-password': {
    subject: 'Reset your Globemory password',
    preheader: 'Choose a new password to return to your private atlas.',
    title: 'Let’s get you',
    accent: 'back.',
    body: 'We received a request to reset your password. Choose a new one to get back to your travel memories.',
    action: 'Reset my password',
    duration: '30 minutes',
    security: 'If you didn’t request a reset, ignore this email. Your password will stay the same.',
  },
}

const polish: typeof messages = {
  'verify-email': {
    subject: 'Witaj w Globemory — potwierdź adres e-mail',
    preheader: 'Potwierdź adres e-mail, aby rozpocząć tworzenie własnego atlasu podróży.',
    title: 'Twój świat zaczyna się',
    accent: 'tutaj.',
    body: 'Witaj w Globemory! Potwierdź adres e-mail, aby aktywować konto. Następnie zaloguj się i zacznij tworzyć swój prywatny atlas podróży.',
    action: 'Potwierdź adres e-mail',
    duration: '1 godzinę',
    security: 'Jeśli to nie Ty zakładasz konto w Globemory, zignoruj tę wiadomość.',
  },
  'reset-password': {
    subject: 'Zmień hasło do Globemory',
    preheader: 'Wybierz nowe hasło, aby wrócić do swojego atlasu.',
    title: 'Wróć do swoich',
    accent: 'wspomnień.',
    body: 'Otrzymaliśmy prośbę o zmianę hasła do Globemory. Ustaw nowe hasło, aby wrócić do swojego atlasu podróży.',
    action: 'Zmień hasło',
    duration: '30 minut',
    security:
      'Jeśli to nie Ty prosisz o zmianę hasła, zignoruj tę wiadomość. Twoje hasło pozostanie bez zmian.',
  },
}
export function mailLanguage(header?: string) {
  const preferences = (header ?? '')
    .toLowerCase()
    .split(',')
    .map((part) => {
      const [tag, quality = '1'] = part.trim().split(/\s*;\s*q=/)
      return { lang: tag.split('-')[0], weight: Number(quality) }
    })
    .filter(({ lang, weight }) => (lang === 'en' || lang === 'pl') && weight > 0 && weight <= 1)
  return preferences.sort((a, b) => b.weight - a.weight)[0]?.lang === 'pl' ? 'pl' : 'en'
}

export function emailTemplate(
  origin: string,
  path: keyof typeof messages,
  token: string,
  lang: 'pl' | 'en' = 'en',
) {
  const pl = lang === 'pl'
  const m = (pl ? polish : messages)[path]
  const motto = pl ? 'Każda podróż zostawia ślad.' : 'Every journey leaves a trace.'
  const link = origin + '/' + path + '#' + encodeURIComponent(token)
  const expires = pl
    ? 'Link jest ważny przez ' + m.duration + '.'
    : 'This link expires in ' + m.duration + '.'
  const text = [
    m.subject,
    m.body,
    m.action + ': ' + link,
    expires,
    m.security,
    'Globemory · ' + motto,
  ].join('\n\n')
  const html = `<!doctype html>
<html lang="${lang}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${m.subject}</title>
<style>
@media(max-width:480px){.frame{padding:10px!important}.copy{padding:0 20px 24px!important}h1{font-size:32px!important;line-height:38px!important}}
@media(prefers-color-scheme:dark){.frame{background:#122c25!important}.card,.copy{background:#203e34!important;color:#fffefa!important}.muted{color:#d6e0d9!important}.accent{color:#ffc49c!important}.cta{background:#faf4e5!important;color:#17382e!important}}
</style></head>
<body style="margin:0;background:#f9f8f2">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all">${m.preheader}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr>
<td class="frame" align="center" style="padding:32px 12px;background:#f9f8f2">
<!--[if mso]><table role="presentation" width="560"><tr><td><![endif]-->
<table role="presentation" class="card" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background:#fffefa;color:#203e34;border:1px solid #e3e1d6;border-radius:20px">
<tr><td align="center" style="padding:28px 0 6px;font:bold 24px Georgia,serif;letter-spacing:-1px"><img width="32" height="32" src="${origin}/mail/mark.png" alt="" style="vertical-align:middle;border-radius:50%;background:#fffefa"> Globemory</td></tr>
<tr><td align="center" style="padding:8px 0 18px"><img width="500" alt="" src="${origin}/mail/flight.jpg" style="display:block;width:100%;max-width:500px;height:auto;border-radius:16px"></td></tr>
<tr><td class="copy" align="center" style="padding:0 42px 32px;font:16px/25px Arial,Helvetica,sans-serif">
<h1 style="margin:0 0 14px;font:normal 40px/46px Georgia,serif;letter-spacing:-1.3px">${m.title} <em class="accent" style="color:#ac552f">${m.accent}</em></h1>
<p style="margin:0 0 22px">${m.body}</p>
<table role="presentation" cellspacing="0" cellpadding="0"><tr><td class="cta" align="center" style="border-radius:30px;background:#203e34;mso-padding-alt:17px 26px"><a class="cta" href="${link}" style="display:inline-block;padding:16px 26px;font:bold 16px/20px Arial,sans-serif;color:#fffefa;text-decoration:none">${m.action} &nbsp;→</a></td></tr></table>
<p class="muted" style="margin:14px 0 24px;font-size:14px;color:#52675e">${expires}</p>
<div class="muted" style="padding-top:18px;border-top:1px solid #deddd3;color:#52675e;font-size:13px;line-height:20px">
${pl ? 'Masz problem?' : 'Having trouble?'} <a class="accent" style="color:#994522" href="${link}">${pl ? 'Otwórz link w przeglądarce' : 'Open the link in your browser'}</a>
<p style="margin:10px 0 0">${m.security}</p></div>
</td></tr></table>
<!--[if mso]></td></tr></table><![endif]-->
<p class="muted" style="margin:24px 0 10px;color:#52675e;font:italic 16px Georgia,serif">${motto}</p>
<a class="muted" style="color:#52675e;font:12px Arial,sans-serif;letter-spacing:1px;text-decoration:none" href="${origin}">globemory.com</a>
</td></tr></table></body></html>`
  return { subject: m.subject, text, html }
}
