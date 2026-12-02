# Architecture Decision Records

## ADR-029 · 기존 DB와 분리된 새 환경 검증 (채택, Phase 9)
기존 개발 DB와 자격 증명을 재사용하지 않고 검증 실행마다 무작위 Compose 프로젝트·키·암호와 빈 볼륨을 생성한다. 기본 호스트 포트는 별도 대역이며 컨테이너 내부 주소·포트·외부 HTTP 제한은 유지한다. 실패 즉시 중단하고 finally에서 해당 실행이 생성한 프로젝트/볼륨만 정리한다. 프로젝트 이름은 외부 입력으로 받지 않는다. 일반 Compose의 기존 호스트 포트 기본값은 유지한다.
E2E는 환경변수 키 우선·선택적 로컬 파일 fallback과 검증된 origin을 사용한다. 공통 RateLimit fixture를 모든 시나리오에 적용하고 테스트 코드도 타입 검사한다. 스크린샷은 버전 문서를 덮어쓰지 않고 별도 결과 경로에 쓴다. trace/video/자동 실패 screenshot은 비활성화하고 키 표시를 닫은 명시적 화면만 기록한다. CI는 같은 일회용 명령을 사용하되 로컬 성공과 원격 Actions 실행 여부를 구분한다. 제품 수신·DB 저장·알림·Replay 코드와 DB 스키마는 변경하지 않는다.

## ADR-026 · 화면별 워크스페이스와 테마 (채택, Phase 8)
모니터/통계/도구/Replay/운영을 ARIA tablist와 방향키·Home/End 탐색으로 분리한다. 첫 방문 때 모듈을 지연 로딩하고 방문한 화면은 숨겨 입력 상태를 보존한다. Analytics/Replay 주기 조회는 활성 화면에서만 수행하며 숨겨진 모니터의 수신 이벤트는 dirty 표시 후 복귀 시 REST로 동기화한다. Mutation은 탭을 바꿔도 완료 처리를 유지한다. Endpoint 목록은 초기/수동/변경 시에 읽는다.
테마는 CSS 변수와 시스템 감지로 적용하고 localStorage에는 허용된 테마 값만 저장한다. 관리 키는 메모리에만 둔다. 외부 폰트 요청을 제거하고 모바일 메뉴 포커스·Escape·본문 바로가기·focus·reduced-motion을 제공한다. 대비 표본과 키보드 테스트를 전체 접근성 인증으로 표현하지 않는다.

## ADR-027 · 이벤트 안에서만 권한 조회 중복 제거 (채택, Phase 8)
Socket publish의 동일 자격 증명 인증과 동일 신원/Endpoint 조회를 이벤트별 Promise Map으로 합친다. 다른 키는 같은 사용자라도 별도로 인증한다. 캐시는 이벤트마다 폐기하며 다음 전달에서 DB 폐기/소유권을 다시 검사한다. 오류/권한 거부는 전달하지 않고 연결을 끊는다. 본문을 이벤트에 넣거나 수신·저장·알림 경계를 합치지 않는다. 20개 동일 키 연결에서 인증/소유권 조회가 각각 1회임을 더블로 검증하고 실제 격리는 PostgreSQL/Socket smoke로 재검증한다.

## ADR-028 · 제한된 목록과 비용 기반 인덱스 검증 (채택, Phase 8)
요청 30건 서버 페이지와 원문 없는 목록을 유지하고 Endpoint DOM을 40개 단위로 표시한다. 0007은 요청/Replay의 Endpoint+시각+UUID 및 감사의 owner/target+시각+UUID 인덱스 4개를 추가한다. Raw Body나 무제한 텍스트를 INCLUDE하지 않고 기존 인덱스도 제거하지 않는다. 부분 문자열 검색용 확장과 cursor API는 도입하지 않는다.
SQL 5,000건과 EXPLAIN ANALYZE로 검증한다. 첫 페이지는 새 인덱스, 깊은 OFFSET 페이지는 소규모 테이블에서 순차 스캔+정렬이 선택됐다. 계획을 강제하거나 실행 시간의 작은 차이를 일반적인 성능 개선으로 표현하지 않는다. 인덱스 유효성과 페이지/필터/정렬 결과를 검증하고 계획은 관측값으로 남긴다.

## ADR-022 · 관리자 발급 사용자 키와 bootstrap 호환 (채택, Phase 7)
기존 ADMIN_KEY 로그인을 유지하면서 사용자별 256bit 난수 키를 관리자만 발급한다. 무작위 비밀값이므로 SHA-256 해시만 저장하고 30일 만료·재발급·비활성화를 지원한다. 비밀번호/공개 가입/쿠키 세션은 이번 범위에 추가하지 않는다. 기존 Endpoint를 보호된 bootstrap 계정에 연결하고 일반 사용자는 본인 소유 범위만 관리한다. 공개 수신 토큰은 신원으로 인정하지 않는다. 이 설계를 공개 회원가입 시스템 구현으로 표현하지 않는다.

## ADR-023 · 소유권을 REST·Socket·Replay·Analytics에 함께 적용 (채택, Phase 7)
인증 후 scoped Repository로 목록·상세·설정·테스트를 제한하고 Replay ID도 원본 Endpoint 소유권을 검사한 뒤 처리한다. 전역 Analytics SQL에도 owner 조건을 바인딩한다. Socket은 handshake/구독뿐 아니라 전달 시에도 DB 신원을 확인하여 폐기된 키로 이벤트가 계속 흐르지 않게 한다. 관리 API 폐기는 연결을 끊고 10초 재확인도 유지한다. DB 오류는 권한 허용으로 대체하지 않는다. Express가 경로 대소문자를 구분하지 않으므로 자원 경로 검사에도 같은 규칙을 적용한다. 대소문자 변형 5개 회귀를 추가해 소문자 전용 검사 우회를 막았다.

## ADR-024 · 원자적인 수신/Replay 한도와 보존 정리 (채택, Phase 7)
Redis 장애와 일반 수신의 독립성을 유지하려고 Endpoint 한도는 PostgreSQL 행 잠금과 저장 건수/Body 합계로 계산한다. 일반·TEST·REPLAY에 같은 경계를 적용한다. 별도 작업 이력도 Endpoint당 1000개로 제한하고 기존 멱등 키는 한도에서도 반환한다. 신규 보관 기본값은 7일이지만 기존 Endpoint는 null로 유지하여 migration 자체가 과거 요청을 삭제하지 않게 한다. 정리는 60초 주기 제한 배치이고 모든 Replay 원본/연결된 수신을 pin한다. 전체 이력 삭제만 종료 Job/Attempt까지 함께 정리하며 미완료 작업에서는 거부한다. 이로 인해 보관 기간보다 오래 남는 pin과 용량 한도 차단을 UI/문서에 설명한다.

## ADR-025 · 트랜잭션 감사와 실제 운영 한도를 지키는 검증 (채택, Phase 7)
관리 변경과 Replay 생성/취소를 동일 DB 트랜잭션에 감사 metadata로 남긴다. 본문·응답 본문·키/해시/토큰을 제외하고 삭제 후에도 대상 UUID와 건수는 남긴다. 감사는 90일 보관하며 tamper-proof라고 주장하지 않는다. 공유 프록시 IP에서 전체 E2E가 관리 한도를 소진한 것을 확인했다. 한도를 늘리는 대신 RateLimit 헤더와 테스트 fixture로 새 창을 기다리도록 했다. 과거 Analytics 시간 fixture는 테스트 Endpoint의 보관을 null로 정해 배경 정리와 경쟁하지 않게 한다.

## ADR-019 · 읽기 전용 동일 스냅샷 Analytics (채택, Phase 6)
수신 경로에 집계 쓰기나 Redis 캐시를 추가하지 않고 PostgreSQL의 실제 수신/시도 행을 집계한다. Endpoint별 또는 단일 관리자의 전체 권한 범위를 SQL에 바인딩하고 REPEATABLE READ READ ONLY에서 합계·분포·최근 목록을 함께 읽는다. 기간은 최대 31일, 시작 포함/종료 미포함, UTC hour 기준으로 고정하고 빈 버킷만 0으로 채운다. metadata만 반환하며 쿼리별 5초 timeout과 시각 인덱스를 적용한다. 전체 보관 건수 쿼리와 장기 검색의 대규모 부하 성능은 미검증이다.

## ADR-020 · 예정 응답·캡처 준비·관측 HTTP 시간 분리 (채택, Phase 6)
기존 responseStatus/durationMs는 예정 응답과 저장 전 준비 시간을 뜻하므로 업무 실패율이나 실제 응답시간으로 재해석하지 않는다. 예정 4xx/5xx와 파싱 오류를 분리 집계하고 겹칠 수 있음을 명시한다. 캡처 준비 평균/P95와 Replay Worker의 관측 시간 평균/P95를 구분한다. Replay는 startedAt 기준이며 측정값이 있는 시도 수를 제공하고 비어 있으면 null을 유지한다. 새 wire latency 측정이나 과거 수치 backfill은 추가하지 않는다.

## ADR-021 · 의존성 없는 통계 시각화와 검증 (채택, Phase 6)
SVG 시간 차트와 HTML 비율 막대·수치 표로 745개 이하 버킷을 표시한다. 표를 함께 제공해 차트의 수치를 확인할 수 있게 한다. 기존 수신 Socket Room을 전체 통계 알림에 재사용하지 않고 활성 화면에서 15초 REST 조회/수동 갱신을 수행한다. 로컬 빌드만으로 드러나지 않은 Docker frontend의 서버 타입 경로 의존을 제거하고 독립 REST DTO를 둔다. 실제 PostgreSQL smoke는 실제 HTTP 수신 후 경계 시각/상태/시도 fixture를 DB에 명시적으로 설정하며 사용자 화면용 가짜 데이터를 생성하지 않는다.

## ADR-016 · PostgreSQL 작업 이력과 Redis 전달 분리 (채택, Phase 5)
작업/시도/원본 연결과 멱등성은 PostgreSQL이 관리하고 BullMQ에는 replayId만 저장한다. PENDING을 먼저 커밋하고 enqueue 실패는 대기 상태로 남긴다. 조정자가 5초마다 같은 큐 namespace의 미완료 작업을 복구한다. 세션 advisory lock, 작업 행 잠금, 시도 번호·예약 Request ID·replayAttemptId 고유 제약을 함께 사용한다. 큐 ID만으로 exactly-once를 주장하지 않는다.
실제 smoke에서 서로 다른 큐의 조정자가 작업을 가져가 백오프가 짧아지는 문제를 발견했다. 적용한 0003을 수정하지 않고 0004로 queueName과 nextAttemptAt을 영속화했다. Worker 시작도 DB의 재시도 시각을 검사하므로 큐 유실/재등록이 재시도 제한을 우회하지 못한다.

## ADR-017 · 서명된 자체 Endpoint Replay (채택, Phase 5)
별도 Worker와 API 사이에서는 메모리 일회용 토큰을 공유할 수 없다. HMAC을 시도/예약 Request ID/Endpoint/Method/원본 본문 해시/정규화 Query에 결합하고 활성 DB 상태도 검사한다. 관리자 키는 전송하지 않으며 예약 Header는 이력에서 제거한다. 고정 내부 origin과 원본 Endpoint만 허용하고 사용자 URL·인증/쿠키/연결 Header·redirect를 배제한다. DB 오류의 SQL/본문 파라미터가 Redis failedReason에 남지 않게 Worker 오류를 고정 코드로 치환한다.

## ADR-018 · 불확실한 결과와 제한된 재시도 (채택, Phase 5)
429/5xx의 확인된 응답만 최대 3회, 1초·2초 백오프로 재시도한다. timeout/전송 실패/중단된 RUNNING은 실제 수신 여부가 불확실하므로 UNKNOWN으로 종료한다. 대기 작업만 취소하며 실행 중 취소로 전송 중단을 약속하지 않는다. 실제 HTTP 응답·시도 소요시간은 Worker 이력에, 수신 예정 응답은 기존 요청 snapshot에 분리한다. signed 중복 수신은 시도 행 잠금으로 하나만 저장한다. Redis 중단에도 일반 수신과 DB readiness를 유지하며 Worker heartbeat는 별도로 점검한다.

## ADR-001 · Express 5와 Drizzle (채택)
HTTP 수신 및 미들웨어 경계를 명시하기 위해 Express를 사용한다. 작은 Phase 1 모델과 PostgreSQL JSONB를 직접 다루고 SQL 마이그레이션을 검토하기 위해 Drizzle을 선택한다. npm audit 결과에 따라 Drizzle 0.45.4와 Vitest 5.1.0으로 상향했다.

## ADR-002 · 단일 로컬 관리자와 공개 토큰 분리 (Phase 1, ADR-022로 확장)
ADMIN_KEY로 모든 관리 API를 보호하고 24바이트 난수 publicToken은 수신 식별에만 사용한다. Phase 1에서는 공유 키 정책이었으며 Phase 7에서 ADR-022의 사용자 키/소유권으로 확장했다.

## ADR-003 · 원본 바이트 및 중복값 (채택)
express.raw inflate:false와 Base64 text 저장으로 UTF-8 정규화 없이 원본 바이트를 복구한다. JSON 파싱 실패도 정상 기록한다. 중복 헤더는 쌍 배열, Query/Form은 값 배열. 민감 헤더는 저장 전 제거하므로 헤더 원문 전체 보존보다 비밀 보호를 우선한다.

## ADR-004 · 실시간·Redis·Replay (부분 채택)
PostgreSQL을 기록의 기준으로 유지한다. Phase 2의 인증 Room과 REST 동기화, Phase 5의 BullMQ Internal Replay Worker를 구현했다. Socket.IO Redis adapter 및 공유 limiter는 아직 제공하지 않는다.

## ADR-008 · 인증된 단일 Endpoint Room (채택, Phase 2)
REST와 Socket에 공통 상수 시간 관리자 키 검증을 적용한다. Socket handshake.auth로 키를 전달하고 URL/query/localStorage에는 보관하지 않는다. 공개 수신 토큰은 Socket 인증에 사용할 수 없다. 서버에서 UUID·Endpoint 존재·관리 권한을 확인한 뒤 endpoint:{id} Room에 가입한다. Phase 2의 단일 관리자 범위는 Phase 7 ADR-023에서 사용자별 소유권으로 확장했다. 임의 room 이름을 받지 않는다. 구독 변경 시 이전 Room을 떠나고 Socket 종료 시 정리한다. 브라우저 Origin은 polling과 WebSocket 모두 검사한다.

## ADR-009 · 커밋 이후 best-effort 알림과 REST 동기화 (채택, Phase 2)
수신 코드는 PublishReceived 콜백만 알고 Socket.IO 서버를 직접 참조하지 않는다. Drizzle insert가 완료된 후 본문 없는 메타데이터를 발행한다. 발행 예외는 EVENT_PUBLISH_FAILED로 구분하고 저장 성공 응답은 유지한다. 이벤트의 개별 클라이언트 전달을 보증했다고 로그에 기록하지 않는다. DB outbox나 재전송 큐는 추가하지 않는다.
클라이언트는 Room 가입 ack 후 REST를 조회하여 연결 공백을 복구한다. 중복 ID 512개를 제한된 메모리로 제거하고 75ms 동안의 알림을 합친다. 데이터는 항상 PostgreSQL 기반 페이지 응답으로 교체한다. Socket.IO connectionStateRecovery만으로 복구를 보장한다고 가정하지 않으며 재연결마다 인증·가입·조회한다. 조회 세대 번호로 이전 Endpoint·페이지·로그아웃 전 응답이 최신 상태를 덮지 못하게 한다.

## ADR-010 · Phase 2 검증 및 Lint (채택)
기존 테스트 17개를 유지하고 실제 Socket 클라이언트의 인증/Origin/Room/저장 경계 통합 테스트와 브라우저 중복 알림 단위 테스트를 추가한다. 실제 PostgreSQL smoke에 인증된 Socket 알림과 저장 행의 ID·수신 시각 대조를 추가했다. Playwright는 실제 Compose WebSocket 프레임만 중복 전달하거나 끊어 연결 공백을 재현하며 HTTP 요청 데이터는 조작하지 않는다. ESLint flat config와 TypeScript ESLint를 추가하고 CI에 lint를 연결한다.

## ADR-005 · 데이터 보관 및 중복 (부분 채택)
동일한 요청이 다시 와도 새로운 UUID로 별도 저장한다. 원본 요청 수신은 멱등성을 강제하지 않는다. Phase 1은 수동 보관이고 자동 TTL 및 용량 정책은 Phase 7로 이월한다. 로컬용 제한을 README에 명시한다.

## ADR-006 · 외부 전송 보안 (채택)
Phase 1은 서버 발 외부 HTTP 전송 기능을 제공하지 않는다. 이후 기본 Replay는 내부 엔드포인트 한정. External Replay는 허용 목록 및 SSRF·DNS rebinding·redirect·timeout·크기 제한을 별도 검증한다.

## ADR-007 · 준비 상태와 저장 성공 의미 (채택)
live는 프로세스, ready는 실제 요청 테이블 접근 가능 여부. DB insert 이전에 성공 응답하지 않는다. responseStatus는 설정된 응답이며 클라이언트 수신 여부와 구분한다. durationMs는 저장 전 준비 시간이다. 배포는 HTTPS·저장 한도·다중 사용자 권한 구현 전 공개하지 않는다.

## ADR-011 · 서버 필터 및 동일 스냅샷 페이지 (채택, Phase 3)
새 의존성이나 저장 스키마 없이 Zod query 스키마와 Drizzle 조건 생성 모듈을 추가한다. Endpoint 조건은 필터와 항상 AND로 조합한다. 목록과 total의 스냅샷 차이를 막기 위해 REPEATABLE READ 읽기 전용 트랜잭션을 사용한다. 수신 시각과 UUID로 안정 정렬하되 offset 페이지 간 동시 수신에 따른 이동은 허용한다. 목록에 본문을 포함하거나 전체 결과를 브라우저로 보내지 않는다.
키워드는 바인딩된 strpos(lower(...), lower(q))로 리터럴 부분 문자열 검색한다. 파싱 데이터·마스킹 헤더·Query·식별자만 검색한다. 원본 바이너리를 텍스트로 변환하면 잘못된 UTF-8이 조회를 실패시킬 수 있어 Raw/Base64는 검색 대상에서 제외했다. Content-Type은 charset 같은 매개변수를 분리하여 비교한다. 시간 경계는 포함이며 명시적 시간대를 요구한다. 대량 검색 인덱스와 cursor 페이지는 성능 Phase에서 검토한다.

## ADR-012 · 구조화 Inspector와 원본 바이트 (채택, Phase 3)
Inspector를 별도 컴포넌트로 분리하고 헤더 쌍·Query 값 배열을 행으로 표시한다. JSON Tree는 React 텍스트 렌더링만 사용하며 지연 펼치기·분기당 100개·깊이 제한으로 과도한 노드 생성을 제한한다. JSON 민감 키 마스킹은 표시 데이터의 복사본에만 적용한다. Raw UTF-8 미리보기와 원본 .bin 다운로드를 구분하며 binary/multipart는 Base64 및 메타데이터로 표시한다. 다운로드의 MIME은 application/octet-stream으로 고정해 수신 HTML 등을 실행하지 않는다.
필터는 초안과 적용값을 분리해 검색 버튼으로 적용한다. 실시간 콜백은 최신 적용값으로 REST를 재조회하고 기존 세대 번호로 오래된 응답을 무시한다. 검색·페이지 변경 시 선택한 상세를 초기화하여 다른 결과의 상세와 혼동하지 않게 한다.

## ADR-013 · 제한된 Custom Response와 수신 시점 스냅샷 (채택, Phase 4)
응답 설정을 Endpoint별 별도 테이블로 두고 원자적으로 upsert한다. 상태 200–599, JSON/Text, UTF-8 8KiB, 2초 비동기 지연과 제한된 X-Test-/X-Mock-/X-Custom- Header만 제공한다. 프로토콜·redirect·Cookie·보안 Header는 초기 범위에서 금지한다. 204/205/304의 본문은 비운다. JSON 문자열 문법을 강제하지 않아 오류 응답 재현도 가능하다.
수신 시 응답 계획을 계산하고 요청과 함께 스냅샷으로 저장하여 이후 설정 변경이 과거 기록을 바꾸지 못하게 한다. Header 값은 기존 마스킹 규칙을 적용한다. 영속 저장 이후 알림·지연·전송을 수행한다. DB 실패에서는 준비된 Content-Length/Content-Type/사용자 Header를 제거하고 503을 보낸다. 실제 전달 완료 보증은 하지 않으며 responseBody=null인 과거 기록을 임의의 기본 본문으로 복원하지 않는다.

## ADR-014 · 루프백 HTTP Test Sender와 일회용 출처 증명 (채택, Phase 4)
내부 수신 함수를 직접 호출하는 대신 숫자 loopback/자신의 listening port/고정 경로로 실제 HTTP를 보내 기존 raw 파싱·제한·DB·Socket을 통과시킨다. Host는 이 고정 목적지로 서버가 생성하고 사용자 URL·Host·관리 Authorization·Cookie는 전달하지 않는다. Node HTTP 클라이언트로 redirect를 추적하지 않으며 body/header/time/concurrency/rate를 제한한다. 자동 재시도와 작업 큐는 추가하지 않는다.
TEST 출처를 단순 사용자 Header에 의존하지 않기 위해 256bit 일회용 토큰을 메모리에서 Endpoint/Request ID와 결합하고 수신 시 consume한다. 원래의 사용자 Header와 충돌하지 않는 X-HookScope-Internal-Test-Token을 예약하고 이력에서 제거한다. Map은 실행 중인 테스트에만 유지하고 finally에서 정리한다. 결과는 실제 DB 조회로 기록 연결을 확인한다. 실패 전송의 영속 시도 이력은 Phase 5로 이월한다.

## ADR-015 · SQL migration ledger 도입 (채택, Phase 4)
초기 0001 SQL 단독 실행 방식을 schema_migrations 기반 순차 실행으로 확장한다. 기존 advisory lock과 트랜잭션을 유지하여 동시 시작·실패·재시작에 대응한다. 기존 0001의 IF NOT EXISTS를 활용해 이미 실행한 DB에도 ledger를 안전하게 도입하고 0002에 추가 테이블/컬럼만 반영한다. 적용 후 SQL은 수정하지 않는다. 기존 데이터 130건을 보존하고 재실행 후에도 동일함을 실제 Compose DB에서 검증했다.
