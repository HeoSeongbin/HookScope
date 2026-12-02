# 실행 및 확인 가이드

## 새 개발 환경
Node.js 24.12 이상, Docker Compose v2의 `up --wait`를 지원하는 Docker Desktop/Linux Engine, Chromium 실행 환경이 필요하다. 저장소 루트에서 실행한다.

```powershell
npm ci
npx playwright install chromium
npm run verify
npm run verify:clean
```

Linux CI에서 Chromium 시스템 라이브러리까지 설치하려면 `npx playwright install --with-deps chromium`을 사용한다. `verify`는 TypeScript(앱과 E2E 포함) → ESLint → Vitest → Production Build 순서이며 실패하면 즉시 중단한다.

`verify:clean`은 `.env` 없이 실행한다. 매번 무작위 임시 Compose 프로젝트와 키·DB 암호를 만들고, 빈 PostgreSQL/Redis 볼륨에서 이미지 빌드 → 5개 서비스 healthy → migration 재실행 → 실제 DB smoke 7종 → Chromium E2E를 수행한다. 자격 증명은 자식 프로세스 환경으로만 전달하며 출력하지 않는다. 정상 종료와 처리된 오류에서는 자기 임시 컨테이너/볼륨만 제거한다. 운영용 `hookscope` 프로젝트와 기존 DB 볼륨에는 접근하지 않는다. 강제 프로세스 종료 시에는 출력된 임시 프로젝트 이름을 확인해 별도로 정리해야 한다.

임시 호스트 포트는 frontend 18088, API 13000, PostgreSQL 15432, Redis 16379다. 포트 충돌은 실패로 표시하며 기존 서비스를 중지하지 않는다. 프론트 포트만 바꿀 때는 PowerShell에서 `$env:HOOKSCOPE_TEST_PORT='18089'`를 지정한다. 나머지 임시 포트를 사용하는 프로그램은 별도로 확인한다.

결과는 `frontend/playwright-report/`와 `frontend/test-results/`에 남는다. 버전 관리되는 `docs/screenshots/`를 덮어쓰지 않는다. 인증 화면/사용자 키가 기록되지 않도록 자동 trace/video/실패 screenshot은 비활성화하고, 키 표시를 닫은 명시적 화면만 촬영한다. 결과물은 Git 및 Docker 빌드에서 제외한다.

## 일반 개발 환경
README의 `.env.example` 복사·키 설정·`docker compose up -d --build`를 따른다. ADMIN_KEY와 POSTGRES_PASSWORD는 실제 사용할 임의 값으로 바꾸고 커밋하지 않는다. 앱은 기본적으로 localhost:8088이며 모바일에서는 `Endpoint 선택`으로 생성/검색 메뉴를 연다.

기존 Compose에 대해 브라우저 테스트만 실행하려면:

```powershell
npm run test:e2e
```

기본 키는 루트 `.env`에서 읽는다. CI/다른 실행 환경은 `ADMIN_KEY`와 `E2E_BASE_URL` 환경변수를 제공할 수 있다. 환경변수 키가 우선하며 URL은 자격 증명/경로/query 없는 HTTP(S) origin이어야 한다. 이 명령은 실제 Endpoint와 요청을 만들므로 일회용 검증 환경을 권장한다. 신규 Phase 9 시나리오는 자신의 종료 이력을 정리하지만 과거 시나리오 일부는 fixture를 남긴다.

## 기능 확인 순서
1. 관리 콘솔에 로그인하고 `확인용 Webhook` Endpoint를 생성한다. URL은 수신 전용이며 관리 인증으로 쓰지 않는다.
2. README의 `docs/curl-sample.json` 전송 예제로 JSON 요청을 보낸다. 200/requestId와 실시간 목록 갱신을 확인한다. Raw와 Parsed는 다르며 서명 검증에는 원본 바이트를 쓴다.
3. 수신 URL에 `?tag=one&tag=two`를 붙여 전송하고 Query의 두 값과 Headers 마스킹을 확인한다. Body/Raw/JSON Tree를 비교하고 원본 `.bin`을 다운로드한다.
4. 검색에서 Method/기간을 적용하고 새 요청을 보낸다. 조건이 유지되는지 확인한다. Dark/Light/System, 모바일 메뉴, 방향키·Home/End 탭 전환도 확인한다.
5. `응답·테스트`에서 CUSTOM 422/text/plain을 저장하고 Test Sender로 보낸다. 실제 HTTP 422와 DB 저장 성공을 구분하고 TEST 배지와 응답 스냅샷을 확인한다. 설정은 DEFAULT로 돌린다.
6. 원본을 선택하고 `Replay`에서 최대 시도 1회로 실행한다. Worker 성공 → 시도 수신 상세 → 원본 바이트를 확인한다. 외부 URL 전송은 없다.
7. `통계 분석`에서 해당 Endpoint의 수신/예정 오류/시간 분포를 확인한다. 캡처 준비 시간과 Replay 관측 HTTP 시간을 구분한다.
8. `보안·운영`에서 별도 사용자 키를 발급하고 즉시 안전하게 보관한 뒤 표시를 닫는다. 별도 브라우저로 로그인해 자기 Endpoint만 보이는지 확인한다. 운영 정책·URL 교체·감사는 테스트용 Endpoint에서만 확인한다.
9. 삭제 전 Replay가 종료됐는지 확인한다. 테스트용 Endpoint만 삭제하고 로그아웃한다. 운영 한도·보관 정책을 테스트 편의상 해제하지 않는다.

자동 Phase 9 시나리오는 바이너리 수신 → 브라우저 다운로드 바이트 비교 → 실제 Worker Replay → Base64/중복 Query/파싱 없음 확인 → 종료 이력 삭제를 수행한다.

## 문제 해결
| 증상 | 확인 및 조치 |
| --- | --- |
| Docker API 연결 실패 | Docker Desktop의 Linux Engine을 시작하고 다시 실행한다. |
| 3000/5432/8088 포트 충돌 | 일반 Compose는 API_PORT/POSTGRES_PORT/FRONTEND_PORT를 조정한다. 프론트 주소와 FRONTEND_ORIGIN을 함께 맞춘다. |
| 관리 API 429 / E2E 대기 | 같은 프록시 IP의 한도를 공유한다. fixture는 다음 창을 최대 65초 기다린다. 한도를 늘려 우회하지 않는다. |
| 요청은 저장됐으나 목록에 없음 | 검색 조건과 Endpoint를 확인하고 수동 갱신한다. Socket은 best effort이며 REST가 기준이다. |
| Replay UNKNOWN | 전송 결과가 불확실하다. 수신 기록을 확인하고 자동 재실행 성공으로 해석하지 않는다. |
| 이력 삭제 409 | 진행 중 Replay를 종료/취소한 뒤 다시 시도한다. FK를 직접 제거하지 않는다. |
| 테스트 TCP EACCES | 실행 환경의 로컬 TCP 허용 상태를 확인한다. DB 오류나 기능 성공으로 대체하지 않는다. |

검증 범위와 실제 실행 결과는 [VERIFICATION.md](VERIFICATION.md), 공개 운영의 미검증 사항은 [SECURITY.md](SECURITY.md)를 참고한다.
