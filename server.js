// Startup file for cPanel "Setup Node.js App" (Passenger). Also works with `node server.js`.
const http = require('node:http');
const path = require('node:path');
const next = require('next');

const port = parseInt(process.env.PORT || '3000', 10);
const app = next({ dev: false, dir: path.resolve(__dirname), hostname: '127.0.0.1', port });
const handle = app.getRequestHandler();

app
  .prepare()
  .then(() => {
    http
      .createServer((req, res) => handle(req, res))
      .listen(port, () => console.log(`Nyoto ready on port ${port}`));
  })
  .catch((err) => {
    console.error('Failed to start:', err);
    process.exit(1);
  });
