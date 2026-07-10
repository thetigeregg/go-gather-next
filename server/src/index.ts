import { buildApp } from './api.js';
import { initSchema } from './db.js';

const PORT = 3000;

initSchema();

const app = buildApp();

app
  .listen({ port: PORT, host: '127.0.0.1' })
  .then(() => {
    console.log(`go-gather API listening on http://localhost:${PORT}`);
  })
  .catch(err => {
    app.log.error(err);
    process.exitCode = 1;
  });
