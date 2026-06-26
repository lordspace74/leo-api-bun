import { createApp } from './app'
import { env } from './config/env'
import { createContainer } from './container'

const app = createApp(createContainer()).listen(env.port)

console.log(
  `🦊 leo-api-bun running at http://${app.server?.hostname}:${app.server?.port}`,
)

export { app }
