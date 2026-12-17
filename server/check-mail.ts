import { configuration } from './config.js'
import { mailTransport } from './mail.js'

const transport = mailTransport(configuration(process.env))
if (!transport) throw Error('Configure TESTER_EMAILS before checking SMTP')
try {
  await transport.verify()
  console.log('SMTP accepted the connection and credentials. No email was sent.')
} catch {
  console.error('SMTP check failed. Verify the host, TLS port and credentials.')
  process.exitCode = 1
} finally {
  transport.close()
}
