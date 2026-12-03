import { AREAS, goalProgress, goalId, isGoalId, termFor } from '../../src/domain/goals'
import type { Goal } from '../../src/domain/goals'
import type { Transaction } from '../../src/domain/types'

const meta = { updatedAt: 1, updatedBy: 'u1' as const }
const tx = (p: Partial<Transaction> & { id: string }): Transaction => ({
  kind: 'despesa', amountCents: 10000, date: '2026-11-10', categoryId: 'cat-alimentacao', profileId: 'u1', accountId: 'a1', ...meta, ...p,
})
const goal = (p: Partial<Goal> & { id: string }): Goal => ({ name: 'Meta', area: 'desejos', term: 'curto', ...meta, ...p })

test('as 5 áreas, na ordem pedida, com as subáreas', () => {
  expect(AREAS.map(a => a.name)).toEqual(['Generosidade', 'Necessidades', 'Desejos', 'Poupanças', 'Investimentos'])
  expect(AREAS.find(a => a.id === 'generosidade')!.subs).toEqual(['Dízimos', 'Ofertas', 'Doações'])
  expect(AREAS.find(a => a.id === 'desejos')!.subs).toEqual(['Física', 'Mental', 'Família', 'Financeira', 'Social'])
  expect(AREAS.find(a => a.id === 'poupancas')!.subs).toEqual(['Reserva de emergência', 'Curto prazo', 'Objetivos'])
  expect(AREAS.find(a => a.id === 'investimentos')!.subs).toEqual(['Aposentadoria', 'Patrimônio', 'Educação dos filhos'])
})

test('prazo pela data: até 1 ano é curto, até 5 anos médio, depois longo', () => {
  expect(termFor('2027-11-22', '2026-11-22')).toBe('curto')
  expect(termFor('2027-12-01', '2026-11-22')).toBe('medio')
  expect(termFor('2031-11-22', '2026-11-22')).toBe('medio')
  expect(termFor('2031-12-01', '2026-11-22')).toBe('longo')
})

test('ids das metas ficam junto das preferências sem se misturar com elas', () => {
  expect(isGoalId(goalId('abc'))).toBe(true)
  expect(isGoalId('app')).toBe(false)
  expect(isGoalId('plan')).toBe(false)
})

test('progresso da meta com valor: soma os lançamentos pagos ligados a ela', () => {
  const g = goal({ id: 'goal:carro', area: 'poupancas', targetCents: 1200000, deadline: '2027-11-30' })
  const txs = [
    tx({ id: 'a', goalId: g.id, amountCents: 300000, date: '2026-09-10' }),
    tx({ id: 'b', goalId: g.id, amountCents: 100000, date: '2026-10-10' }),
    tx({ id: 'c', goalId: g.id, amountCents: 100000, date: '2026-12-10', pending: true }),
    tx({ id: 'x', goalId: g.id, amountCents: 999900, deletedAt: 5 }),
    tx({ id: 'y', amountCents: 500000 }),
  ]
  const p = goalProgress(g, txs, '2026-11-22')
  expect(p).toMatchObject({ doneCents: 400000, pendingCents: 100000, remainingCents: 800000, pct: 33, monthsLeft: 12, perMonthCents: 66667 })
  expect(p.reached).toBe(false)
})

test('meta alcançada e meta sem valor', () => {
  const g = goal({ id: 'goal:x', targetCents: 100000 })
  expect(goalProgress(g, [tx({ id: 'a', goalId: g.id, amountCents: 150000 })], '2026-11-22')).toMatchObject({ pct: 100, remainingCents: 0, reached: true })
  const semValor = goal({ id: 'goal:correr', area: 'desejos', sub: 'Física' })
  expect(goalProgress(semValor, [], '2026-11-22')).toMatchObject({ reached: false, pct: undefined })
  expect(goalProgress({ ...semValor, doneAt: '2026-11-20' }, [], '2026-11-22').reached).toBe(true)
})

test('prazo vencido: não pede valor por mês negativo', () => {
  const g = goal({ id: 'goal:v', targetCents: 100000, deadline: '2026-10-31' })
  expect(goalProgress(g, [], '2026-11-22')).toMatchObject({ monthsLeft: 0, perMonthCents: undefined, late: true })
})
