// Run node build.cjs after editing the game to refresh the offline HTML.
const fs = require('node:fs');
const path = require('node:path');

function read(name) {
  return fs.readFileSync(path.join(__dirname, name), 'utf8');
}

const html = read('index.html')
  .replace(/(<img\s+src=")([^"]+\.png)"/g, (_, prefix, name) =>
    prefix + 'data:image/png;base64,' + fs.readFileSync(path.join(__dirname, name)).toString('base64') + '"')
  .replace(/<link rel="stylesheet" href="([^"]+)">/g,
    (_, name) => '<style>\n' + read(name) + '\n</style>')
  .replace(/<script src="([^"]+)"><\/script>/g,
    (_, name) => '<script>\n' + read(name).replace(/<\/script/gi, '<\\/script') + '\n</script>');

const output = path.resolve(__dirname, '奇妙冒险.html');
fs.writeFileSync(output, html);
console.log(output);

