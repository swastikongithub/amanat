import { RULES } from '../config/rules.js'

const mean = (list) => list.reduce((a, b) => a + b, 0) / list.length
const PARTS = ['rent', 'electricity', 'other']

// What students really pay each month. Each student counts once, however many months they saved.
export function realCost(students) {
  const paid = students.filter((months) => months.length)
  if (paid.length < RULES.studentsForCost) return null
  const part = (key) => mean(paid.map((months) => mean(months.map((m) => m[key]))))
  return { students: paid.length, total: Math.round(PARTS.reduce((sum, key) => sum + part(key), 0)), parts: Object.fromEntries(PARTS.map((key) => [key, Math.round(part(key))])) }
}
