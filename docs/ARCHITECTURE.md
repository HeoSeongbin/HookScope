# Phase 1–9 아키텍처

## 수신과 재전송의 책임 경계
```mermaid
flowchart LR
  Client[외부 발신자] --> Ingest[수신 및 Raw/Parsed 분리]
  UI[React 콘솔] --> Auth[신원 및 소유권 검사]
  Auth --> Read[조회 및 운영 API]
  Read --> DB[(PostgreSQL)]
  Ingest -->|트랜잭션 저장| DB
  Ingest -->|커밋 후 식별자| Socket[권한 확인 Socket Room]
  Socket -->|REST 동기화| UI
  Auth --> Replay[Replay 서비스]
  Replay -->|Job 및 감사 영속화| DB
  Replay -->|작업 ID 전달| Redis[(Redis / BullMQ)]
  Redis --> Worker[별도 Worker]
  Worker -->|시도 예약 및 관측 결과| DB
  Worker -->|서명된 자체 HTTP / redirect 금지| Ingest
```

```mermaid
sequenceDiagram
  participant U as 인증된 사용자
  participant A as Replay API
  participant D as PostgreSQL
  participant Q as Redis
  participant W as Worker
  participant H as 자체 수신 API
  U->>A: 원본 ID + 멱등 키
  A->>D: 소유권·quota 확인 + Job/감사 commit
  A->>Q: Job ID enqueue
  A-->>U: 202 / enqueuePending 여부
  Q->>W: Job ID
  W->>D: 잠금 + 시도/Request ID 예약
  W->>H: Raw 바이트 + 중복 Query + 출처 증명
  H->>D: quota + 고유 시도 수신 commit
  H-->>W: 실제 HTTP 응답
  W->>D: 관측 응답/오류 + 종료 또는 제한 재시도
```

Redis 전달 실패는 DB Job을 지우지 않고 조정자가 복구한다. 수신 저장 실패는 성공 응답하지 않으며 Socket 실패는 이미 커밋된 기록을 되돌리지 않는다. 이 흐름을 `verify:clean`의 독립 DB/큐와 브라우저 시나리오로 검증한다.

## Phase 8 화면 및 이벤트 비용
consolePolicy.ts는 화면/테마/안전한 API 오류, useTheme.ts는 시스템 감지와 선호 저장을 담당한다. main.tsx는 화면 전환·목록·선택을 관리하고 도구/Replay/통계/운영은 lazy import한다. 숨겨진 주기 조회를 중단하고 모니터 복귀 시 dirty 수신을 REST로 동기화한다. 원본/파싱 데이터와 30건 페이지 API는 유지한다.
authorizedFanout.ts는 한 이벤트 안에서만 동일 키 인증 및 동일 사용자 권한 조회를 합친다. 매 이벤트에서 새 DB 검사를 하고 실패 시 전달하지 않는다. 0007은 요청/Replay/감사의 안정 정렬용 작은 복합 인덱스만 추가한다. consoleSmoke.ts는 자체 SQL fixture를 생성하고 정리하며 실제 HTTP 수신 부하 측정과 구분한다.

## Phase 7 신원·운영 경계
securityPolicy.ts는 신원/정책 입력 계약, securityService.ts는 bootstrap/해시 사용자 키 인증·scoped Repository·관리 변경·감사를 담당한다. app.ts는 인증 전 IP 제한→신원 확인→사용자 제한→자원 소유권 확인→관리 handler 순서다. 공개 수신은 별도 토큰 경로를 유지한다. analyticsRepository의 owner 조건도 신원에서만 전달한다.

capturePolicy.ts는 Endpoint 행 잠금 안에서 상태·소유자 활성·만료·최근 1분 건수·보관 건수·원본 Body 합계를 검사한다. 일반/TEST 저장과 Replay store가 같은 함수를 호출한다. audit.ts는 같은 DB 트랜잭션에 허용된 metadata만 쓴다. Replay 생성은 Endpoint 행 잠금 후 Job을 저장하여 이력 삭제와 경합해도 FK가 깨지지 않게 한다. 종료 Job 삭제→Attempt 정리→Request 삭제 순서를 유지하고 미완료 Job에서는 전체 삭제를 거부한다.

retention.ts는 advisory lock, Endpoint SKIP LOCKED 및 20×100 제한 배치로 만료 요청을 정리한다. Job 원본/시도 수신은 pin한다. server.ts가 60초마다 호출하고 cleanup.ts CLI도 같은 함수를 사용한다. 90일 감사 정리는 배치 500개다. 기존 Endpoint retention null은 유지하고 신규만 7일 기본값이다.

Socket은 handshake/구독/전달 시 신원을 확인한다. 사용자별 내부 Room으로 폐기된 키의 연결을 끊고 10초 재확인도 수행한다. 인증/권한 DB 조회 실패 시 발행하지 않는다. IP handshake Map은 1분·10000개로 제한한다. 기존 best-effort 저장 이후 알림 경계는 유지한다.

SecurityCenter.tsx는 사용자 키 1회 표시·정책·URL 회전·전체 삭제·감사 UI다. 401에서 main.tsx는 키·Endpoint·상세·검색 등 화면 상태를 비운다. explicit 삭제 이후 기존 상세도 제거한다. consoleTest.ts는 운영 RateLimit 창을 지키며 테스트를 실행한다. 서버 한도를 테스트용으로 완화하지 않는다.

## Phase 6 Analytics 경계
analyticsPolicy.ts는 최대 31일의 from/to 검증과 서버 응답 계약, analyticsRepository.ts는 metadata만 반환하는 동일 스냅샷 PostgreSQL 집계를 담당한다. app.ts는 기존 관리 인증 후 전역 Dashboard 또는 검증한 Endpoint 하나를 전달하며 server.ts에서 실제 Repository를 주입한다. 수신·저장·Socket·Replay 실행 경로에 집계 쓰기를 추가하지 않는다.

REPEATABLE READ READ ONLY에서 전체 보관 건수·기간 건수·Method/예정 Status/출처·UTC hour·최근 5건·Endpoint 상위 10개·캡처 준비 시간·Replay 실제 시간을 조회한다. 모든 조건은 파라미터로 바인딩하고 쿼리별 5초 timeout을 둔다. 빈 시간만 generate_series로 0을 채우며 측정 없는 평균/P95는 null이다. 전체 HTTP 응답 시간을 기존 준비 시간으로 대체하지 않는다. 0005는 전역 수신 시간과 Replay 시도 시작 시간 인덱스만 추가한다.

AnalyticsPanel.tsx는 독립 조회 범위/기간과 15초 활성 탭 polling, 이전 조회 무시, SVG 차트·동일 수치 표·비율 막대·최근 상세 링크를 담당한다. 전체 Dashboard에서 다른 Endpoint의 요청을 열면 해당 Endpoint와 상세를 선택한다. analyticsTypes.ts는 frontend 이미지가 서버 소스에 의존하지 않는 REST DTO다. 새 차트 라이브러리·Redis 캐시·새 Socket Room은 추가하지 않는다.

## Phase 5 재전송 경계
replayPolicy.ts는 입력·안전한 Header·고정 내부 origin·HMAC·결과 분류, replayTransport.ts는 실제 HTTP 및 5초/16KiB 제한을 담당한다. replayService.ts는 관리 API 조합과 durable outbox 조정, replayRepository.ts는 PostgreSQL 작업/시도/중복 수신 트랜잭션을 담당한다. replayQueue.ts는 BullMQ 연결과 제한된 enqueue 대기, replayWorker.ts는 실행/재시도 상태, worker.ts/workerHealth.ts는 별도 프로세스와 DB 확인 후 heartbeat를 담당한다.

인증된 생성 → 원본/활성 Endpoint 검증 → DB PENDING → Redis 작업 ID → Worker PG advisory lock → 시도/예약 Request ID 커밋 → 서명된 고정 내부 HTTP → 기존 수신·DB·Socket 흐름 → 실제 관측 응답을 시도/작업에 저장한다. QUEUED/RUNNING/RETRYING/SUCCEEDED/FAILED/CANCELLED/UNKNOWN을 DB가 관리한다. 429/5xx만 최대 3회 재시도하고 불확실 결과는 UNKNOWN이다.

API의 5초 조정자는 같은 queueName의 미완료 50개만 검사한다. Redis 유실/재등록 시에도 DB nextAttemptAt을 지킨다. 동일 시도 수신은 행 잠금·고유 FK로 한 기록에 연결한다. 일반 수신은 Redis를 사용하지 않으며 DB readiness와 Worker heartbeat를 구분한다. Compose는 별도 worker를 추가한 다섯 서비스다. Redis는 로컬 소스 개발용 loopback 6379도 제공한다.

ReplayCenter.tsx는 작업 상태/페이지·취소·시도별 HTTP 결과·원본 비교를 제공하고 활성 탭에서 2초 polling한다. Socket은 기존처럼 수신 메타데이터만 전달하며 작업 상태의 기준은 REST/DB다. EndpointTools와 ReplayCenter의 key를 구분해 컴포넌트 상태를 보존한다.

아래는 Phase 1–4의 유지된 구성이다.

frontend/src/main.tsx: 메모리 내 관리자 키, Endpoint 선택, 수동 REST 조회 및 상세 보기.
frontend/src/useRealtime.ts: Socket 연결·구독·재연결·정리 및 REST 재조회 예약.
frontend/src/realtimeEvents.ts: 제한된 ID 집합으로 알림 중복·Endpoint 검증.
frontend/src/RequestFilters.tsx 및 types.ts: 검색 초안·적용값 분리와 시간대 포함 query 직렬화.
frontend/src/RequestInspector.tsx, JsonTree.tsx, inspectorData.ts: 상세 탭·헤더 검색/복사·중복값 표·JSON 트리·표시 마스킹·원본 바이트 다운로드.
frontend/src/EndpointTools.tsx: 선택 Endpoint 응답 설정·자체 HTTP Test Sender·실제 결과와 저장 요청 상세 연결. Endpoint 변경 시 이전 도구 상태를 정리한다.
backend/src/app.ts: HTTP 라우팅·관리 인증·크기 제한·수신/조회 조합.
backend/src/body.ts: Raw Buffer에서 JSON/Text/Form 해석 및 헤더 마스킹.
backend/src/repository.ts: Drizzle CRUD. 테스트에서는 이 경계에 더블 주입.
backend/src/requestFilters.ts: Zod query 검증 및 Endpoint 범위 SQL 조건. 사용자 문자열은 SQL 파라미터로 전달한다.
backend/src/responsePolicy.ts: 응답 스키마 및 요청별 고정 응답 계획.
backend/src/testSender.ts: 입력 검증·자체 숫자 루프백 HTTP 전송·일회용 출처/Request ID·timeout/size/concurrency 제한. app.ts는 인터페이스를 주입받는다.
backend/src/responseSmoke.ts: 실제 PostgreSQL 설정/스냅샷·HTTP 전송·출처·빈 응답·과거 이력 불변 검증.
backend/src/filterSmoke.ts: 실제 HTTP 36건 기반 필터·검색·페이지·원본 바이트 DB 검증, 자체 데이터 정리.
backend/src/schema.ts 및 migrations/0001_initial.sql: 모델 및 초기 PostgreSQL 스키마.
backend/src/server.ts: 환경 설정·시작·종료.
backend/src/auth.ts: HTTP 및 Socket 공통 관리자 키 검증.
backend/src/realtime.ts: Origin/Socket 인증, Endpoint Room 가입, 식별자 알림 발행.
backend/src/smoke.ts: 실제 HTTP→PostgreSQL 검증, 자체 생성 데이터 정리.

공개 수신과 관리 API는 별도 경로 및 인증 경계다. URL을 알고 있어도 기록 조회 권한은 없다. Phase 1은 하나의 개발 관리자이므로 사용자 테이블은 아직 없다.
원본 본문과 Parsed Body는 독립 저장한다. 민감 헤더는 보존 대상에서 제외한다. 원본 수신 URL 토큰은 저장 경로와 로그에서 제거한다. Nginx access log도 비활성화하여 수신 URL을 남기지 않는다.
단일 인스턴스 메모리 Rate Limit은 멀티 인스턴스에서 공유되지 않는다. Redis adapter는 후속 Phase에 연결한다. 수신 라우트는 DB 저장 완료 후 주입된 publish 콜백을 호출하고 실시간 모듈은 해당 Endpoint Room에 식별자 이벤트를 보낸다. 발행 실패는 이미 저장된 기록을 롤백하지 않는다.
브라우저는 Room 가입 확인 뒤 REST를 조회하고 새 알림에서도 현재 페이지를 재조회한다. 이벤트를 목록 데이터로 직접 누적하지 않는다. 재연결·탭 복귀·수동 갱신으로 유실된 알림을 복구할 수 있다. 초기 조회 및 실시간 조회 간 경쟁은 세대 번호로 제어한다.
현재 적용된 필터와 정렬을 실시간 재조회에도 그대로 사용한다. 목록/total은 한 REPEATABLE READ 읽기 전용 트랜잭션의 스냅샷을 사용하며 receivedAt/UUID로 정렬한다. 페이지는 본문 없이 30건만 반환한다. 조건 변경은 페이지/상세를 초기화하며 로그아웃 시 필터도 초기화한다. JSON 표시 마스킹은 데이터 복사본에만 적용하고 Base64 Raw Body 저장값은 변경하지 않는다.

Docker Compose는 nginx 정적 프론트/리버스 프록시, Node HTTP + Socket.IO 서버, PostgreSQL, Redis로 구성한다. nginx와 Vite 모두 /socket.io/ polling 및 WebSocket upgrade를 프록시한다. 컨테이너 API 시작 시 migration을 먼저 실행한다. DB 실패 시 ready 및 수신 API에서 성공을 반환하지 않는다. 실시간 연결에는 별도 DB 테이블이나 스키마 변경이 필요하지 않다.
Phase 4는 webhook_response_configs와 요청별 응답 계획/출처 컬럼을 migration 0002로 추가한다. schema_migrations ledger·advisory lock·트랜잭션으로 미적용 파일만 순서대로 실행한다. 테스트 전송은 같은 API 프로세스의 loopback에만 도달하며 외부 URL 또는 관리 인증 키를 전송하지 않는다. 수신 측은 일회용 내부 증명을 확인하고 기존 저장/알림 흐름에 합류한다. 응답 실패와 저장 실패는 독립적으로 표시하며 스냅샷과 실제 Test Sender 관측 결과를 구분한다.
