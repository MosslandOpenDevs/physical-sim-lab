# 검증 보고서 · 측정 시점을 바꾸면 무엇이 달라질까?

[English](README.md) · [한국어](README.ko.md) · [日本語](README.ja.md)

2026-12-15 · [aeb8c50](https://github.com/MosslandOpenDevs/physical-sim-lab/tree/aeb8c50bc55bc0bd1af185a7aa64adbc94777af4) · [결과 직접 비교](https://mosslandopendevs.github.io/physical-sim-lab/research/?lang=ko) · [ZIP](https://mosslandopendevs.github.io/physical-sim-lab/research/physical-sim-lab-validation-aeb8c50.zip) · [SHA-256](https://mosslandopendevs.github.io/physical-sim-lab/research/SHA256SUMS)

**미끄럼 구간을 벗어난 로봇이 182 ms 뒤에 넘어졌다.** 똑같은 동작을 두고도 관찰 시점이나 집계 기준에 따라 결과가 달라지는 세 가지 사례를 살펴본다. 이 문서는 위 커밋에서 확인한 결과를 보존한다. 현재 웹사이트에는 이후 변경 사항이 반영될 수 있다.

## 1 · 낙상을 처음 판정한 순간

[G1 시간축](https://mosslandopendevs.github.io/physical-sim-lab/research/?case=g1&ms=4500&lang=ko)을 움직이거나 [4.500초의 3D 장면](https://mosslandopendevs.github.io/physical-sim-lab/robots/slip/?case=after&ms=4500&lang=ko#replay)에서 **+2 ms**를 누른다. 구간 이탈은 20 ms마다 확인한다. 골반 높이가 0.50 m 미만으로 내려간 첫 시점은 2 ms마다 검사한다. 몸이 기울어진 각도는 판정에 쓰지 않는다. 코스 통과는 8초를 모두 마쳐야 확정된다.

| 코스와 속도 배율 | 이탈 | 낙상 | 시간 차 | 2 ms 사이 골반 높이와 0.50 m 기준선의 차이 |
|---|---:|---:|---:|---:|
| [기준 × 0.84](https://mosslandopendevs.github.io/physical-sim-lab/robots/slip/?case=after&ms=4500&lang=ko#replay) | 4.320 s | 4.502 s | 182 ms | +3.77 → −0.13 mm |
| [더 미끄러운 구간 × 0.82](https://mosslandopendevs.github.io/physical-sim-lab/robots/slip/?course=slick&ms=4250&lang=ko#replay) | 4.220 s | 4.250 s | 30 ms | +1.25 → −2.69 mm |
| [빠른 진입 × 0.82](https://mosslandopendevs.github.io/physical-sim-lab/robots/slip/?course=fast&ms=4314&lang=ko#replay) | 4.120 s | 4.314 s | 194 ms | +1.07 → −2.84 mm |

첫 행은 구간 이탈 후에 넘어지는 예시다. 나머지 두 행은 기준 제어기 ‘보폭 줄이기’를 사용했다. 마지막 열은 연속한 두 계산 단계에서 골반 높이와 0.50 m 기준선 사이의 거리를 나타낸다. 이탈과 낙상 사이의 시간은 관찰 주기가 서로 다른 두 사건의 기록 시각을 뺀 값이다.

| [4.500 s](https://mosslandopendevs.github.io/physical-sim-lab/robots/slip/?case=after&ms=4500&lang=ko#replay) | [4.502 s](https://mosslandopendevs.github.io/physical-sim-lab/robots/slip/?case=after&ms=4502&lang=ko#replay) |
|---|---|
| ![배포된 3D 재생 화면 · 4.500 s · +3.77 mm](screens/g1-4500-ko.png) | ![배포된 3D 재생 화면 · 4.502 s · −0.13 mm](screens/g1-4502-ko.png) |

## 2 · 안정화 제한 시간을 바꾸면

[같은 Go2 자세 780개에서 고관절 위치 이득 34와 39를 비교](https://mosslandopendevs.github.io/physical-sim-lab/research/?case=go2&deadline=500&lang=ko)했다. 이득을 높이면 전체 성공은 **752건에서 754건**으로 늘어난다. 500 ms 안에 안정화된 경우는 **413건에서 405건**으로 줄어든다. 700 ms를 기준으로 하면 두 설정 모두 696건이다. 실패한 자세에는 안정화 시간을 부여하지 않는다. [채점 규칙](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/aeb8c50bc55bc0bd1af185a7aa64adbc94777af4/docs/go2-grid.md)

별도의 [실습지 재실행 기록](evidence/classroom.json)에서는 이득 37과 39를 비교했다. 둘 다 754건을 통과했다. 성공 사례의 안정화 시간 90백분위수는 각각 688 ms와 690 ms였고 500 ms 안에 안정화된 자세는 409개와 405개였다. 첫 비교와 실습지의 기준 이득이 다르다.

## 3 · 처음 힘을 기록하는 시각을 옮기면

FR3의 4초 동작은 그대로 두고 [첫 기록을 250 µs 늦췄다](https://mosslandopendevs.github.io/physical-sim-lab/research/?case=fr3&phase=250&lang=ko). 2 ms 간격으로 기록하면 소켓 벽에 걸리는 합산 최대 하중은 시각 0부터 읽을 때 **167.450 N**, 250 µs부터 읽을 때 **264.448 N**이었다. 두 최대값의 차이는 96.998 N이다. 연속된 두 계산 시점 3.99800초와 3.99825초에서의 하중 차이는 116.921 N이다. 마지막 2 ms를 제외하면 여덟 기록 시작점 사이 최대값의 범위는 0.378 N으로 줄어든다.

전체 648개 동작을 관찰한 뒤 고른 극단 사례다. 기록 시작점 여덟 개에서 얻은 최대 하중의 범위가 1 N을 넘은 동작은 81개였다. 시각 0부터 읽은 값이 계산 단계 전체의 최대 하중을 1 N 넘게 놓친 동작은 27개였다. [원본 11행](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=shapes&file=data%2Fsampling.csv&row=11&lang=ko#record) · [3D 접촉 장면](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?family=square&x=-3.2&c=0.4&seed=17&a=straight-joints&b=straight-both&ms=3998&us=3998250&phase=250&frame=3998250&magnify=2&lang=ko#replay) · [학습에서 제외한 형상 비교](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?test=primary&demo=probe&cell=138&lang=ko#p7)

| 보고서 첫 화면 | 접촉 하중과 기록 간격 |
|---|---|
| [![Go2·G1·FR3 실험을 담은 보고서 2호](screens/between-ko.png)](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?lang=ko) | [![기록 시작점 여덟 개에 따른 FR3 최대 하중](screens/page9-ko.png)](https://mosslandopendevs.github.io/physical-sim-lab/research/?case=fr3&phase=250&lang=ko) |

## 무엇을 확인했나

| 검사 | 기록에서 확인한 결과 |
|---|---|
| [OpenUSD 낙하](evidence/drop.json) | Python 3.11.14, usd-core 26.8, MuJoCo 4.1.0을 사용했다. 1 ms 간격에서 첫 접촉은 0.320초, 2초 후 상자의 중심 높이는 0.099892 m였다. |
| [데이터](evidence/datasets.json) | ZIP 10종, 165,830,859바이트다. CSV 71개, 547,951행에는 반복 측정과 요약, 학습용 행이 포함된다. [424,425행](evidence/publication.json)은 해당 실험이나 대표 사례의 3D 장면과 연결된다. |
| [발행 자료](evidence/release-files.json) | [1호](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/tag/reports-2026-12)의 첨부 파일 7개와 [2호](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/tag/reports-2026-12-02)의 8개 모두 SHA-256이 일치했다. 2호의 발행 버전은 2e82cbc이며 이후 웹 검증은 aeb8c50을 기준으로 한다. |
| [변조 사본 검사](evidence/reject-altered-copies.json) | 2호 검산 도구는 원본 입력 19개를 하나씩 바꾼 사본과 기대 결과만 바꾼 사본을 모두 거부했다. |
| [보고서 노트북](evidence/public-notebooks.json) | 세 언어의 노트북은 각각 33셀이다. 언어별로 코드 11셀의 출력과 SVG 5개가 저장본과 일치했다. [브라우저 실습](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/checks/?lang=ko) |
| [링크](evidence/link-checks.json) | 엔진별로 PDF에서 연결한 실험 사이트 주소 144개와 README 링크 20개를 열었다. G1 관련 PDF 주소 6개는 배포 후 다시 열었다. 세 엔진에서 일치한 주소 목록은 한 번만 저장했다. |
| [화면 검사](evidence/views.csv) | 경로·상태 58개 × 너비 4개 × 언어 3개 × 테마 2개 × 엔진 3개로 4,176건을 검사했다. 별도의 G1 검사 288건은 일부 중복된다. 두 검사에서 axe 자동 규칙 위반과 페이지 가로 넘침은 모두 0건이었다. [버전과 검사 규칙](evidence/view-summary.json) |
| [Node](evidence/tests-node.txt)와 [Python](evidence/tests-python.txt) | 각각 202개와 15개 테스트를 통과했다. [웹 배포](https://github.com/MosslandOpenDevs/physical-sim-lab/actions/runs/49499121147)와 [OpenUSD](https://github.com/MosslandOpenDevs/physical-sim-lab/actions/runs/49499121175)의 [자동화 작업 다섯 개](evidence/ci.json)가 성공했다. [공개 파일 23개](evidence/confirmed-repo.json)는 해당 커밋과 대조했다. |

## 수업에서 사용할 자료

[Go2 실습](https://mosslandopendevs.github.io/physical-sim-lab/classroom/?lang=ko), [교수자 안내서](https://mosslandopendevs.github.io/physical-sim-lab/classroom/guide.ko.html?lang=ko), [실습 ZIP](https://mosslandopendevs.github.io/physical-sim-lab/classroom/go2-workshop.zip)과 [체크섬](https://mosslandopendevs.github.io/physical-sim-lab/classroom/SHA256SUMS)을 함께 사용한다. 보고서 2호 발행 당시의 수업 자료도 보존했다. 58개 파일 중 바뀐 것은 로컬 실행기와 체크섬 목록이다. 실행기에서 컴퓨터 이름을 확인하기 위해 대기하던 문제를 고치고 다운로드 중단은 해당 요청에서만 처리하도록 했다.

[수업 자료 검사 기록](evidence/classroom.json)은 Python 3.9.6, 3.11.14, 3.12.12에서 얻었다. 각 환경에서 12개 연결 중 6개 요청을 도중에 취소했다. 남은 요청과 후속 요청의 응답 68개가 원본과 일치했다. 수업용 노트북은 언어별로 코드 10셀을 포함하며, 세 언어의 수치 출력이 같았다. 보고서 검산용 노트북과 별개다.

## 오프라인 검산

증빙 ZIP을 풀고 그 안에서 Python 3.9 이상으로 `python3 verify.py`를 실행한다. 표준 라이브러리만으로 [파일별 해시](SHA256SUMS), [측정값](evidence/readings.json), 짝지은 비교 결과와 행 수를 검사한다. 원본 파일 다섯 개에서 세 결과를 다시 계산하려면 검증 대상 커밋을 준비한 뒤 `python3 verify.py --source /path/to/repository`를 실행한다. 다운로드 사본도 검사하려면 `--downloads DIR`을 추가한다. DIR 바로 아래에 데이터 ZIP 10개와 수업 ZIP을 놓고 릴리스 파일은 태그 이름과 같은 하위 폴더에 넣는다.

증빙에는 검사 기록과 표, 실제 화면 여덟 장, 검산 코드를 담았다. 설치 과정의 출력과 임시 경로, 똑같은 주소 목록과 이미 별도로 배포한 다운로드 파일은 제외했다. 검산 도구는 저장된 기록을 읽으며 시뮬레이터나 브라우저를 실행하지 않는다. 물리 모델과 초기 조건의 적용 범위는 제한적이다. 실제 장비의 허용 하중, 실물 로봇의 성능, 보조기기 사용자의 경험은 검증하지 않았다. 작은 화면 검사는 브라우저 에뮬레이션이나 창 크기 조절로 진행했다.
