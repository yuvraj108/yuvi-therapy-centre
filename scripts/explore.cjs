// Writes the no-login version next to a built page: the same file with one meta tag and its own title.
const fs = require('fs'), path = require('path'), [from, to] = process.argv.slice(2)
const html = fs.readFileSync(from, 'utf8'), out = html.replace('<meta charset="UTF-8" />', '<meta charset="UTF-8" />\n    <meta name="yuvi-mode" content="explore" />').replace('<title>YUVi therapy centre</title>', '<title>YUVi therapy centre: explore</title>').replace('An administrator or therapist signs in with a demo account, manages', 'Open it without a sign-in and look around as an administrator or therapist. Manage')
if (!out.includes('content="explore"') || !out.includes(': explore</title>')) throw new Error('The page has changed. The explore version was not written.')
fs.mkdirSync(path.dirname(to), { recursive: true }); fs.writeFileSync(to, out)
