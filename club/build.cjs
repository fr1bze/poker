process.chdir(__dirname);
const fs = require('node:fs'),
  es = require('esbuild'),
  read = (p) => fs.readFileSync(p, 'utf8');
const code = ['engine.js', 'math.js', 'strategy.js', 'rules.js', 'dealing.js', 'seating.js', 'table.js']
  .map(read)
  .join('\n');
if (process.argv.includes('--test')) {
  const run = require('node:child_process').spawnSync(process.execPath, ['-'], {
    input: code + '\n' + read('test.js') + '\n' + read('bot-test.js'),
    stdio: ['pipe', 'inherit', 'inherit'],
  });
  process.exit(run.status ?? 1);
}
fs.mkdirSync('../outputs', { recursive: true });
const bundle = es.buildSync({
  stdin: {
    contents: [
      read('scene.js'),
      read('bomb.js'),
      read('human.js'),
      read('film.js'),
      read('dealer.js'),
      read('seatpicker.js'),
      code,
      read('main.js'),
    ].join('\n'),
    resolveDir: process.cwd(),
  },
  write: false,
  platform: 'browser',
  bundle: true,
  target: 'es2021',
  minify: true,
  legalComments: 'inline',
}).outputFiles[0].text;
let font = '';
for (const weight of [500, 700, 800])
  for (const subset of ['latin', 'cyrillic']) {
    const path = 'node_modules/@fontsource/manrope/files/manrope-' + subset + '-' + weight + '-normal.woff2';
    font +=
      '@font-face{font-family:Manrope;font-weight:' +
      weight +
      ';src:url(data:font/woff2;base64,' +
      fs.readFileSync(path).toString('base64') +
      ');unicode-range:' +
      (subset === 'latin' ? 'U+0000-024F,U+2000-206F' : 'U+0400-052F,U+2116') +
      '}';
  }
const license =
  'Human meshes, rig weights, clothes and textures adapted from MakeHuman CC0 system assets. https://github.com/makehumancommunity/makehuman/blob/master/LICENSE.md https://www.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html\n' +
  read('node_modules/fflate/LICENSE') +
  '\n' +
  read('node_modules/three/LICENSE') +
  '\n' +
  read('node_modules/@fontsource/manrope/LICENSE');
fs.writeFileSync(
  '../outputs/River-Club.html',
  read('template.html')
    .replace('@CSS@', () => font + read('style.css') + read('seatpicker.css'))
    .replace('@JS@', () => bundle.replaceAll('</script', '<\\/script')) +
    '\n<!--' +
    license.replaceAll('--', '- -') +
    '-->',
);
