import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { createServer } from './server.js';
import { createApi } from './config/api.factory.js';

void serveStdio(() => createServer(createApi({ contentRead: true, contentWrite: true, marketRead: true })));
