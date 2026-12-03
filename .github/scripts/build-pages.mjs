// Pages 배포본을 _site/에 만든다. GitHub 시크릿 GEMINI_API_KEY와 저장소 변수 GEMINI_MODEL을
// HTML의 자리표시자에 넣는다. 저장소 원본 파일은 바꾸지 않는다.
import {mkdirSync, readFileSync, writeFileSync} from 'node:fs';

const source = '아이디어 믹스.html';
// 시크릿에 흔히 같이 붙여 넣는 것(앞뒤 공백·줄바꿈, 따옴표, "GEMINI_API_KEY=")을 걷어 낸다.
const key = (process.env.GEMINI_API_KEY || '').trim()
  .replace(/^GEMINI_API_KEY\s*[=:]\s*/, '')
  .replace(/^(['"])(.*)\1$/s, '$2')
  .trim();
const model = (process.env.GEMINI_MODEL || '').trim() || 'gemini-flash-latest';

if (key && !/^[A-Za-z0-9._-]{20,}$/.test(key)) {
  // 키 값은 출력하지 않고 무엇이 문제인지만 알린다.
  const found = [
    key.length < 20 && `길이 ${key.length}자(20자 이상이어야 함)`,
    /\s/.test(key) && '공백 또는 줄바꿈',
    /['"`]/.test(key) && '따옴표',
    /[=:]/.test(key) && '= 또는 : (이름=값 형태로 넣었는지 확인)',
    /[^\x20-\x7e]/.test(key) && '영문 외 문자',
    /[^A-Za-z0-9._\s'"`=:-]/.test(key.replace(/[^\x20-\x7e]/g, '')) && '그 밖의 기호',
  ].filter(Boolean);
  console.error('GEMINI_API_KEY 형식이 올바르지 않습니다: ' + (found.join(', ') || '알 수 없음'));
  console.error('Google AI Studio에서 복사한 키 값만 시크릿에 다시 넣어 주세요.');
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
