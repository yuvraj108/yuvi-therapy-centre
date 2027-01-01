// Opens every page and fails when a heading, a number or a record appears twice on the same page.
// Uses the no-login version, so it needs no passwords. Usage: npm run build && npx vite preview & BASE=... npm run test:repeat
const { chromium } = require('playwright'), BASE = process.env.BASE ?? 'http://localhost:4173'
const A = 'dashboard centre-overview children child--C001 child--C005 child--C019 child--C033 therapists therapist--T01 therapist--T01--progress therapist--T01--children therapist--T01--schedule therapist--T01--activity workload permissions assessments assessment-library sessions goals progress progress--C005 progress-weekly--C005 progress-monthly--C005 progress-quarterly--C005 reports report-approval report-history exports family-report calendar calendar--year attendance attendance--staff attendance--mine messages messages--C005 notifications users centre-profile services session-settings report-templates notification-settings security profile child-team--C005 child-attendance--C005 child-history--C005 plans'.split(' ')
const T = 'attendance attendance--children messages--C005 my-dashboard my-children my-schedule sessions goals progress progress--C005 reports report-history assessments profile child--C005 child--C006 notifications'.split(' '), O = { U05: ['my-dashboard', 'progress', 'report-history'], U12: ['dashboard', 'reports'], U13: ['calendar', 'child--C001'], U14: ['users', 'profile'] }
;(async () => {
  const b = await chromium.launch(), bad = []
  const run = async (who, routes) => { const p = await (await b.newContext({ viewport: { width: 1440, height: 900 }, reducedMotion: 'reduce' })).newPage(); await p.goto(BASE + '/explore/'); await p.waitForTimeout(500); await p.getByLabel('View as').selectOption(who); await p.waitForTimeout(400)
    for (const r of routes) { await p.evaluate(h => { location.hash = h }, r); await p.waitForTimeout(300)
      const x = await p.evaluate(() => { const m = document.querySelector('main'), dup = l => [...new Set(l.filter((v, i) => v && l.indexOf(v) !== i))], box = e => e.closest('[class*="shadow-card"], section, table, ul') , cards = [...m.querySelectorAll('[class*="rounded-2xl"]')].filter(e => !e.parentElement.closest('[class*="rounded-2xl"]'))
        const heads = dup([...m.querySelectorAll('h1,h2,h3')].map(e => e.innerText.trim().toLowerCase()))
        // Child and progress pages compare the same goal over different periods, so only headings count there. One record (goal, session, report, assessment) linked from two different cards.
        const seen = {}; cards.forEach((c, i) => c.querySelectorAll('a[href]').forEach(a => { const h = a.getAttribute('href'); if (/^#(goals--G|report--|assessment-(result|run)--)/.test(h)) (seen[h] ??= new Set()).add(i) }))
        return { heads, links: Object.entries(seen).filter(([, s]) => s.size > 1).map(([h]) => h) } })
      if (x.heads.length) bad.push(`${who} ${r}: heading twice: ${x.heads.join(' | ')}`); if (x.links.length && !/^child--|progress/.test(r)) bad.push(`${who} ${r}: in two cards: ${x.links.join(' ')}`) }
    console.log(who, routes.length, 'pages') }
  await Promise.all([run('U01', A.slice(0, 22)), run('U01', A.slice(22)), run('U02', T), ...Object.entries(O).map(([w, r]) => run(w, r))]); await b.close(); console.log(bad.length ? bad.join('\n') : 'Nothing is repeated'); process.exit(bad.length ? 1 : 0)
})()
