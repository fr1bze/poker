from pathlib import Path
w=Path('work/nine')
s=(w/'compare.cjs').read_text()
baseline=s[s.index('const legacy='):s.index('let seed=77318752')]
header="""/**
 * River Nine — исходный код правил и стратегий из автономного тренажёра.
 * Для игры откройте River-Nine.html. Для этих примеров нужен только Node.js.
 *
 * node River-Nine-Bots.cjs              — пример решения с A♥ A♠
 * node River-Nine-Bots.cjs --match 120  — 120 серий по 100 раздач против River Six
 *
 * Где искать стратегию
 * personalities — девять наборов параметров.
 * cuts, chart — базовые диапазоны и порядок 169 стартовых рук.
 * observe — граница видимости. Здесь отбрасываются карты других игроков,
 *           содержимое колоды и чужие оценки предыдущих решений.
 * preflop — открытие, защита, сквиз, повторные повышения.
 * distribution — веса возможных комбинаций с учётом прошлых действий.
 * postflop — условные симуляции, базовое EV и поправки к нему.
 * decide — точка входа для конкретного хода. Возвращает также поле read
 *          с показателями, которые тренажёр показывает при разборе.
 *
 * Величины open выражены в долях единицы, three и call — множители.
 * bluff, big и trap используются в отдельных ветвях оценки. Они не задают
 * прямую частоту блефов или ставок по всем раздачам.
 *
 * Все ставки в целых фишках, блайнды 5/10. Оценки приближённые.
 * Ответы на постфлопе ограничены коллом или фолдом и не включают
 * следующее повышение или дальнейшие торги на оставшихся улицах.
 */
'use strict';
"""
sample=(w/'sample.js').read_text()
bench=(w/'compare.js').read_text().replace('+process.argv[2]','blocks')
content=header+'\n// 1. Профили, порядок хода и банки.\n'+(w/'engine.js').read_text()+'\n// 2. Старшинство комбинаций.\n'+(w/'math.js').read_text()+'\n// 3. Диапазоны, веса и выбор действия.\n'+(w/'strategy.js').read_text()+'\n// 4. Предыдущее поколение для сравнения.\n'+baseline+'\n// 5. Повторяемые тесты.\nfunction example(){ N=9;'+sample+'}\nfunction benchmark(blocks){'+bench+"""}
if(require.main===module){
 if(process.argv[2]==='--match'){
   const rounds=Number(process.argv[3]||120);
   if(!Number.isInteger(rounds)||rounds<2)throw Error('Нужно не меньше двух серий');
   benchmark(rounds)
 }else example()
}
module.exports={personalities,chart,cuts,observe,decide,apply,deal,tableState,legal,example,benchmark};
"""
Path('outputs/River-Nine-Bots.cjs').write_text(content)
