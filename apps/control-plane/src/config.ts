export interface Config { readonly host: string; readonly port: number; readonly logLevel: string; }
export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const port = Number(env.PORT ?? '3001');
  if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error('PORT must be an integer from 1 to 65535');
  return { host: env.HOST ?? '127.0.0.1', port, logLevel: env.LOG_LEVEL ?? 'info' };
}
