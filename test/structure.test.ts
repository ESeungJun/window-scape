// 설계서 "구조 규칙" S1~S3 를 막는 시험(docs/RULES.md 1·5·6번). 소스 파일의 import 를 읽어 의존 방향을 본다.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, sep, posix } from 'node:path';
import { test } from 'node:test';

const root = resolve(import.meta.dirname, '..');
const src = join(root, 'src');

function files(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const p = join(dir, name);
    return statSync(p).isDirectory() ? files(p) : /\.(ts|tsx)$/.test(name) ? [p] : [];
  });
}

// 정적 import·export from·동적 import() 의 대상 문자열
function imports(text: string): string[] {
  // 따옴표는 ' " ` 셋 다 받는다(백틱 동적 import 로 비켜 가지 못하게)
  const re = /(?:import|export)[^'"`;]*?from\s*['"`]([^'"`]+)['"`]|import\s*\(\s*['"`]([^'"`]+)['"`]\s*\)|^\s*import\s*['"`]([^'"`]+)['"`]/gm;
  return [...text.matchAll(re)].map((m) => m[1] ?? m[2] ?? m[3]);
}

// 상대 경로는 src 기준 경로로 바꾸고, 패키지 이름은 그대로 둔다. file 은 src 기준 경로.
// 확장자(.ts·.js·.tsx·.mjs)와 끝의 /index 를 떼서 '../main.js'·'../ui'·'../ui/index.js' 가 같은 꼴로 비교되게 한다
function target(file: string, spec: string): string {
  if (!spec.startsWith('.')) return spec;
  return posix.join(posix.dirname(file), spec)
    .replace(/\.(ts|js|tsx|mjs)$/, '')
    .replace(/(^|\/)index$/, '');
}

const S1 = (t: string) => /^(scene|ui|main|widget)(\/|$)/.test(t);
const S2 = (t: string) => /^(ui|main|widget)(\/|$)/.test(t);
const S3_ALLOWED = new Set(['widget.ts', 'ui/desktop-settings.ts']);

// 파일 하나(src 기준 경로, '/' 로 구분·내용)에서 규칙 위반을 찾는다
function check(file: string, text: string): string[] {
  const specs = imports(text);
  const out: string[] = [];
  for (const s of specs) {
    const t = target(file, s);
    if (file.startsWith('data/') && S1(t)) out.push(`S1 ${file} -> ${t}`);
    if (file.startsWith('scene/') && S2(t)) out.push(`S2 ${file} -> ${t}`);
    if (!S3_ALLOWED.has(file) && s.startsWith('@tauri-apps/')) out.push(`S3 ${file} -> ${s}`);
  }
  return out;
}

test('S1·S2·S3: src 전체에 위반이 없다', () => {
  // 윈도우 러너(release.yml)에서도 같은 꼴로 비교하게 경로 구분자를 '/' 로 맞춘다
  const found = files(src).flatMap((f) => check(relative(src, f).split(sep).join('/'), readFileSync(f, 'utf8')));
  assert.deepEqual(found, []);
});

// 리뷰(2026-12-16, #11)에서 검사를 비켜 간 꼴. 검사기가 이것들을 잡는지 본다
test('검사기: 확장자·폴더·백틱 import 도 위반으로 잡는다', () => {
  const cases: [string, string, string][] = [
    ['data/x.ts', "import { start } from '../main.js';", 'S1'],
    ['data/x.ts', "import { w } from '../widget.ts';", 'S1'],
    ['data/x.ts', "import { panel } from '../ui';", 'S1'],
    ['data/x.ts', "import { panel } from '../ui/index.js';", 'S1'],
    ['data/x.ts', "export * from '../scene';", 'S1'],
    ['scene/x.ts', "import { start } from '../main.js';", 'S2'],
    ['scene/x.ts', "import { panel } from '../ui';", 'S2'],
    ['scene/x.ts', "const m = await import('../main');", 'S2'],
    ['data/x.ts', 'const core = await import(`@tauri-apps/api/core`);', 'S3'],
    ['data/x.ts', "const core = await import('@tauri-apps/api/core');", 'S3'],
    ['ui/panel.ts', "import { invoke } from '@tauri-apps/api/core';", 'S3'],
  ];
  const missed = cases.filter(([file, text, rule]) => !check(file, text).some((v) => v.startsWith(rule)));
  assert.deepEqual(missed, []);
});

test('검사기: 허용된 import 는 위반이 아니다', () => {
  const ok: [string, string][] = [
    ['data/x.ts', "import { clamp } from '../math.js';"],
    ['data/x.ts', "import { load } from './storage';"],
    ['data/x.ts', "import { uiScale } from '../uikit';"],
    ['scene/x.ts', "import { fetchWeather } from '../data/weather';"],
    ['widget.ts', "import { invoke } from '@tauri-apps/api/core';"],
    ['ui/desktop-settings.ts', 'const c = await import(`@tauri-apps/api/core`);'],
    ['main.ts', "import { panel } from './ui';"],
  ];
  for (const [file, text] of ok) assert.deepEqual(check(file, text), [], `${file}: ${text}`);
});
