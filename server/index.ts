import { createApp, initializeApp } from "./app";
import { pool } from "./db";
import { serveStatic } from "./static";

const { app, httpServer } = createApp();

let markReady!: () => void;
let markFailed!: (err: unknown) => void;
const readyPromise = new Promise<void>((resolve, reject) => {
  markReady = resolve;
  markFailed = reject;
});

app.use(async (_req, _res, next) => {
  try {
    await readyPromise;
    next();
  } catch (err) {
    next(err);
  }
});

const port = parseInt(process.env.PORT || "3000", 10);
httpServer.listen(port, "0.0.0.0", () => {
  console.log(`[express] serving on port ${port}`);
});

(async () => {
  await initializeApp(app, httpServer);

  // Set up Vite in development and serve the compiled client in production.
  if (process.env.NODE_ENV === "production") {
    serveStatic(app);
  } else {
    const { setupVite } = await import("./vite");
    await setupVite(httpServer, app);
  }

  markReady();

  let shuttingDown = false;
  const shutdown = () => {
    if (shuttingDown) return;
    shuttingDown = true;
    const forceExit = setTimeout(() => process.exit(1), 5000);
    forceExit.unref();
    httpServer.close(async () => {
      try {
        await pool.end();
      } catch (error) {
        console.error("[db] Failed to close database pool cleanly:", error);
      } finally {
        clearTimeout(forceExit);
        process.exit(0);
      }
    });
  };
  process.on("SIGTERM", shutdown);
  process.on("SIGINT", shutdown);
})().catch((error) => {
  markFailed(error);
  console.error("Failed to start server:", error);
  process.exit(1);
});