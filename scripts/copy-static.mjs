// Keep the team's original standalone charts available in the static Vite build.
// Bundle D3 locally so these pages work without a third-party script CDN.
import { cp, mkdir, readFile, readdir, writeFile } from 'node:fs/promises';
import { resolve, join, relative, dirname } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const output = join(root, 'dist');
await mkdir(join(output, 'vendor'), { recursive: true });
await cp(join(root, 'node_modules/d3/dist/d3.min.js'), join(output, 'vendor/d3.min.js'));
await cp(join(root, 'visualizations'), join(output, 'visualizations'), { recursive: true });
await cp(join(root, 'data/processed'), join(output, 'data/processed'), { recursive: true });

async function localizeCharts(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) await localizeCharts(path);
    else if (entry.name.endsWith('.html')) {
      const d3Path = relative(dirname(path), join(output, 'vendor/d3.min.js')).split('\\').join('/');
      let html = await readFile(path, 'utf8');
      html = html.replace('https://cdnjs.cloudflare.com/ajax/libs/d3/7.9.0/d3.min.js', d3Path);
      await writeFile(path, html);
    }
  }
}
await localizeCharts(join(output, 'visualizations'));
console.log('Copied standalone charts, processed data, and local D3 to dist/.');
