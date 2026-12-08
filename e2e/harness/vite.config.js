import { defineConfig } from 'vite';

// Test-only endpoint for "the network came back" scenarios. Each test uses its own id so
// the three browser projects can run in parallel against one server.
//   /flaky-<id>.webm   404 until /__flaky/<id>/up is requested, then serves flower.webm
function flakyMedia() {
  const up = new Set();
  return {
    name: 'kanoza-flaky-media',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const control = /^\/__flaky\/([\w-]+)\/(up|down)$/.exec(req.url ?? '');
        if (control) {
          if (control[2] === 'up') up.add(control[1]); else up.delete(control[1]);
          res.statusCode = 204; res.end(); return;
        }
        const media = /^\/flaky-([\w-]+)\.webm(\?.*)?$/.exec(req.url ?? '');
        if (media) {
          if (!up.has(media[1])) { res.statusCode = 404; res.end('not available'); return; }
          req.url = '/flower.webm';
        }
        next();
      });
    },
  };
}

export default defineConfig({ plugins: [flakyMedia()] });
