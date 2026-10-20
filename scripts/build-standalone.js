const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');

const indexHtml = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
const stylesCss = fs.readFileSync(path.join(root, 'styles.css'), 'utf8');
const colorUtilsJs = fs.readFileSync(path.join(root, 'color-utils.js'), 'utf8');
const csvUtilsJs = fs.readFileSync(path.join(root, 'csv-utils.js'), 'utf8');
const outfitEngineJs = fs.readFileSync(path.join(root, 'outfit-engine.js'), 'utf8');
const appJs = fs.readFileSync(path.join(root, 'app.js'), 'utf8');

// Replace external stylesheet link with inlined <style>
const cssLinkRegex = /<link\s+rel=["']stylesheet["']\s+href=["']styles\.css["']\s*\/?>/i;
if (!cssLinkRegex.test(indexHtml)) {
  throw new Error('build-standalone: Could not find <link rel="stylesheet" href="styles.css"> tag in index.html to replace.');
}
let standalone = indexHtml.replace(cssLinkRegex, `<style>\n${stylesCss}\n</style>`);

// Replace external script links with inlined <script> blocks
const scriptsRegex = /<script\s+src=["']color-utils\.js["']><\/script>\s*<script\s+src=["']csv-utils\.js["']><\/script>\s*<script\s+src=["']outfit-engine\.js["']><\/script>\s*<script\s+src=["']app\.js["']><\/script>/i;
if (!scriptsRegex.test(standalone)) {
  throw new Error('build-standalone: Could not find external <script> tags in index.html to replace.');
}

const scriptsInlined = `<script>\n${colorUtilsJs}\n${csvUtilsJs}\n${outfitEngineJs}\n</script>\n<script>\n${appJs}\n</script>`;
standalone = standalone.replace(scriptsRegex, scriptsInlined);

fs.writeFileSync(path.join(root, 'atelier-standalone.html'), standalone, 'utf8');
console.log('Successfully generated atelier-standalone.html');
