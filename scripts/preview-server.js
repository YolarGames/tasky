const http = require('http');
const fs = require('fs');
const path = require('path');
const { exec } = require('child_process');

const PORT = 5173;
const PROJECT_ROOT = path.resolve(__dirname, '..');
const SERVED_FOLDERS = ['src', 'build'];
const ENTRY_PAGE = '/src/index.html';
const CONTENT_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.png': 'image/png',
  '.svg': 'image/svg+xml',
};
const OPEN_COMMANDS = { win32: 'start ""', darwin: 'open' };

function resolveServedFile(requestUrl) {
  const requestPath = decodeURIComponent(new URL(requestUrl, 'http://localhost').pathname);
  const filePath = path.join(PROJECT_ROOT, requestPath === '/' ? ENTRY_PAGE : requestPath);
  const isInsideServedFolder = SERVED_FOLDERS.some((folder) => filePath.startsWith(path.join(PROJECT_ROOT, folder) + path.sep));
  return isInsideServedFolder ? filePath : null;
}

const server = http.createServer((request, response) => {
  const filePath = resolveServedFile(request.url);
  if (!filePath || !fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    response.writeHead(404);
    response.end('Not found');
    return;
  }
  response.writeHead(200, { 'Content-Type': CONTENT_TYPES[path.extname(filePath)] ?? 'application/octet-stream' });
  fs.createReadStream(filePath).pipe(response);
});

server.listen(PORT, 'localhost', () => {
  const pageUrl = `http://localhost:${PORT}${ENTRY_PAGE}`;
  console.log(`Previewing tasky at ${pageUrl} (Ctrl+C to stop)`);
  exec(`${OPEN_COMMANDS[process.platform] ?? 'xdg-open'} ${pageUrl}`);
});
