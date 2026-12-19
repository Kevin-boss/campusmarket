import fs from 'node:fs';
import path from 'node:path';

const read = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
const packageToComponents = (manifest, scope) => Object.entries({ ...manifest.dependencies, ...manifest.devDependencies }).map(([name, version]) => ({ type: 'library', name, version: version.replace(/^[^0-9]*/, ''), scope }));
const root = read('package.json');
const frontend = read(path.join('client', 'package.json'));
const base = (name, components) => ({ bomFormat: 'CycloneDX', specVersion: '1.5', version: 1, metadata: { component: { type: 'application', name, version: '1.0.0' } }, components });
fs.writeFileSync('sbom-backend.json', JSON.stringify(base('campus-market-api', packageToComponents(root, 'required')), null, 2) + '\n');
fs.writeFileSync('sbom-frontend.json', JSON.stringify(base('campus-market-client', packageToComponents(frontend, 'required')), null, 2) + '\n');
console.log('Wrote sbom-backend.json and sbom-frontend.json');
