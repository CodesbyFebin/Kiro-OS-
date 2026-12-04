import Fastify from 'fastify';
import { loadConfig } from './config';
const config = loadConfig();
const app = Fastify({ logger: { level: config.logLevel } });
app.get('/health', async () => ({ status: 'scaffold', product: 'kiro-os', executionEnabled: false }));
app.get('/capabilities', async () => ({ runtime: 'unavailable', reason: 'No runtime adapter is implemented in baseline v1.0' }));
await app.listen({ host: config.host, port: config.port });
