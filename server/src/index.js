import { config } from './config/env.js';
import app from './app.js';

app.listen(config.port, (err) => {
  if (err) {
    console.error(`Could not start the API on port ${config.port}:`, err.message);
    process.exit(1);
  }
  console.log(`TableGuard API listening on http://localhost:${config.port}`);
});
