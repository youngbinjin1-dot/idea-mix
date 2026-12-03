// Pages 배포본을 _site/에 만든다. GitHub 시크릿 GEMINI_API_KEY와 저장소 변수 GEMINI_MODEL을
// HTML의 자리표시자에 넣는다. 저장소 원본 파일은 바꾸지 않는다.
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';

const source = '아이디어 믹스.html';
const key = (process.env.GEMINI_API_KEY || '').trim();
const model = (process.env.GEMINI_MODEL || '').trim() || 'gemini-flash-latest';

if (key && !/^[A-Za-z0-9_-]{20,}$/.test(key)) {
  console.error('GEMINI_API_KEY 형식이 올바르지 않습니다.');
  process.exit(1);
}
if (!/^[a-z0-9.-]+$/.test(model)) {
  console.error('GEMINI_MODEL은 영문 소문자, 숫자, 점, 하이픈만 쓸 수 있습니다.');
  process.exit(1);
}

let html = readFileSync(source, 'utf8');
function fill(placeholder, value) {
  const count = html.split(placeholder).length - 1;
  if (count !== 1) {
    console.error(`${placeholder} 자리표시자가 ${count}개 있습니다(1개여야 함).`);
    process.exit(1);
  }
  html = html.replace(placeholder, () => value);
}
// 키가 없으면 자리표시자를 그대로 두어 예시 응답 모드로 배포한다.
if (key) fill('__GEMINI_API_KEY__', key);
else console.warn('::warning::GEMINI_API_KEY 시크릿이 없어 예시 응답 모드로 배포합니다.');
fill('__GEMINI_MODEL__', model);

mkdirSync('_site', {recursive: true});
writeFileSync('_site/index.html', html);
writeFileSync('_site/.nojekyll', '');
console.log(`_site/index.html 생성 (Gemini ${key ? '연결' : '미연결'}, 모델 ${model})`);
