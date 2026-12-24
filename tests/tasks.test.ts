// CR-15: the task clarifier. The use case here is INVENTED (the real messages
// stay on the owner's PC; this repository is public).
import test from 'node:test'
import assert from 'node:assert/strict'
import Database from 'better-sqlite3'
import {
  taskSystemPrompt, taskUserPrompt, parseTaskDecision, countQuestions, formatCard, Bursts,
  autoBlocker, mayAutoSend, inQuietHours, parseTasksCommand, TaskStore, TEMPLATE_MESSAGE, TRAINING_DAYS,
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

test('bursts: wait until he goes quiet, then one batch', async () => {
  const got: string[][] = []
  const b = new Bursts({ quietMs: () => 40, onFlush: (_c, _l, m) => got.push(m) })
  for (const m of BURST) { b.add('hod', 'HOD', m); await new Promise((r) => setTimeout(r, 10)) }
  assert.equal(got.length, 0, 'still typing')
  await new Promise((r) => setTimeout(r, 80))
  assert.deepEqual(got, [BURST])
  assert.equal(b.pending('hod'), 0)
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
  assert.equal(parseTasksCommand('المهام كثيرة اليوم'), null)
})

test('store: open task, confirm step, training examples and auto state', () => {
  let t = 1_800_000_000
  const s = new TaskStore(new Database(':memory:'), () => t)
  assert.equal(s.open('hod'), null)
  const d = parseTaskDecision(ASK)
  const id = s.save('hod', d)
  assert.equal(s.open('hod')!.status, 'asking')
  assert.equal(s.autoState(t).trainingStart, null)
  s.linkDraft('ab12', id, 'ask', d.message)
  assert.equal(s.autoState(t).trainingStart, t, 'training starts with the first draft')
  s.sent('ab12', d.message.replace('صباح الخير يا فندم', 'صباح النور يا فندم'))
  assert.equal(s.examples()[0].final.startsWith('صباح النور'), true, 'the owner’s edit is kept')
  const done = { ...d, step: 'confirm' as const, card: { ...d.card, deadline: 'الخميس 3 م' }, missing: [] }
  s.save('hod', done, id)
  assert.equal(s.open('hod')!.status, 'confirming'); assert.equal(s.open('hod')!.card.deadline, 'الخميس 3 م')
  s.setStatus(id, 'confirmed'); assert.equal(s.open('hod'), null)
  s.linkDraft('cd34', id, 'ask', 'x', true); t += 10; s.sent('cd34', 'x')
  const st = s.autoState(t)
  assert.equal(st.approved, 1, 'automatic sends are not training'); assert.equal(st.sentToday, 1); assert.equal(st.autoOn, false)
  s.setSetting('auto', 'on'); assert.equal(s.autoState(t).autoOn, true)
  assert.equal(s.isTaskDraft('ab12'), true); assert.equal(s.isTaskDraft('zz99'), false)
})
