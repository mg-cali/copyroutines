// Dependency-free static shutdown build. Never import the former application.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const output = fileURLToPath(new URL('../closure-public', import.meta.url));
fs.mkdirSync(output, { recursive: true });
// Refuse stale extra output instead of publishing unexpected files.
for (const file of fs.readdirSync(output)) {
  if (!['index.html', 'robots.txt'].includes(file)) throw new Error('Unexpected closure output: ' + file);
}
fs.writeFileSync(path.join(output, 'index.html'), `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>CopyRoutines has closed</title>
<style>
html { color-scheme: light; background: #f7f8fa; color: #17202d; font-family: system-ui, sans-serif; }
body { margin: 0; min-height: 100svh; display: grid; place-items: center; }
main { box-sizing: border-box; width: 100%; max-width: 42rem; padding: 3rem 1.5rem; }
p { color: #536174; line-height: 1.6; }
.brand { color: #536174; font-size: .875rem; font-weight: 600; letter-spacing: .04em; }
h1 { font-size: clamp(2rem, 6vw, 3rem); line-height: 1.15; letter-spacing: -.04em; }
</style>
</head>
<body><main><p class="brand">CopyRoutines</p><h1>CopyRoutines has closed.</h1><p>Thank you for your interest.</p></main></body>
</html>
`);
// Crawlers must be allowed to see the noindex response and retired URL statuses.
fs.writeFileSync(path.join(output, 'robots.txt'), 'User-agent: *\nAllow: /\n');
console.log('Built static closure: index.html and robots.txt; no functions or application assets.');
