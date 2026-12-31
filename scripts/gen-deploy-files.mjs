import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { NOT_FOUND_HTML, toCloudflareHeaders, toCloudflareRedirects, toHtaccess } from './lib/deploy.mjs';

const outDir = process.argv[2] ?? 'dist';
const mapping = JSON.parse(readFileSync('data/legacy-mapping.json', 'utf8'));
const { headers } = JSON.parse(readFileSync('deploy/headers.json', 'utf8'));
mkdirSync(outDir, { recursive: true });
writeFileSync(`${outDir}/_redirects`, toCloudflareRedirects(mapping));
writeFileSync(`${outDir}/_headers`, toCloudflareHeaders(headers));
if (!process.argv.includes('--pages-only')) writeFileSync(`${outDir}/.htaccess`, toHtaccess(mapping, headers));
writeFileSync(`${outDir}/404.html`, NOT_FOUND_HTML);
console.log(`deploy files -> ${outDir}`);
