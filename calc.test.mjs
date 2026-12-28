import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'

// Test the exact calculator embedded in the standalone page.
const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8')
const source = html.split('<script>')[1].split('const form =')[0]
const calculate = runInNewContext(source + '\ncalculate')

const sample = {age:30, height:170, weight:65, sex:'f', activity:1.8}
test('Женщина, умеренная активность', () => {
  const result = calculate(sample)
  assert.equal(result.bmi.toFixed(1), '22.5')
  assert.equal(result.kcal, 2523)
})
test('Мужчина, низкая активность, дробный вес', () => {
  for (const weight of ['80,5','80.5']) {
    const result = calculate({...sample, sex:'m', age:40, height:180, weight, activity:1.5})
    assert.equal(result.kcal, 2603)
    assert.equal(result.bmi.toFixed(1), '24.8')
  }
})
test('Границы категорий', () => {
  for (const [weight, category] of [[73.9,0],[74,1],[100,2],[120,3]]) {
    assert.equal(calculate({...sample, height:200, weight}).category, category)
  }
})
test('Ошибки ввода', () => {
  for (const [key, invalid] of Object.entries({
    age:[19,79,20.5,''], height:[99,251,'abc'], weight:[-1,351,'1e2','60,2.1']
  })) {
    for (const value of invalid) assert.ok(calculate({...sample,[key]:value}).errors[key])
  }
})
