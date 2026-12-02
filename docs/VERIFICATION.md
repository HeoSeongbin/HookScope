# 검증 체계

| 계층 | 실행 | 기준 및 한계 |
| --- | --- | --- |
| 타입·정적 검사·빌드 | `npm run verify` | 앱뿐 아니라 E2E 설정과 테스트 코드도 타입 검사한다. |
| 단위/HTTP/Socket | `npm test` | 파싱·정책·저장 후 알림·권한·오류·환경 설정. Repository 더블과 실제 로컬 TCP 클라이언트를 사용하며 PostgreSQL 검증과 구분한다. |
| 실제 PostgreSQL 수신 | `smoke` | HTTP → Raw/Parsed SQL 비교 → Socket → REST·인증. |
| 실제 검색·페이지 | `smoke:filters` | Endpoint 범위·리터럴 검색·날짜/정렬·30건 페이지·바이너리. |
| 실제 응답·Test Sender | `smoke:response` | HTTP 관측·응답 설정 영속화·스냅샷 불변·출처 증명. |
| 실제 큐·작업 이력 | `smoke:replay` | PostgreSQL/Redis/BullMQ·제한 재시도·멱등·UNKNOWN·복구. |
| 실제 집계 | `smoke:analytics` | UTC/offset·경계·동일 스냅샷·P95·빈 값·메타데이터만 반환. |
| 실제 권한·운영 | `smoke:security` | 키/소유권·동시 quota·감사·만료·pin·삭제 graph. |
| 실제 목록 쿼리 | `smoke:console` | SQL fixture 5,000건·안정 정렬·인덱스·계획 관측. HTTP 처리량 측정은 아니다. |
| 브라우저 | `npm run test:e2e` | 실제 UI/HTTP/DB/Worker와 원본 다운로드/재전송. 중복 Socket 이벤트·프록시 오류만 명시적 더블이다. |
| 빈 DB 재현 | `npm run verify:clean` | 독립 Compose 프로젝트/빈 볼륨, migration·7종 smoke·E2E, 자기 자원 정리. |

`smoke:*`는 backend workspace 스크립트이며 실제 DB 환경변수가 필요하다. 일회용 환경은 `verify:clean`으로 실행하고 기존 개발 DB 검증은 README의 `docker compose exec -T backend npm run ...` 명령을 사용한다. 각 smoke는 자기 fixture를 정리한다. 브라우저 과거 시나리오는 fixture를 남길 수 있다.

## CI
`.github/workflows/ci.yml`의 `verify` job은 타입·Lint·단위/HTTP 테스트·빌드와 PostgreSQL/Redis service 기반 7종 smoke를 실행한다. 별도 `browser` job은 Chromium과 Docker Compose로 `verify:clean`을 실행한다. HTML 보고서와 명시적 스크린샷만 7일간 보관하고 키를 포함할 수 있는 trace/video/자동 실패 화면은 수집하지 않는다. 원격 Actions 실행 성공은 실제 실행을 확인하기 전 완료로 표시하지 않는다.

## 판정 원칙
명령 실패를 무시하거나 테스트용으로 운영 보안 한도를 낮추지 않는다. HTTP 응답 상태와 저장 성공, 예정 응답과 관측 HTTP, Raw 바이트와 Parsed, DB 이력과 Redis 전달 상태를 구분한다. 기본 대비 표본과 키보드 검증은 전체 WCAG 인증이 아니며, 소규모 쿼리 계획은 대규모 처리량 결과가 아니다. HTTPS·멀티 인스턴스·운영 백업 복구는 별도다.

실행 날짜·결과·해결한 문제는 [PROGRESS.md](PROGRESS.md)에 기록한다.
