# 가족 대시보드 (Family Dashboard)

벽 태블릿용 가족 대시보드 웹앱입니다. Muse 로그인은 어디에도 없습니다.
정적 프론트(GitHub Pages) + Supabase 백엔드로 동작하고, Supabase를 설정하지 않으면
localStorage 데모 모드로 이 기기 안에서만 저장하며 동작합니다.

## 화면 구성

- 타일 5개: 날씨·오늘 핵심 / 오늘 메뉴 / 오늘 일정 / 마감 D-day / 오늘 할 일·공부
- 엄마 폰 한 줄 입력: 카테고리 칩(오늘 메뉴 · 예린 할 일 · 예준 할 일) + 난이도 칩(1·2·3점, 체크만) + 한 줄 입력
- 포인트: 공부·연습 1~3점, 루틴 0점(체크만). 아이가 탭하면 승인 대기, 부모가 승인하면 적립.
  번 포인트는 차감하지 않습니다. 지갑은 아이별로 따로.
- 환전: 10점 = $1, 100점 = $12 (100점마다 +$2 보너스). 부모 모드에 금요일 정산 화면이 있습니다.
- 요일별 일과표(월~금)는 Supabase `weekday_schedules`에서 그날 체크리스트로 자동 생성됩니다.
  주말은 빈 리스트에서 한 줄 입력으로 추가합니다.

## 접근 방식

- 로그인 없음. 부모 모드(승인·정산·마감 추가)는 가족 PIN으로 엽니다. PIN은 `js/config.js`의 `PARENT_PIN`에서 바꿉니다 (기본값 1234, 배포 전에 꼭 변경).
- `ACCESS_TOKEN`에 추측 어려운 문자열을 넣으면, 처음 방문 때 주소 뒤에 `?k=토큰`이 있어야 입력이 열립니다. 한 번 열린 기기는 기억합니다. 태블릿과 엄마 폰에서 한 번씩 토큰 주소로 열어두면 됩니다.

## 배포 순서

1. **Supabase 프로젝트 만들기**
   - supabase.com에서 본인 계정으로 새 프로젝트를 만듭니다.
   - SQL Editor에서 `supabase/schema.sql` 전체를 실행합니다.
   - 이어서 `supabase/seed.sql`을 실행합니다 (요일별 일과표 시드).
   - Settings > API에서 Project URL과 anon public key를 복사합니다.

2. **설정 채우기**
   - `js/config.js`에 `SUPABASE_URL`, `SUPABASE_ANON_KEY`를 넣고, `PARENT_PIN`을 바꾸고, 원하면 `ACCESS_TOKEN`을 정합니다.
   - 이 파일들을 그대로 GitHub 저장소에 올립니다. (anon key는 공개 전제의 키입니다. service_role 키는 절대 넣지 마세요.)

3. **GitHub Pages 켜기**
   - youngmma 계정의 저장소에 이 폴더 내용을 푸시합니다.
   - 저장소 Settings > Pages에서 배포 브랜치를 선택해 Pages를 켭니다.
   - 발급된 주소(예: `https://youngmma.github.io/<repo>/`)가 보드 주소입니다.

4. **태블릿/폰에서 열기**
   - 태블릿: Fully Kiosk의 Start URL에 보드 주소를 넣습니다. Fully 자체 스크린세이버는 끄고, 스크린세이버는 태블릿 자체 기능이 담당합니다.
   - 엄마 폰: 보드 주소를 열고 홈 화면에 추가합니다. 토큰을 썼다면 토큰 포함 주소로 한 번 열어주세요.

## 데모 모드

`config.js`의 Supabase 값이 비어 있으면 데모 모드입니다.
일과표 시드는 `supabase/seed.sql`을 읽어 localStorage에 넣고, 모든 데이터는 그 기기에만 저장됩니다.
기기를 바꾸면 데이터가 따라가지 않으니, 실제 운영은 Supabase 연결 후 하세요.

## 파일 구성

- `index.html`, `css/style.css`, `js/app.js`, `js/config.js` — 앱 본체
- `supabase/schema.sql` — 테이블(menus, tasks, weekday_schedules, point_ledger, payouts, deadlines) + RLS 정책 초안
- `supabase/seed.sql` — 요일별 일과표 시드 (가족 데이터는 코드가 아니라 이 파일/DB에만 있습니다)
- `manifest.webmanifest`, `sw.js`, `offline.html`, `icons/` — PWA 키트

© 2026 Young Ma Studio
