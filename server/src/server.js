import app from './app.js';
import { env } from './config/env.js';
import { connectDatabase } from './config/db.js';

async function bootstrap() {
  try {
    await connectDatabase();
    app.listen(env.port, () => {
      console.log(`[Server] API listening on http://localhost:${env.port}`);
    });
  } catch (err) {
    console.error('[Server] Failed to start:', err);
    process.exit(1);
  }
}

bootstrap();
