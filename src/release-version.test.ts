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

    const changelog = fs.readFileSync(path.join(ROOT, 'CHANGELOG.md'), 'utf8');
    assert.ok(changelog.includes(`## ${version} `), 'CHANGELOG.md has the manifest version section');
    assert.ok(changelog.includes('## 1.2.1 ') && changelog.includes('## 1.2.0 '),
      'CHANGELOG.md keeps 1.2.1 and 1.2.0 history');
    const releaseNotesPath = path.join(ROOT, 'docs/releases', `${version}.md`);
    assert.ok(fs.existsSync(releaseNotesPath), 'docs/releases/<version>.md exists');
    const releaseNotes = fs.readFileSync(releaseNotesPath, 'utf8');
    assert.ok(releaseNotes.includes(version), 'release notes name the manifest version');

    assert.ok(changelog.includes('## 1.3.1 '), 'retain 1.3.1 localization history');
    assert.ok(changelog.includes('## 1.3.0 '), 'retain the published 1.3.0 history');
    const current = changelog.split('## '+version+' ')[1].split('\n## ')[0];
    for (const section of [current, releaseNotes]) {
      assert.match(section, /[a-zA-Z]{4,} [a-zA-Z]{3,}/, 'English release copy');
      assert.match(section, /[가-힣]{2,}/, 'Korean release copy');
      assert.match(section, /[一-鿿]{2,}/, 'Chinese release copy');
    }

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
