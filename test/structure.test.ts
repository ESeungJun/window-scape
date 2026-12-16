// 설계서 "구조 규칙" S1~S3 를 막는 시험(docs/RULES.md 5~7번). 소스 파일의 import 를 읽어 의존 방향을 본다.
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, relative, resolve, dirname } from 'node:path';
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
function imports(file: string): string[] {
  const text = readFileSync(file, 'utf8');
  const re = /(?:import|export)[^'"`;]*?from\s*['"]([^'"]+)['"]|import\s*\(\s*['"]([^'"]+)['"]\s*\)|^\s*import\s*['"]([^'"]+)['"]/gm;
  return [...text.matchAll(re)].map((m) => m[1] ?? m[2] ?? m[3]);
}

// 상대 경로는 src 기준 경로로 바꾸고, 패키지 이름은 그대로 둔다
function target(file: string, spec: string): string {
  return spec.startsWith('.') ? relative(src, resolve(dirname(file), spec)) : spec;
}

function violations(dir: string, bad: (t: string) => boolean): string[] {
  return files(join(src, dir)).flatMap((f) =>
    imports(f).map((s) => target(f, s)).filter(bad).map((t) => `${relative(root, f)} -> ${t}`),
  );
}

test('S1: data/ 는 scene/·ui/·main·widget 을 가져오지 않는다', () => {
  assert.deepEqual(violations('data', (t) => /^(scene|ui)\/|^(main|widget)(\.ts)?$/.test(t)), []);
});

test('S2: scene/ 는 ui/·main·widget 을 가져오지 않는다', () => {
  assert.deepEqual(violations('scene', (t) => /^ui\/|^(main|widget)(\.ts)?$/.test(t)), []);
});

test('S3: @tauri-apps 는 widget.ts·ui/desktop-settings.ts 에서만 가져온다', () => {
  const allowed = new Set(['src/widget.ts', 'src/ui/desktop-settings.ts']);
  const found = files(src)
    .filter((f) => !allowed.has(relative(root, f)))
    .flatMap((f) => imports(f).filter((s) => s.startsWith('@tauri-apps/')).map((s) => `${relative(root, f)} -> ${s}`));
  assert.deepEqual(found, []);
});
