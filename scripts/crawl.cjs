// EXPLORE=1 opens the no-login version instead.
// Opens every screen at desktop, tablet and phone width. Fails on console errors, horizontal overflow, empty or "not found" pages.
const { chromium } = require('playwright'), fs = require('fs'), path = require('path')
const LOGINS = JSON.parse(fs.readFileSync(path.join(__dirname, '../demo-logins.json'), 'utf8')), WHO = { admin: ['admin@saathi.example', 'U01'], ther: ['ananya.kulkarni@saathi.example', 'U02'], mgr: ['manager@saathi.example', 'U12'], desk: ['frontdesk@saathi.example', 'U13'], hr: ['hr@saathi.example', 'U14'] }
const BASE = process.env.BASE ?? 'http://localhost:4173', OUT = process.env.OUT, EXPLORE = !!process.env.EXPLORE
const HR = 'dashboard attendance messages messages--R1 users profile profile-edit profile--U02 profile-edit--U02 therapists notifications'.split(' ')
const ADMIN = 'dashboard family-report--C033--1--2026-12-15 family-report--C033--2--2026-12-15 family-report--C033--3--2026-12-15 family-report--C019--3--2026-12-15 family-report centre-overview calendar calendar--therapists calendar--day calendar--month calendar--year attendance attendance--staff attendance--mine messages messages--R1 messages--C005 therapist--T01--children permissions--U12 notifications children child-new child--C001 child--C001--goals child--C001--progress child--C001--sessions child--C001--reports child--C001--assessments child--C001--documents child-edit--C001 child-history--C001 child-team--C001 child-attendance--C001 child-documents--C001 therapists therapist-new therapist--T01 workload permissions assessments assessment-library assessment-builder--new sessions progress progress--C001 progress-daily--C001 progress-weekly--C001 progress-monthly--C001 progress-quarterly--C001 goals reports report-new report-new--C001--quarterly report-approval report-history exports centre-profile services session-settings users report-templates notification-settings security account screens profile profile--U02 profile-edit--U05 profile-edit therapist--T04--progress onboarding'.split(' ')
const THER = 'my-dashboard attendance attendance--children messages messages--R1 messages--C005 family-report my-children my-schedule sessions sessions--pending progress goals reports report-history report-approval report-new notifications assessments account profile profile-edit child--C005 child--C005--goals child--C005--reports child--C006 parent-view--C005'.split(' ')
const PUB = ['login', 'forgot-password', 'activate'], MGR = 'dashboard attendance attendance--staff messages messages--C005 calendar--year centre-overview calendar calendar--therapists children child--C001 child-team--C001 therapists therapist--T01--children workload permissions users reports report-history report-approval profile profile--U05 profile-edit--U09 therapist--T01--progress reset-password'.split(' '), DESK = 'attendance attendance--children messages messages--R1 calendar--year calendar calendar--therapists children child--C001 child--C001--sessions child-attendance--C001 therapists notifications profile profile-edit therapist--T01'.split(' ')
;(async () => {
  const b = await chromium.launch(), bad = [], sizes = [['d', 1440, 900], ['t', 820, 1100], ['m', 390, 844]]
  const run = async (who, routes, [sz, w, h]) => {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, reducedMotion: 'reduce' }), p = await ctx.newPage(); let cur = ''
    p.on('console', m => m.type() === 'error' && bad.push(`${who} ${sz} ${cur}: ${m.text().slice(0, 200)}`)); p.on('pageerror', e => bad.push(`${who} ${sz} ${cur}: ${e.message.slice(0, 200)}`))
    await p.goto(BASE + (EXPLORE ? '/explore/' : '/#login')); await p.waitForTimeout(400)
    if (EXPLORE) { await p.getByLabel('View as').selectOption(WHO[who][1]); await p.waitForTimeout(400); routes = [...routes, 'plans', 'plans--child'] }
    if (who !== 'pub') { if (!EXPLORE) { await p.getByLabel('Email').first().fill(WHO[who][0]); await p.locator('input[type=password]').fill(LOGINS[WHO[who][1]]); await p.locator('button[type=submit]').click(); await p.waitForTimeout(1300)
      if (await p.locator('input[type=password]').count()) bad.push(`${who} could not sign in`) }
      // Find real record ids on the list pages, so screens that need one are opened too.
      const pick = async (page, re) => { await p.evaluate(h => { location.hash = h }, page); await p.waitForTimeout(500); return (await p.$$eval('main a', a => a.map(x => (x.getAttribute('href') || '').slice(1)))).filter(x => re.test(x)) }
      if (who !== 'desk' && who !== 'hr') { const s = (await pick('sessions', /^session/))[0]?.split('--')[1], one = l => [...new Map(l.map(x => [x.split('--')[0], x])).values()]
        routes = [...new Set([...routes, ...one(await pick('assessments', /^assessment-/)), ...(await pick('reports', /^report--/)).slice(0, 2), ...(who === 'ther' && s ? ['session', 'session-notes', 'session-goals', 'session-review'].map(x => `${x}--${s}`) : [])])] } }
    for (const r of routes) { cur = r; await p.evaluate(h => { location.hash = h }, r); await p.waitForTimeout(260)
      const s = await p.evaluate(() => { const t = document.querySelector('main')?.innerText ?? document.body.innerText, W = innerWidth, off = [...document.querySelectorAll('main *')].filter(e => { const b = e.getBoundingClientRect(); return b.width && b.right > W + 1 && !e.closest('.scroll,[class*=overflow]') }).slice(0, 2).map(e => e.className?.toString().slice(0, 60)); return { over: document.documentElement.scrollWidth > W + 1 || [...document.querySelectorAll('main')].some(m => m.scrollWidth > m.clientWidth + 1), off, len: t.length, t: t.slice(0, 300) } })
      if (s.over || s.off.length) bad.push(`${who} ${sz} ${r}: overflow ${s.off.join(' | ')}`); if (s.len < 60 || /Something went wrong|does not lead anywhere|could not be found/i.test(s.t)) bad.push(`${who} ${sz} ${r}: ${s.t.slice(0, 80)}`)
      if (OUT) await p.screenshot({ path: path.join(OUT, `${who}-${sz}-${r}.png`), fullPage: false }) }
    console.log(who, sz, routes.length, 'screens'); await ctx.close()
  }
  if (OUT) fs.mkdirSync(OUT, { recursive: true })
  const jobs = [['admin', ADMIN], ['ther', THER], ['mgr', MGR], ['desk', DESK], ['hr', HR], ...(EXPLORE ? [] : [['pub', PUB]])].flatMap(([w, r]) => sizes.map(s => () => run(w, r, s)))
  await Promise.all([0, 1, 2].map(async () => { while (jobs.length) await jobs.shift()() }))
  await b.close(); console.log(bad.length ? [...new Set(bad)].join('\n') : 'No problems'); process.exit(bad.length ? 1 : 0)
})()
