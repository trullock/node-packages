// Serves the test app, with no build step. Every path other than the source files gets the same page, as with any single
// page app. Run directly (npm run test:app) to try things by hand.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const roots = {
	// SRC is for trying the tests on another copy of the source
	'/_page-manager/': path.resolve(process.env.SRC || path.join(here, '../../src')),
	'/_router/': path.dirname(createRequire(import.meta.url).resolve('@trullock/router')),
	'/_app/': path.resolve(here, 'app')
};

export function startServer(port)
{
	let server = http.createServer((req, res) => {
		let pathname = new URL(req.url, 'http://localhost').pathname;

		// makes the browser discard pages in its back/forward cache, but not its session storage
		if (pathname == '/_clear-cache')
		{
			res.writeHead(200, { 'Clear-Site-Data': '"cache"' }).end();
			return;
		}

		let root = Object.keys(roots).find(r => pathname.startsWith(r));
		let file = root ? path.join(roots[root], pathname.slice(root.length)) : path.join(here, 'app/index.html');

		if (root && !file.startsWith(roots[root] + path.sep) || !fs.existsSync(file))
		{
			res.writeHead(404).end();
			return;
		}

		res.writeHead(200, { 'Content-Type': file.endsWith('.js') ? 'text/javascript' : 'text/html; charset=utf-8' });
		res.end(fs.readFileSync(file));
	});

	return new Promise((resolve, reject) => {
		server.on('error', reject);
		server.listen(port, 'localhost', () => resolve(server));
	});
}

if (process.argv[1] === fileURLToPath(import.meta.url))
{
	let port = Number(process.env.PORT || 4571);
	await startServer(port);
	console.log(`Test app: http://localhost:${port}/a\nInstructions: tests/browser/MANUAL.md`);
}
