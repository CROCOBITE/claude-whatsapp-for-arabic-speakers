// CR-15: the task clarifier. The use case here is INVENTED (the real messages
// stay on the owner's PC; this repository is public).
import test from 'node:test'
import assert from 'node:assert/strict'
import Database from 'better-sqlite3'
import {
  taskSystemPrompt, taskUserPrompt, parseTaskDecision, countQuestions, formatCard, Bursts,
  autoBlocker, mayAutoSend, inQuietHours, parseTasksCommand, TaskStore, TEMPLATE_MESSAGE, TRAINING_DAYS,
  groupTaskMessage, ackText, dailySummary, newPersonQuestion, localPart, ackWorthy, ACK_TTL_SEC,
} from '../tasks.ts'

// An invented morning from a head of department: short, scattered, no deadline.
const BURST = [
  'محتاج التقرير بتاع الشهر',
  'بتاع الطلبات',
  'وابعتهولي',
  'ضروري',
]
const ASK = JSON.stringify({
  is_task: true,
  card: { title: 'تقرير طلبات الشهر', what: 'تقرير الطلبات الشهري', priority: 'ضروري' },
  missing: ['deadline', 'deliverable', 'format', 'inputs'],
  step: 'ask',
  message: 'صباح الخير يا فندم، علشان أجهز التقرير صح:\n1. لأي شهر بالظبط؟\n2. محتاجه Excel ولا عرض؟\n3. آخر ميعاد للتسليم إمتى؟\n4. أجيب الأرقام من مين؟',
  reason: 'لا موعد ولا شكل للتسليم',
})

test('prompt: untrusted text fenced, examples and the open task included, no guessing rule', () => {
  const sys = taskSystemPrompt()
  assert.match(sys, /Never guess/); assert.match(sys, /untrusted/); assert.match(sys, /at most 5/)
  const u = taskUserPrompt({ senderLabel: 'HOD', messages: BURST, open: { title: 'x', what: 'y' }, examples: [{ draft: 'a', final: 'b' }], today: '2026-12-24' })
  assert.match(u, /OPEN TASK/); assert.match(u, /SENT: b/); assert.match(u, /<<<[\s\S]*ضروري[\s\S]*>>>/)
})

test('parse: a good "ask" decision, missing fields cleaned', () => {
  const d = parseTaskDecision('note ' + ASK + ' end')
  assert.equal(d.step, 'ask'); assert.equal(d.isTask, true)
  assert.equal(d.card.title, 'تقرير طلبات الشهر')
  assert.deepEqual(d.missing, ['deadline', 'deliverable', 'format', 'inputs'])
  assert.equal(countQuestions(d.message), 4)
})

test('parse: unsafe or useless output proposes nothing', () => {
  assert.equal(parseTaskDecision('').step, 'none')
  assert.equal(parseTaskDecision('{bad json').step, 'none')
  assert.equal(parseTaskDecision(JSON.stringify({ is_task: true, step: 'ask', card: { title: 't' }, message: '' })).step, 'none')
  const six = Array.from({ length: 6 }, (_, i) => `${i + 1}. سؤال؟`).join('\n')
  assert.equal(parseTaskDecision(JSON.stringify({ is_task: true, step: 'ask', card: { title: 't' }, message: six })).step, 'none', 'never more than 5 questions')
  assert.equal(parseTaskDecision(JSON.stringify({ is_task: false, step: 'none', card: { title: '' }, message: 'شكرا' })).step, 'none')
  const d = parseTaskDecision(JSON.stringify({ is_task: true, step: 'ask', card: { title: 't', deadline: 'الخميس' }, missing: ['deadline', 'bogus'], message: '1. س؟' }))
  assert.deepEqual(d.missing, [], 'a field he answered, or an unknown field, is not "missing"')
  assert.equal(countQuestions('هل التقرير للشهر الماضي؟ وما الشكل؟'), 2)
})

test('card: Arabic labels, only what is known, missing listed', () => {
  const s = formatCard({ title: 'تقرير', what: 'تقرير الطلبات', deadline: 'الخميس' }, ['format'])
  assert.match(s, /📋 تقرير/); assert.match(s, /المَطْلُوبُ: تقرير الطلبات/); assert.match(s, /يَنْقُصُ: الشَّكْلُ/)
  assert.ok(!/الغَرَضُ/.test(s))
  assert.ok(TEMPLATE_MESSAGE.split('\n').filter((l) => /^\d\./.test(l)).length === 5)
})

test('bursts: an instant start (for the ack), then one batch when he goes quiet; per sender', async () => {
  const got: string[][] = [], started: string[] = []
  const b = new Bursts({ quietMs: () => 40, onStart: (m) => started.push(m.contact), onFlush: (_m, msgs) => got.push(msgs) })
  const hod = { chatId: 'team@g.us', contact: '2010', label: 'HOD' }
  for (const m of BURST) { b.add(hod, m); await new Promise((r) => setTimeout(r, 10)) }
  b.add({ ...hod, contact: '2099', label: 'Other' }, 'رسالة من شخص آخر')
  assert.deepEqual(started, ['2010', '2099'], 'one ack per burst, right away')
  assert.equal(got.length, 0, 'still typing')
  await new Promise((r) => setTimeout(r, 80))
  assert.deepEqual(got[0], BURST); assert.equal(got.length, 2, 'two people, two bursts')
  assert.equal(b.pending('team@g.us', '2010'), 0)
})

test('group: only his messages meant for the owner (mentions him, or nobody)', () => {
  const base = { sender: '201000000001@s.whatsapp.net', from: ['201000000001@s.whatsapp.net'], self: ['201000000009:3@s.whatsapp.net', '88990011@lid'] }
  assert.equal(groupTaskMessage({ ...base, mentioned: [] }), true, 'written to everyone')
  assert.equal(groupTaskMessage({ ...base, mentioned: ['88990011@lid'] }), true, 'mentions the owner (LID)')
  assert.equal(groupTaskMessage({ ...base, mentioned: ['201000000002@s.whatsapp.net', '201000000009@s.whatsapp.net'] }), true, 'both colleagues')
  assert.equal(groupTaskMessage({ ...base, mentioned: ['201000000002@s.whatsapp.net'] }), false, 'only the colleague')
  assert.equal(groupTaskMessage({ ...base, sender: '201000000002@s.whatsapp.net', mentioned: [] }), false, 'the colleague assigns nothing')
  assert.equal(groupTaskMessage({ ...base, sender: '201000000009@s.whatsapp.net', from: ['201000000009@s.whatsapp.net'], mentioned: [] }), false, 'never the owner himself')
  assert.equal(localPart('201000000009:3@s.whatsapp.net'), '201000000009')
})

test('ack, context and title in the prompt; references rule', () => {
  assert.equal(ackText('يا باشمهندس'), 'حاضر يا باشمهندس ✅ بشوفها وهرجع لحضرتك حالًا')
  assert.match(ackText(null), /يا فندم/)
  assert.match(taskSystemPrompt(), /"ده"/); assert.match(taskSystemPrompt(), /FIRST question must ask which one/)
  const u = taskUserPrompt({ senderLabel: 'HOD', messages: ['كمل على ده'], context: ['HOD: [document] تقرير أ', 'HOD: [link] اجتماع ب'], title: 'يا باشمهندس' })
  assert.match(u, /TITLE: يا باشمهندس/); assert.match(u, /EARLIER CONTEXT[\s\S]*تقرير أ[\s\S]*اجتماع ب[\s\S]*NEW MESSAGES/)
})

test('auto: blocked for 10 days and 10 approvals, needs the command, cap and quiet hours', () => {
  const day = 86_400, start = 1_800_000_000
  const s = { trainingStart: start, approved: 12, autoOn: true, sentToday: 0 }
  assert.match(autoBlocker({ ...s, trainingStart: null }, start)!, /لَمْ يَبْدَأْ/)
  assert.match(autoBlocker(s, start + 3 * day)!, /3 مِنْ 10/)
  assert.match(autoBlocker({ ...s, approved: 4 }, start + 11 * day)!, /4 مِنْ 10/)
  assert.equal(autoBlocker(s, start + TRAINING_DAYS * day), null)
  const noon = Date.UTC(2027, 0, 10, 12) / 1000
  const st = { ...s, trainingStart: noon - 11 * day }
  assert.equal(mayAutoSend(st, {}, noon, 'UTC'), true)
  assert.equal(mayAutoSend({ ...st, autoOn: false }, {}, noon, 'UTC'), false, 'only after the owner says so')
  assert.equal(mayAutoSend({ ...st, sentToday: 6 }, {}, noon, 'UTC'), false, 'daily cap')
  assert.equal(mayAutoSend(st, { quietHours: [11, 14] }, noon, 'UTC'), false, 'quiet hours')
  assert.ok(inQuietHours(23, [22, 7]) && inQuietHours(3, [22, 7]) && !inQuietHours(12, [22, 7]))
})

test('owner commands', () => {
  assert.deepEqual(parseTasksCommand('المهام'), { action: 'status' })
  assert.deepEqual(parseTasksCommand('مَهَامُّ نَمُوذَجٌ'), { action: 'template' })
  assert.deepEqual(parseTasksCommand('مهام تلقائي'), { action: 'auto_on' })
  assert.deepEqual(parseTasksCommand('مهام توقف'), { action: 'auto_off' })
  assert.deepEqual(parseTasksCommand('tasks stop'), { action: 'auto_off' })
  assert.deepEqual(parseTasksCommand('مهام من ٣'), { action: 'add_person', n: 3 })
  assert.deepEqual(parseTasksCommand('مهام تجاهل 4'), { action: 'ignore_person', n: 4 })
  assert.deepEqual(parseTasksCommand('مهام لقب 3: يا باشمهندس'), { action: 'title', n: 3, title: 'يا باشمهندس' })
  assert.equal(parseTasksCommand('المهام كثيرة اليوم'), null)
})

test('store: open task per person, confirm step, examples, per-person training', () => {
  let t = 1_800_000_000
  const s = new TaskStore(new Database(':memory:'), () => t)
  assert.equal(s.open('hod', 'c1'), null)
  const d = parseTaskDecision(ASK)
  const id = s.save('team', d, undefined, 'c1')
  assert.equal(s.open('team', 'c1')!.status, 'asking'); assert.equal(s.open('team', 'c2'), null, 'another person, another task')
  assert.equal(s.autoState('c1', t).trainingStart, null)
  s.linkDraft('ab12', id, 'ask', d.message)
  assert.equal(s.autoState('c1', t).trainingStart, t, 'his training starts with his first draft')
  assert.equal(s.autoState('c2', t).trainingStart, null, 'a new person starts his own training')
  s.sent('ab12', d.message.replace('صباح الخير يا فندم', 'صباح النور يا فندم'))
  assert.equal(s.examples()[0].final.startsWith('صباح النور'), true, 'the owner’s edit is kept')
  assert.equal(s.autoState('c1', t).approved, 1); assert.equal(s.autoState('c2', t).approved, 0)
  const done = { ...d, step: 'confirm' as const, card: { ...d.card, deadline: 'الخميس 3 م' }, missing: [] }
  s.save('team', done, id, 'c1')
  assert.equal(s.open('team', 'c1')!.status, 'confirming')
  assert.equal(s.openAll().length, 1)
  s.setStatus(id, 'confirmed'); assert.equal(s.open('team', 'c1'), null)
  s.linkDraft('cd34', id, 'ask', 'x', true); t += 10; s.sent('cd34', 'x')
  const st = s.autoState('c1', t)
  assert.equal(st.approved, 1, 'automatic sends are not training'); assert.equal(st.sentToday, 1); assert.equal(st.autoOn, false)
  s.setSetting('auto', 'on'); assert.equal(s.autoState('c1', t).autoOn, true)
  assert.equal(s.isTaskDraft('ab12'), true); assert.equal(s.isTaskDraft('zz99'), false)
})

test('people: asked once each, added or ignored, with a title', () => {
  const s = new TaskStore(new Database(':memory:'), () => 1_800_000_000)
  const p = s.meet('201000000001@s.whatsapp.net', 'HOD')!
  assert.equal(p.status, 'asked'); assert.equal(s.meet('201000000001:2@s.whatsapp.net', 'HOD'), null, 'never asked twice')
  assert.match(newPersonQuestion(p), new RegExp(`مهام من ${p.n}`))
  s.setPerson(p.n, { status: 'boss', title: 'يا باشمهندس' })
  assert.deepEqual(s.bosses(), ['201000000001']); assert.equal(s.person('201000000001')!.title, 'يا باشمهندس')
  const q = s.meet('201000000002@s.whatsapp.net', 'P1')!
  s.setPerson(q.n, { status: 'ignored' }); assert.deepEqual(s.bosses(), ['201000000001'])
})

test('end-of-day summary: open tasks, missing fields, no deadline', () => {
  assert.equal(dailySummary([]), null)
  const s = new TaskStore(new Database(':memory:'))
  s.save('team', parseTaskDecision(ASK), undefined, 'c1')
  const text = dailySummary(s.openAll())!
  assert.match(text, /مَفْتُوحَةٌ آخِرَ اليَوْمِ \(1\)/); assert.match(text, /يَنْقُصُ: المَوْعِدُ/); assert.match(text, /1 بِلَا مَوْعِدٍ/)
})

test('instant reply (device test 24 Dec): only for words, once per burst; expires in 10 minutes', async () => {
  assert.equal(ackWorthy('https://teams.example/l/meeting?x=1'), false)
  assert.equal(ackWorthy('.....'), false); assert.equal(ackWorthy('؟؟؟؟'), false); assert.equal(ackWorthy('@ME'), true)
  assert.equal(ackWorthy('شوف اللينك ده https://x.example'), true)
  assert.equal(ACK_TTL_SEC, 600)
  const started: string[] = []
  const b = new Bursts({ quietMs: () => 30, onStart: (m) => started.push(m.contact), onFlush: () => {} })
  const m = { chatId: 'team@g.us', contact: 'hod', label: 'HOD' }
  b.add(m, 'https://link.example'); b.add(m, '.....')
  assert.deepEqual(started, [], 'a link and dots ask for no instant reply')
  b.add(m, 'كمل على ده'); b.add(m, 'ضروري')
  assert.deepEqual(started, ['hod'], 'one instant reply, at the first message with words')
  await new Promise((r) => setTimeout(r, 60))
})
