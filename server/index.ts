import { createApp } from './app.js'
import { configuration } from './config.js'
const config = configuration(process.env)
const app = await createApp(config)
await app.listen({ port: config.port, host: config.secure ? '0.0.0.0' : '127.0.0.1' })
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => void app.close())
