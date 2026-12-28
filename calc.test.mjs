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

test('Желаемый вес ниже, выше и равен текущему', () => {
  for (const [goalWeight, expected] of [[60,2433],[70,2613],[65,2523],['60,5',2442]]) {
    assert.equal(calculate({...sample, goalWeight}).goalKcal, expected)
    assert.equal(calculate({...sample, goalWeight}).kcal, 2523)
  }
})
test('Желаемый вес необязателен', () => {
  assert.equal(calculate(sample).goalKcal, null)
  assert.equal(calculate({...sample, goalWeight:' '}).goalKcal, null)
})
test('Проверка желаемого веса', () => {
  for (const goalWeight of ['abc',0,-60,29,351,'1e2']) {
    assert.ok(calculate({...sample, goalWeight}).errors.goalWeight)
  }
  for (const goalWeight of [30,350]) {
    assert.ok(calculate({...sample, goalWeight}).goalKcal > 0)
  }
})

test('ИМТ желаемого веса и границы категорий', () => {
  for (const [goalWeight, category] of [[73.9,0],[74,1],[100,2],[120,3]]) {
    const result = calculate({...sample, height:200, goalWeight})
    assert.equal(result.goalBmi, goalWeight / 4)
    assert.equal(result.goalCategory, category)
  }
  assert.equal(calculate({...sample, goalWeight:60}).goalBmi.toFixed(1), '20.8')
  assert.equal(calculate(sample).goalBmi, null)
  assert.equal(calculate(sample).goalCategory, null)
})
test('Калории на период снижения веса и допустимые сроки', () => {
  for (const [days, expected] of [[90,2050],[180,2264],[750,2426]]) {
    const result = calculate({...sample, goalWeight:60, days})
    assert.equal(result.planKcal, expected)
    assert.equal(result.kcal, 2523)
    assert.equal(result.goalKcal, 2433)
  }
  assert.equal(calculate({...sample, sex:'m', age:47, height:178, weight:125, goalWeight:78, days:365}).planKcal, 2424)
})
test('Срок должен быть целым числом от 90 до 750', () => {
  for (const days of ['',89,751,-90,'abc',90.5,'1e2']) {
    assert.ok(calculate({...sample,goalWeight:60,days}).errors.days)
  }
})
test('Отмечаем неподходящие результаты предупреждением', () => {
  for (const goalWeight of [undefined,65,70,40]) {
    assert.equal(calculate({...sample,goalWeight}).planKcal, null)
  }
  const extreme = calculate({...sample,sex:'m',age:47,height:178,weight:125,goalWeight:78,days:90})
  assert.equal(extreme.planKcal,-606)
  assert.equal(extreme.planWarning,true)
  assert.match(extreme.planMessage,/Не используйте/)
  assert.match(extreme.planMessage,/Увеличьте срок/)
  const low = calculate({...sample,age:78,goalWeight:54,days:90,activity:1.5})
  assert.equal(low.planKcal,719)
  assert.equal(low.planWarning,true)
  assert.equal(calculate({...sample,goalWeight:60}).planWarning,false)
})
