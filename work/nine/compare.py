from pathlib import Path
src=Path('work/six')
out=Path('work/nine')
s=(src/'engine.js').read_text()
a=s[s.index('const personalities'):s.index('const levels')]
bot=(src/'ai.js').read_text()
bot=bot[:bot.index('function botView')]+bot[bot.index('function decide'):]
(out/'compare.cjs').write_text(''.join((out/n).read_text() for n in ['math.js','engine.js','strategy.js'])+'\nconst legacy=(()=>{'+a+bot+'\n return decide})();\n'+(out/'compare.js').read_text())
