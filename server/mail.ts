import { createTransport } from 'nodemailer'
import type { Config } from './config.js'

export function mailTransport({ smtp, secure }: Config) {
  return smtp
    ? createTransport({
        host: smtp.host,
        port: smtp.port,
        auth: smtp.auth,
        secure: smtp.port === 465,
        requireTLS: secure,
        connectionTimeout: 10000,
        socketTimeout: 20000,
        disableFileAccess: true,
        disableUrlAccess: true,
      })
    : null
}
