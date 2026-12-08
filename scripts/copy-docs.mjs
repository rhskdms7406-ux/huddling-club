// docs/의 마크다운을 public/docs/로 복사해서 /docs/ 문서 사이트에서 읽을 수 있게 한다.
import { cpSync, readdirSync } from 'node:fs';

for (const file of readdirSync('docs')) {
  if (file.endsWith('.md')) cpSync(`docs/${file}`, `public/docs/${file}`);
}
