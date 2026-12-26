from pathlib import Path
src=Path('work/six')
out=Path('work/nine')
read=lambda n:(out/n).read_text()
orig=lambda n:(src/n).read_text()
base=orig('top').replace('River Six','River Nine').replace('River <span>Six','River <span>Nine')
base=base.replace('</style>',read('extra.css')+'\n</style>')
base=base.replace('<button id="info"','<button id="strategy">Стратегии</button><button id="info"').replace('<button id="modeBtn">6 ботов</button>','<button id="modeBtn" hidden>Режим</button>').replace('Настроить стол','Настройки')
base=base.replace('<h1>Техасский холдем</h1>', '<button id="back" class="quiet" hidden>← Все столы</button><h1 id="heading">Девять столов</h1>').replace('<button id="openHands">История</button>','<button id="openHands" hidden>История</button>')
base=base.replace('<div class="shell">','''<button class="primary" id="other" hidden></button><div id="lobby"><section id="rooms"></section><div class="row mt"><span class="note">Выберите стол, чтобы сыграть или посмотреть решения ботов. Игры на остальных столах продолжаются.</span><div class="sp"></div><button id="sessionSave" class="quiet">Скачать все столы ↓</button></div></div><div id="detail" hidden><div class="shell">''')
base=base.replace('<section class="box stats mt">','''<section id="brain" class="box stats mt"></section><section class="box stats mt">''').replace('<footer>','</div><footer>')
base=base.replace('data-tab="bots">Участники','data-tab="bots">Игроки').replace('id="help"','id="help"')
base=base.replace('Новый стол','Настройки').replace('Настройте каждого соперника или выберите общую сложность.','Стили меняют диапазоны и размеры ставок. Уровень задаёт число симуляций и влияние статистики.')
base=base[:base.index('<select id="control"')]+'''<select id="control"><option value="me">Играть самому</option><option value="ai">Наблюдать</option></select><select id="seatsN"><option value="9">9 мест</option><option value="6">6 мест</option></select>'''+base[base.index('<select id="buy"'):]
base=base[:base.index('<option value="custom"')]+'''<option value="custom">Свои уровни</option><option value="mixed">Смешанный</option><option value="easy">Эксперты</option><option value="mid">Мастера</option><option value="pro">Элита</option>'''+base[base.index('</select></div>\n<div id="roster"'):]
base=base.replace('Уровень влияет на точность оценки руки, учёт позиции и истории ставок. Стили можно менять независимо от уровня. Нумерация отражает настройки, а не проверенный рейтинг силы.', 'Эксперт — 600 симуляций, мастер — 1 200, элита — 2 400 на постфлопе. Стартовый стек и состав можно менять для отдельного стола.').replace('<small>Настройки сбросит фишки и статистику.</small>','<small id="resetNotice"></small>')
ui=orig('ui.js')
ui=ui[:ui.index('const presetLevels')]+'''const presetLevels={mixed:[2,3,1,2,3,2,1,2,3],easy:Array(9).fill(1),mid:Array(9).fill(2),pro:Array(9).fill(3)};
'''+ui[ui.index('const pct='):]
ui=ui.replace("const posNames=['BTN','SB','BB','UTG','HJ','CO'];","").replace('posNames[','positions()[')
ui=ui.replace('function avatar(i){','''function avatar(i){
 if(i>=6)return '<svg class="portrait" viewBox="0 0 64 64"><rect width="64" height="64" fill="'+['#884269','#33677e','#795734'][i-6]+'"/><text x="32" y="44" text-anchor="middle" fill="#fff" font-size="35" font-weight="650">'+personalities[i].name[0]+'</text></svg>';''')
ui=ui.replace('coords=[[50,89',"""coords=N===9?[[50,89,90,50,65,50,66],[21,84,82,32,69,34,72],[9,58,60,24,57,34,60],[11,28,30,24,35,34,33],[36,10,9,38,25,40,22],[64,10,9,62,25,60,22],[89,28,30,76,35,66,33],[91,58,60,76,57,66,60],[79,84,82,68,69,66,72]]:[[50,89""")
ui=ui.replace("i===3?'top '", "(N===9?(i===4||i===5):i===3)?'top '").replace("class=\"seat '+", "class=\"seat s'+i+' '+").replace('right">6 игроков','right">\'+N+\' игроков')
ui=ui.replace("if(!h.done&&p.round)","if(!h.done&&p.round)").replace("let s=0","let s=0")
ui=ui.replace('<button id="series" class="quiet">Сыграть 20 раздач →</button>', '<button id="series" class="quiet">Сыграть 20 раздач →</button>')
ui=ui[:ui.index('function render()')]
ui=ui.replace("'PFR','Ставки'","'PFR','3-бет','Ставки'").replace("pct(s.pfr/s.hands):'—',s.bet","pct(s.pfr/s.hands):'—',s.threeN?pct(s.three/s.threeN):'—',s.bet")
ui=ui.replace('if(!v','if(!v')
ui=ui.replace("if(!T.cfg.watch","if(!T.cfg.watch")
ui=ui.replace('h.events;','h.events;')
menu=orig('menu.js')
menu=menu[:menu.index('function configure(')]+menu[menu.index("$('control').onchange="):menu.index("$('setup').onsubmit=")]+menu[menu.index("$('help').onclick="):menu.index("$('pause').onclick=")]+menu[menu.index("document.querySelectorAll('dialog')"):menu.index('start(def);')]
menu=menu.replace('За столом шесть мест.', 'Девять столов работают независимо. Пауза останавливает все столы. В обзоре «Шаг» продвигает каждый стол, в детальном режиме — только выбранный. Чтобы занять место, откройте нужный стол и нажмите «Играть самому».').replace('«6 ботов»','«Наблюдать»').replace('500 раздач','120 раздач каждого стола').replace('let left=6','let left=N').replace("'<h3 class=\"mt\">Действия</h3>'+moves(h.events)", "'<h3 class=\"mt\">Решения ботов</h3>'+journal(h.events)+'<h3 class=\"mt\">Действия</h3>'+moves(h.events)").replace("clearTimeout(timer);","clearTimeout(timer);").replace("river-six.json","river-nine.json")
menu=menu.replace("function roster(){","function roster(){").replace('value=arr[i]','value=arr[i]')
menu=menu.replace("if(target.id==='reveal'){see=!see;felt();analyze();schedule()}","if(target.id==='reveal'){T.see=see=!see;felt();analyze();brain();schedule()}")
menu=menu.replace("if(d.person!==undefined)person", "if(d.person!==undefined)person")
code=read('math.js')+read('engine.js')+read('strategy.js')+orig('odds.js')+orig('motion.js')+ui+menu+read('rooms.js')+read('guide.js')
Path('outputs/River-Nine.html').write_text(base+code+'\n</script></body></html>')
(out/'check.js').write_text(code)
