import fs from 'node:fs';
import path from 'node:path';
import { assert, describe, test } from 'orca/testing';

const ROOT = path.join(import.meta.dirname, '..');
const READMES: readonly string[] = ['README.md', 'README.zh-CN.md', 'README.ko.md'];

describe('release version is the same everywhere', () => {
  test('manifest version matches the README badges, the reference header and every test pin', () => {
    const manifest = JSON.parse(fs.readFileSync(path.join(ROOT, 'orca-plugin.json'), 'utf8')) as {
      version: string;
    };
    const { version } = manifest;
    assert.match(version, /^\d+\.\d+\.\d+$/);

    for (const readme of READMES) {
      const text = fs.readFileSync(path.join(ROOT, readme), 'utf8');
      assert.ok(
        text.includes(`![Version ${version}](https://img.shields.io/badge/version-${version}-`),
        `${readme} shows the manifest version in its badge`
      );
    }

    const reference = fs.readFileSync(path.join(ROOT, 'docs/REFERENCE.md'), 'utf8');
    assert.ok(reference.includes(`(\`v${version}\`)`), 'docs/REFERENCE.md header names the manifest version');
    assert.ok(
      reference.includes(`- **\`v${version}\`**:`),
      `docs/REFERENCE.md release history has a v${version} entry`
    );

    // 1.1.1 shipped with four tests still pinned to 1.1.0, so the suite was red on release.
    const pins = fs
      .readdirSync(path.join(ROOT, 'src'), { withFileTypes: true })
      .filter((entry) => entry.isFile() && entry.name.endsWith('.test.ts'))
      .flatMap((entry) => {
        const source = fs.readFileSync(path.join(ROOT, 'src', entry.name), 'utf8');
        return [...source.matchAll(/assert\.equal\(manifest\.version, '([^']+)'\)/g)].map(
          (found) => `${entry.name} pins ${found[1]}`
        );
      });
    assert.ok(pins.length >= 4, 'the release pins are found');
    for (const pin of pins) assert.ok(pin.endsWith(` ${version}`), `${pin}, the manifest says ${version}`);
  });
});
