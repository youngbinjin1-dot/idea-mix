# 아이디어 믹스

데스크톱 브레인스토밍 웹앱. 화면은 `아이디어 믹스.html` 한 파일이고, 요구사항은 [`아이디어 믹스_prd.md`](아이디어%20믹스_prd.md)에 있다.

## Gemini 연결 (GitHub Pages)

`main`에 푸시하면 `Deploy Pages` 워크플로가 저장소 시크릿의 Gemini 키를 HTML에 넣어 Pages에 배포한다. 저장소의 HTML 원본에는 키가 없다.

### 운영자가 한 번 설정

1. **Settings → Secrets and variables → Actions → New repository secret**에 `GEMINI_API_KEY`를 등록한다. 키는 [Google AI Studio](https://aistudio.google.com/apikey)에서 발급한다.
2. (선택) 같은 화면 **Variables** 탭에 `GEMINI_MODEL`을 등록한다. 비우면 `gemini-flash-latest`를 쓴다.
3. **Settings → Pages → Build and deployment → Source**를 **GitHub Actions**로 바꾼다.
4. **Actions → Deploy Pages → Run workflow**로 처음 배포한다.

### 키 노출 주의

Pages는 정적 호스팅이라 브라우저가 Gemini를 직접 부른다. 배포된 페이지 소스를 보면 **누구나 키를 볼 수 있다.** 반드시 아래처럼 키를 제한한다.

- [Google Cloud Console → API 및 서비스 → 사용자 인증 정보](https://console.cloud.google.com/apis/credentials)에서 해당 키를 연다.
- **애플리케이션 제한사항 → 웹사이트**를 고르고 `https://youngbinjin1-dot.github.io/*`만 추가한다.
- **API 제한사항**에서 **Generative Language API**만 허용한다.
- 무료 등급 키를 쓰고, 결제가 연결된 프로젝트의 키는 쓰지 않는다.

리퍼러 제한은 브라우저 밖에서 위조할 수 있으므로 완전한 보호는 아니다. 공개 운영 전에는 키를 서버(예: Cloudflare Worker) 뒤로 옮긴다.

### 실행 모드

| 열린 방식 | 응답 |
| --- | --- |
| Pages 배포 주소 (키 등록됨) | Gemini |
| Pages 배포 주소 (키 없음) | 예시 응답 |
| HTML 파일 직접 열기 | 예시 응답 |
| claude.ai 아티팩트 | Claude |

채팅 메뉴 아래 **응답: Gemini** 버튼으로 예시 응답과 전환할 수 있다. 키 오류, 리퍼러 제한, 한도 초과 시에는 원인을 알리고 그 요청만 예시 응답으로 보여 준다.
