import { serve } from "bun";
import { beforeAll, afterAll } from "bun:test";
import * as ServerSettings from '../server.js';
import { setupDatabase } from './util';

let Server: ReturnType<typeof serve> | null = null;

beforeAll(async () => {
  await setupDatabase();
  try {
    Server = serve(ServerSettings.default);
  } catch (err: any) {
    if (err?.code === 'EADDRINUSE') {
      // Server is already running (e.g. in Docker dev environment); tests will
      // connect to the existing instance on port 8080.
      Server = null;
    } else {
      throw err;
    }
  }
});

afterAll(() => {
  Server?.stop();
});
