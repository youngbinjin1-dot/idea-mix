# 아이디어 믹스

아이디어에 마우스를 올려 **폴더에 저장**을 누르면 내 브라우저의 아이디어 폴더에 보관할 수 있습니다.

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

### 한국경제 뉴스 근거(RAG)

`Deploy Pages`는 3시간마다 다시 돌며 한국경제 사회·경제·IT·생활 RSS를 모아 사이트의 `news.json`으로 올린다. 이전 배포본의 기사를 이어 받아 최근 30일(최대 2,000건)을 쌓는다. 제목, 원문 페이지의 요약 문구, 원문 링크만 저장하고 본문은 저장하지 않는다.

앱은 메시지·기준 아이디어·저장한 주제로 기사를 검색해 프롬프트에 넣는다. **사회문제 연관성**이 근거 반영 강도를 정한다.

| 사회문제 연관성 | 찾는 기사 | 생성 규칙 |
| --- | --- | --- |
| 0~19 | 없음 | 기사를 쓰지 않는다 |
| 20~49 | 최대 2건 | 관련 있으면 참고만 |
| 50~69 | 최대 3건 | 아이디어 중 1개 이상은 기사 속 문제에서 출발 |
| 70~89 | 최대 4건 | 모든 아이디어가 기사 속 사회문제·영향받는 사람에서 출발 |
| 90~100 | 최대 5건 | 위와 같고, 기사 속 상황을 구체적으로 쓰며 기사에 없는 수치는 쓰지 않음 |

70 이상에서 주제와 맞는 기사가 없으면 사회문제를 다룬 최근 기사를 대신 주고, 주제와 이어지지 않으면 관련 기사가 없다고 알리게 한다. 아이디어마다 근거 기사를 따로 기록해 **인용 자료**와 **원문 보기** 링크로 보여 준다. HTML 파일을 직접 열면 `news.json`이 없어 기사 근거 없이 동작한다.

### 실행 모드

| 열린 방식 | 응답 |
| --- | --- |
| Pages 배포 주소 (키 등록됨) | Gemini |
| Pages 배포 주소 (키 없음) | 예시 응답 |
| HTML 파일 직접 열기 | 예시 응답 |
| claude.ai 아티팩트 | Claude |

채팅 메뉴 아래 **응답: Gemini** 버튼으로 예시 응답과 전환할 수 있다. 키 오류, 리퍼러 제한, 한도 초과 시에는 원인을 알리고 그 요청만 예시 응답으로 보여 준다.
