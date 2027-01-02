# 모스랜드 물리 시뮬레이션 연구실

<!-- opendevs-badges:start -->
[![Lifecycle: Lab](https://img.shields.io/badge/Lifecycle-Lab-eab308?style=flat)](https://links.moss.land/ecosystem-registry.json)
[![Website: physical-sim-lab](https://img.shields.io/badge/Website-physical--sim--lab-2563eb?style=flat)](https://mosslandopendevs.github.io/physical-sim-lab/)
[![License: Apache-2.0](https://img.shields.io/badge/License-Apache--2.0-64748b?style=flat)](https://github.com/MosslandOpenDevs/physical-sim-lab/blob/main/LICENSE)
<!-- opendevs-badges:end -->

[직접 비교하기](https://mosslandopendevs.github.io/physical-sim-lab/robots/relay/?case=late&lang=ko) · 택배는 21초에 도착했는데 인계 기록도 일치할까요? 모의 배송 경로와 수신 기록을 비교해 보세요. 지연 사례에서는 24초에 누락됐던 기록이 도착합니다.

[방법과 한계](web/public/robots/relay/NOTES.md)

**공개하는 이유** &nbsp; [24.80mm나 들어갔는데 왜 실패일까?](https://mosslandopendevs.github.io/physical-sim-lab/why-ko.html)

[English](README.md) · **한국어** · [日本語](README.ja.md)

> **Lifecycle: Lab** — 실험적이며 best-effort로 운영되어 변경되거나 중단될 수 있습니다. [Mossland 생태계 레지스트리](https://links.moss.land/ecosystem-registry.json)의 `physical-sim-lab` 항목은 2026-09-02 비준된 [MIP-1](https://agora.moss.land/proposals/6a85129f8be190cf5d2ebcc1)을 따릅니다.

휴대폰에서는 간단한 목록으로 실험을 탐색할 수 있습니다. 관심 있는 실험을 저장하고 카드 보기로 전환해도 검색 조건과 선택이 유지됩니다.

**최대 차이 시점**을 누르면 미리보기에서 두 수치의 절대 차이가 가장 큰 첫 장면으로 이동합니다. 이때 3D로 열어 두 조건을 비교할 수 있습니다. FR3 삽입 실험에서 4초 시점의 깊이 차이는 24.26 mm이지만 두 조건 모두 안착 기준을 충족하지 못합니다. 비교에는 화면에 표시하는 반올림된 표본을 사용합니다.

**[SO-101](https://mosslandopendevs.github.io/physical-sim-lab/motion/transfer.html?lang=ko)** · [Motion Transfer](https://mosslandopendevs.github.io/physical-sim-lab/motion/?clip=contact&lang=ko) · [JavaScript](web/public/motion/) · [Tests](web/motion.test.js)

**영상 분석**을 누르면 고정 카메라와 손목 카메라 영상에서 빨간 블록을 다시 찾습니다. **가려진 순간 비교**로 손목 영상이 없을 때와 비교해 보세요. 3D 로봇은 기록된 관절값에 따라 움직입니다. [영상과 관절 기록 형식](docs/so101-recordings.md)

[두 사람의 동작 비교](https://mosslandopendevs.github.io/physical-sim-lab/motion/?clip=contact&lang=ko)에서 **분석할 팔**을 선택하면 영상과 3D 화면, 각도 그래프가 같은 팔을 따라갑니다. **팔 미확인 구간**을 눌러 추적이 끊긴 지점을 찾아보세요. 그 구간은 다른 사람의 측정값으로 채우지 않습니다. 파일 분석 중 큰 장면 전환을 감지하면 추적 번호를 새로 부여합니다.

[실험 49개 둘러보기](https://mosslandopendevs.github.io/physical-sim-lab/explore/?lang=ko) · [FR3 접촉 비교](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ko&family=square&x=-1.6&c=0.4&seed=17&a=straight-joints&b=straight-both&compare=peak&phase=500&magnify=2#replay) · [연구와 재현성](https://mosslandopendevs.github.io/physical-sim-lab/research/?lang=ko) · [45분 실습](https://mosslandopendevs.github.io/physical-sim-lab/classroom/?lang=ko) · [연구 보고서](https://mosslandopendevs.github.io/physical-sim-lab/reports/?lang=ko) · [보고서 2호](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?lang=ko#p9) · [G1 발목 지지 실험](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/?lang=ko) · [G1 제어 주기 실험](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?lang=ko) · [손목 센서 실험](https://mosslandopendevs.github.io/physical-sim-lab/lab/wrist/?lang=ko) · [추론 횟수 비교](https://mosslandopendevs.github.io/physical-sim-lab/lab/step/?lang=ko) · [공개 챌린지](https://mosslandopendevs.github.io/physical-sim-lab/explore/?lang=ko&domain=Challenges#catalog) · [연구 데이터](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=ko) · [03 · 무엇이 판정을 바꿀까?](https://mosslandopendevs.github.io/physical-sim-lab/reports/03/?lang=ko)

브라우저에서 로봇을 움직이고 두 제어기의 결과를 같은 시점에 비교할 수 있습니다. 상단에서 언어를 고르고 해나 달 아이콘으로 테마를 전환하세요. 처음 방문하면 브라우저 언어에 맞춰 한국어, 영어, 일본어 가운데 하나로 열리고 다크 테마가 적용됩니다. 위 링크는 한국어로 열립니다.

[![한국어 라이트 테마로 본 실험 목록](docs/display/catalog-ko.webp)](https://mosslandopendevs.github.io/physical-sim-lab/explore/?lang=ko&theme=light)

첫 화면의 그래프를 드래그한 뒤 **3D로 열기**를 누르면 고른 시점부터 실험을 이어 볼 수 있습니다. 다섯 미리보기는 실제 실행 화면 213장과 그때의 측정값을 담았습니다.

[첫 접촉](https://mosslandopendevs.github.io/physical-sim-lab/explore/?lang=ko&sample=932) · [G1이 넘어지는 순간](https://mosslandopendevs.github.io/physical-sim-lab/explore/?lang=ko&feature=balance) · [디딤돌 위의 발목](https://mosslandopendevs.github.io/physical-sim-lab/explore/?lang=ko&feature=ankle) · [손목 신호 복원](https://mosslandopendevs.github.io/physical-sim-lab/explore/?lang=ko&feature=wrist&sample=1055) · [정오의 햇빛](https://mosslandopendevs.github.io/physical-sim-lab/explore/?lang=ko&feature=sun)

### 수업이나 연구실에서 함께 보기

[접촉과 센서](https://mosslandopendevs.github.io/physical-sim-lab/explore/?lang=ko&list=microscope,probe,transfer,fr3-step,fr3-wrist#catalog) · [보행과 발 디딤](https://mosslandopendevs.github.io/physical-sim-lab/explore/?lang=ko&list=g1-foothold,g1-clocks,g1-balance,g1-feedback,g1-low-grip-recovery#catalog) · [물체 다루기](https://mosslandopendevs.github.io/physical-sim-lab/explore/?lang=ko&list=rack-cable-cutaway,cable-retry-compare,parcel-dock,barista-compare#catalog) · [건물과 공조](https://mosslandopendevs.github.io/physical-sim-lab/explore/?lang=ko&list=building-self-shadow,overhang-daylight,hvac-smoke-control,vestibule-door#catalog)

카드의 책갈피를 누르면 고른 순서대로 **저장함**에 모입니다. **저장 목록 링크 복사**로 공유해 보세요. 상대방의 저장함은 그대로 유지됩니다. [휴대폰 화면](docs/display/explore-ko.webp) · [저장함 예시](docs/display/explore-list-ko.webp)

## 로봇이 받은 전력량과 청구서가 일치할까요?

[충전 기록](https://mosslandopendevs.github.io/physical-sim-lab/robots/charge/?case=mismatch&lang=ko)에서 계량기가 기록한 전력량과 청구량을 비교하세요. [배송 인계](https://mosslandopendevs.github.io/physical-sim-lab/robots/relay/?case=late&lang=ko)에서는 소포가 도착한 시각과 인수 확인이 남은 시각을 구분해 보세요. 두 실험은 가상 기록을 사용하며 장비를 제어하거나 실제 비용을 청구하지 않습니다.

[충전 계산식](web/public/robots/charge/NOTES.md) · [인계 기준](web/public/robots/relay/NOTES.md)

| [충전량과 청구량 비교](https://mosslandopendevs.github.io/physical-sim-lab/robots/charge/?case=mismatch&lang=ko) | [로봇 간 배송 인계](https://mosslandopendevs.github.io/physical-sim-lab/robots/relay/?case=late&lang=ko) |
| --- | --- |
| [![충전량과 청구량 비교](web/public/explore/art/robot-energy.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/charge/?case=mismatch&lang=ko) | [![로봇 간 배송 인계](web/public/explore/art/parcel-relay.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/relay/?case=late&lang=ko) |

## Research Workspace · G1 — 지형 정보 없이 걷기

[**9 cm와 12 cm 계단 비교**](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/terrain.html?lang=ko&a=stairs3&b=stairs4&ms=2398) · [저마찰 구간](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/terrain.html?lang=ko&a=flat&b=slick4&ms=3308&metric=loadedSpeed) · [출구를 지난 뒤](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/terrain.html?lang=ko&a=ramp4&b=dip4&ms=4424) · [04 · 넘어지지 않으면 통과일까?](https://mosslandopendevs.github.io/physical-sim-lab/reports/04/?lang=ko)

9 cm와 12 cm 계단 비교에서 **첫 차이**를 누르면 두 G1이 2,040 ms에 멈춥니다. 오른발 하중은 각각 257.5 N과 0.0 N입니다. 발 하중이 20 N을 넘으면 지지 발로 봅니다. 그래프의 음영은 어느 한쪽이 낙상하기 전에 서로 다른 지지 발 조합이 2 ms 간격으로 10회 이상 연속 관측된 구간입니다. **이전**과 **다음**으로 세 구간을 비교하세요. 이 시간 차이만으로 낙상 원인을 단정할 수는 없습니다. 구간 수가 ‘—’이면 아직 하중을 확인할 수 없습니다. 0이면 재생 계산이 끝났고 조건에 맞는 구간이 없다는 뜻입니다.

[![G1 · 9 cm와 12 cm 계단 비교](web/public/reports/04/ko.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/terrain.html?lang=ko&ms=2422)

같은 제어기로 17개 지형 조건을 시뮬레이션했습니다. 9 cm 계단에서는 오른쪽 정강이 링크가 모서리에 닿은 뒤 124 ms 만에 넘어졌습니다. 12 cm에서는 낙상 판정이 없었지만 통과하지 못했습니다. 접촉 시점을 눌러 3D에서 위치를 확인하거나 그래프를 드래그해 두 보행을 비교하세요.

## Research Workspace · G1 — 한 걸음, 50 ms의 차이

[**낙상 100 ms 전을 3D로 보기**](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/?lang=ko&ms=762) · [늦게 밀었을 때 오히려 넘어지는 사례](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/?lang=ko&angle=112.5&j=28&a=0&width=100&ms=932) · [비교표 CSV · 3,840](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/pairs.csv) · [연구 방법](docs/workspace.md)

**50 ms 늦게 밀면 결과가 뒤집힐까요?** [247.5° · 0 → 50 ms](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/?lang=ko&width=100&angle=247.5&j=24&a=0&ms=864)와 [247.5° · 50 → 100 ms](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/?lang=ko&width=100&angle=247.5&j=24&a=50&ms=848)를 비교해 보세요. 두 모의실험 모두 240 N으로 100 ms 동안 밉니다(24 N·s). 첫 사례에서 각각 밀기 시작한 뒤 864 ms가 지나면 A의 왼발에는 346.8 N이 실리고 B는 두 발 모두 20 N 이하입니다. 892 ms에 B만 넘어집니다. 다음 사례에서는 A만 넘어집니다. 225°에서도 [50 → 100 ms](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/?lang=ko&width=100&angle=225&j=24&a=50&ms=1012)와 [100 → 150 ms](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/?lang=ko&width=100&angle=225&j=24&a=100&ms=1024)의 결과가 반대입니다.

**G1 · [가상 비용 심사](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/?lang=ko&review=job) · [자료 복구](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/?lang=ko&review=archive)**

![네 시점의 G1 자세와 제출한 하중이 일치하지 않는 시각](docs/g1-review-ko.png)

검증자가 되어 MuJoCo WASM 4.1.0에서 G1을 두 번 밀어 보세요. 방향은 247.5°, 충격량은 24 N·s, 지속 시간은 100 ms로 같고 미는 시점만 50 ms 다릅니다. +864 ms를 누르면 A의 왼발에는 346.8 N이 실리고 B는 양발 모두 0 N입니다. B는 +892 ms에 넘어집니다. 제출한 하중에 80 N을 더하면 원래 장면은 그대로이고 가상 100점 지급이 보류됩니다. 저장된 실험 요약과 설정, 단위, 낙상 시각을 대조하고 +0·100·864·892 ms에 양발 하중(±0.01 N), 20 N 초과 여부, 골반 높이(±0.00001 m)를 확인합니다.

시각 버튼 네 개에는 브라우저에서 다시 계산한 두 로봇의 자세가 나란히 보입니다. 왼쪽은 A, 오른쪽은 B입니다. 제출값을 바꿔도 원래 자세는 유지됩니다. 시각을 누르면 그 순간의 3D 장면이 열립니다. ‘검증으로’ 버튼으로 돌아와 다른 제출값도 비교하세요.

실험 설정·이용 조건·A·B 중 하나를 누락하거나 바꿔 보세요. 사본의 SHA-256이 기준값과 같아야 복구됩니다. 영수증을 저장하고 같은 모드에서 다시 검산할 수 있습니다. 보류 판정을 재현해도 지급되지는 않습니다. 브라우저 메모리의 JSON 기록만 다루며 모델 파일 복구, 작성자 인증, 추론 증명, 실물 장비 인증, 실제 결제는 지원하지 않습니다.

Δ는 시점마다 A·B의 양발 하중 중 재실행값과 저장값의 차이가 가장 큰 값입니다(µN). 소수점 여섯째 자리 반올림 오차도 포함됩니다. **묶음 저장**으로 원본과 사본을 UTF-8 JSON 한 파일로 받으세요(g1-bundle-v1, 최대 64 KiB). 키 순서와 숫자 표기를 유지한 채 original.B를 지운 뒤 **파일 열어 점검**을 눌러 복구하고 다시 저장해 보세요. 각 항목을 공백 없이 직렬화한 뒤 앱에 고정된 SHA-256과 대조합니다. 사본이 일치하는 원본만 복구하며 어느 한쪽이라도 손상돼 있으면 보류합니다. 파일 검사는 내용만 대조하고 3D에는 기준 실험을 표시합니다. 초기화하면 별도의 영수증 실험으로 돌아갑니다.

**비교 지점까지 재생**을 누르면 ◆에서 멈춥니다. 밀기가 끝난 뒤 처음 넘어지기 전까지, 힘이 실린 발이 두 로봇에서 20 ms 이상 서로 달랐던 마지막 구간의 중간입니다. ▼는 처음 넘어진 시점입니다. 점은 20 N 넘게 실린 발을 나타내고 막대는 600 N에서 가득 찹니다. 동작 줄이기를 켜면 바로 이동합니다. 모의실험에서 관찰한 차이만으로 실제 로봇의 낙상 원인을 판단할 수는 없습니다.

[![G1 전신 보행 두 장면과 무게중심, 발 접촉 하중, 골반 높이 그래프](docs/workspace-ko.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/?lang=ko&ms=762)

걷는 G1을 옆으로 100 ms 동안 240 N의 힘으로 밉니다. 762 ms 뒤 A의 양발 하중은 0 N이지만 B는 왼발로 약 333 N을 받습니다. 그래프를 드래그하거나 외력이 없는 동작을 겹쳐 보고 두 기록을 내려받으세요. 인접한 시뮬레이션 3,840쌍에서 밀기 시작을 50 ms 늦추자 75쌍은 낙상을 피했고 83쌍은 새로 넘어졌습니다.

## G1 · 같은 센서값인데 왜 한쪽만 버틸까요?

[**예측 오차 지도**](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/?lang=ko&a=505&b=489&seed=1731&d=29&ms=510#unseen) · [두 지점의 3D 비교](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/?lang=ko&a=505&b=489&seed=1731&d=29&ms=510#stage) · [연구 방법과 데이터](docs/g1-unseen.md)

디딤돌을 학습에서 제외한 신경망은 두 지점 모두 지지 확률을 **12.0%**로 예측했습니다. 발목 시뮬레이션에서 505번은 **48회 중 48회**, 489번은 **48회 중 3회** 하중을 버텼습니다.

[![예측 오차 지도](docs/g1-unseen-ko.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/?lang=ko&a=505&b=489&seed=1731&d=29&ms=510#unseen)

지도에서 지점을 누르고 하중 48개 중 하나를 골라 보세요. 2,584개 지점에 같은 비중을 주면 신경망의 Brier 점수가 더 낮고, 6개 지형에 같은 비중을 주면 로지스틱 회귀가 더 낮습니다. 세 학습 시드에서 모두 관찰됐고, 경사면은 평가 지점이 4개뿐입니다.

## 두 로봇이 모두 일어섰는데 왜 한쪽만 실패했을까요?

[Go2 착지 챌린지](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/?lang=ko)에서 **1,742 ms**에 멈춘 장면입니다. A의 오른쪽 뒷다리 위쪽과 바닥 사이는 0.994 mm입니다. 모델의 접촉 여유값 1 mm 안에 들어와 실격됐습니다. **1,966 ms**부터는 네 발로 안정적으로 서 있지만 판정은 유지됩니다.

[![두 Go2의 자세, 바닥까지의 간격과 제어기 설정을 한 화면에서 비교](docs/landing-grid/go2-grid-ko.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/?lang=ko&theme=light)

[**780개 착지 다시 검산하기**](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/?lang=ko&preset=example#controller) · 기본 설정에서 **780개 전체 평가**를 누르면 B의 판정·안정화 시각과 전체 기록을 각각 저장된 값과 대조합니다. 차이가 있는 자세를 선택해 3D로 다시 볼 수 있습니다.

[![780개 착지 다시 검산하기](docs/landing-grid/audit-ko.png)](docs/go2-grid.md#reproducing-a-new-submission)

1. B의 고관절 이득을 바꾸고 **24개 미리보기 → 나머지 평가**를 누르세요. 기본 예시는 24개에서 모두 성공하지만 780개로 넓히면 26개에서 실패합니다.
2. [착지 지도](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/?lang=ko#map)에서 **한쪽만 성공**을 누르고 발별 접지 기록을 펼쳐 보세요. **현재 화면 링크 복사**나 **PNG**로 결과를 공유할 수 있습니다. 이름은 담기지 않습니다.
3. 780개 평가를 마치면 **결과 CSV**와 **실행 기록 JSON**을 보관하세요. 참가할 때는 공개할 이름과 GitHub 아이디를 입력한 뒤 **제출 파일 다운로드**를 누르세요. [지정 폴더](web/landing-grid-entries/README.md)에 소문자 아이디로 된 JSON 한 개만 추가해 풀 리퀘스트를 엽니다.

[공개 순위표](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/?lang=ko#leaderboard)는 성공 횟수를 먼저 봅니다. 횟수가 같으면 성공한 자세의 안정화 시간 중 90백분위수(P90)가 짧은 순서입니다. 두 값이 모두 같으면 공동 순위이며 성공이 없으면 순위를 매기지 않습니다. 예시와 개인 실험은 순위에서 빠집니다.

[**내 제어기와 1위 비교하기**](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/?lang=ko#map) · 내 제어기를 **B**에 두고 **1위를 A로 불러오기**를 누르세요. 순위표에서 원하는 제어기를 **A로 선택**할 수도 있습니다. 카드에서 한쪽만 회복하거나 먼저 안정된 자세를 골라 3D로 재생하세요.

[![다음 재생 자세와 안정화 시간 차이를 보여주는 네 개의 카드와 착지 지도](docs/landing-grid/compare-ko.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/?lang=ko#map)

기본 예제에서는 B만 회복한 자세가 두 개입니다. 두 제어기가 모두 회복한 752개 자세 중 452개에서는 A가 먼저 안정됐습니다. [**B가 60ms 먼저 안정된 장면**](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/?lang=ko&height=44&roll=-31&ms=1506#compare) · [모의 제출 1·10·50건 검산 자료](docs/landing-grid/additions/)

[접촉 기준을 0.95 mm로 바꿔 보세요.](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/?lang=ko&cutoff=0.95#margin) 저장한 궤적을 재채점하면 기준 제어기는 754개, 물리 계산부터 다시 하면 753개에서 성공합니다. [원자료와 재현 방법](docs/go2-grid.md)

**[같은 기준으로 채점하는데 왜 결과가 다를까요?](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/margins/?lang=ko)** 40 cm·−31°에서 기존 접촉 기록의 최소 간격은 0.988347 mm입니다. 판정 기준만 0.95 mm로 낮추면 성공합니다. 같은 값을 모델에 적용해 다시 떨어뜨리면 왼쪽 뒷다리와 바닥 사이가 **0.949766 mm**까지 좁아져 실패합니다. 1,742 ms에서 두 간격이 달라지기 시작합니다. [반대쪽으로 기울인 사례도 살펴보세요.](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/margins/?lang=ko&roll=31&margin=0.99&ms=1744&view=detail&shapes=1)

[![바닥 간격을 2 ms마다 표시한 그래프와 왼쪽 뒷다리 단면. 재채점은 성공하고 재실행은 실패합니다.](docs/landing-grid/go2-margins-ko.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing-grid/margins/?lang=ko)

## G1 · 미끄럼 구간을 벗어나면 성공일까요?

[4.500초에 멈춘 장면](https://mosslandopendevs.github.io/physical-sim-lab/robots/slip/?lang=ko&case=after&ms=4500#replay)에서 **+2 ms**를 눌러 보세요. 오른쪽 로봇은 4.320초에 미끄럼 구간을 벗어났습니다. 골반 높이가 기준선인 0.50 m보다 3.77 mm 높은 곳에서 0.13 mm 낮은 곳으로 내려가면서 4.502초에 낙상으로 판정됩니다. 기울어진 자세라도 골반이 기준선 위에 있으면 이 시점까지는 ‘낙상 없음’으로 표시됩니다. 구간을 벗어나고 8초가 끝날 때까지 낙상이 없어야 성공입니다.

[공개 순위표](https://mosslandopendevs.github.io/physical-sim-lab/robots/slip/?lang=ko#leaderboard)의 ‘보폭 줄이기’는 위 예시와 속도 배율이 다릅니다. 코스 이름을 누르면 처음부터 재생되고, 주황색 시간을 누르면 구간을 벗어난 뒤 [30 ms 만에 넘어진 장면](https://mosslandopendevs.github.io/physical-sim-lab/robots/slip/?lang=ko&course=slick&ms=4250#replay)이나 [194 ms 뒤에 넘어진 장면](https://mosslandopendevs.github.io/physical-sim-lab/robots/slip/?lang=ko&course=fast&ms=4314#replay)으로 이동합니다. 한쪽을 드래그하면 두 시점이 함께 움직입니다. **충돌 형상**을 켜면 발마다 접촉 판정에 쓰는 작은 구 네 개가 보입니다.

| 더 미끄러운 구간에서 4.250초에 낙상 | 보폭을 줄인 제어기의 네 코스 성적 |
| --- | --- |
| [![두 로봇의 골반 높이와 낙상 시점. 오른쪽은 기준선보다 2.69 mm 낮습니다.](docs/landing-grid/g1-run-ko.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/slip/?lang=ko&theme=light&course=slick&ms=4250#replay) | [![두 코스를 통과하고 나머지 두 코스에서 이탈 후 30 ms와 194 ms에 넘어졌습니다.](docs/landing-grid/g1-board-ko.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/slip/?lang=ko&theme=light#leaderboard) |

[제어기 제출 방법](web/slip-entries/README.md) · [판정과 실험 조건](README.md#g1-low-grip-recovery) · [점수 원본](https://mosslandopendevs.github.io/physical-sim-lab/robots/slip/leaderboard.json)

## Go2 · 45분 착지 제어 실습

**[두 로봇 중 어느 쪽이 먼저 안정될지 예측해 보세요.](https://mosslandopendevs.github.io/physical-sim-lab/classroom/?lang=ko)** 이번에는 고관절 이득 하나만 바꿉니다. 전체 자세에서 더 많이 성공한 제어기가 500 ms 이내에는 오히려 덜 성공할 수 있을까요? [제한 시간을 바꾸고](https://mosslandopendevs.github.io/physical-sim-lab/classroom/?lang=ko&stage=3&criterion=byTime&rollDeg=31&ms=1742#scores) [결과가 갈린 자세를 재생해 보세요.](https://mosslandopendevs.github.io/physical-sim-lab/classroom/?lang=ko&stage=2&rollDeg=31&ms=1742)

[![같은 높이와 기울기에서 낙하하는 로봇 두 대와 착지 순서를 예측하는 실습 화면](docs/classroom/predict-ko.webp)](https://mosslandopendevs.github.io/physical-sim-lab/classroom/?lang=ko)

[학생용 노트북](https://mosslandopendevs.github.io/physical-sim-lab/classroom/go2.ko.ipynb) · [수업 진행 안내서](https://mosslandopendevs.github.io/physical-sim-lab/classroom/guide.ko.html) · [실습지 검토](https://mosslandopendevs.github.io/physical-sim-lab/classroom/?lang=ko#compare) · [오프라인 수업 자료](https://mosslandopendevs.github.io/physical-sim-lab/classroom/go2-workshop.zip) · [점수 검증 방법](docs/classroom.md)

학생은 재생 링크, 원본 행 두 개, 채점 기준과 한계를 실습지에 저장할 수 있습니다. 강사는 한 번에 최대 12개의 파일을 기기에서 비교하고, 학생이 직접 고른 이득으로 780개 자세를 다시 계산해 볼 수 있습니다.

## FR3 · 손목 신호가 50ms 멈추면 어떻게 될까요?

[**성공에서 실패로**](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/pilot.html?lang=ko&case=11) · [실패에서 성공으로](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/pilot.html?lang=ko&case=0) · [최대 하중 역전](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/pilot.html?lang=ko&case=10&mode=live&phase=1750) · [방법과 원본 데이터](docs/fr3-clearance/)

[![FR3 · 손목 신호가 50ms 멈추면 어떻게 될까요?](docs/fr3-clearance/ko.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/pilot.html?lang=ko&case=11)

같은 평행사변형 소켓에 삽입할 때 정상 입력에서는 벽면과 **0.223mm**의 여유가 남았습니다. 마지막 50ms 동안 손목 신호를 고정하자 깊이는 24mm를 넘었지만 벽과 **0.056mm** 겹쳤습니다. 12개 조건 중 두 곳에서는 반대로 실패가 성공으로 바뀌었습니다. 한 학습 시드로 진행한 예비 실험입니다.

## FR3 · 기록을 0.5 ms 늦게 시작하면 최대 하중이 달라질까요?

[**두 제어기의 최대 하중을 3D로 비교하기**](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ko&family=square&x=-1.6&c=0.4&seed=17&a=straight-joints&b=straight-both&compare=peak&phase=500&magnify=2#replay) · [0 µs부터 기록](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ko&family=square&x=-1.6&c=0.4&seed=17&a=straight-joints&b=straight-both&compare=peak&phase=0&magnify=2#replay) · [첫 접촉](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ko&family=square&x=-1.6&c=0.4&seed=17&a=straight-joints&b=straight-both&compare=first&phase=500&magnify=2#replay) · [재삽입 접촉 · 1,500 µs](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ko&family=square&x=-1.6&c=0.4&seed=17&a=straight-joints&b=straight-both&compare=retry&phase=1500&magnify=2#replay)

두 동작은 그대로 두고 2 ms마다 벽면 하중을 기록합니다. **0 µs**부터 기록하면 관절 정보만 쓰는 A의 최대 하중이 **1.71 N** 더 큽니다. **500 µs**를 누르면 관절과 손목 정보를 함께 쓰는 B의 최대 하중이 **45.05 N** 더 크게 측정됩니다. 두 플러그 모두 목표 깊이에 도달하지 못한 결과는 그대로입니다.

[![FR3 접촉 단면 비교. A는 3.69450초에 158.418 N, B는 2.93850초에 203.466 N을 기록했습니다. 아래 버튼으로 여덟 가지 기록 시작 시점을 선택합니다.](docs/fr3-recording/peaks/pair-ko.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ko&family=square&x=-1.6&c=0.4&seed=17&a=straight-joints&b=straight-both&compare=peak&phase=500&magnify=2#replay)

**개별 시각**에서는 각 제어기의 최대 하중 순간을 봅니다. [**B 시각에 맞춤**](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ko&family=square&x=-1.6&c=0.4&seed=17&a=straight-joints&b=straight-both&compare=peak&phase=500&sync=b&magnify=2#replay)을 선택하면 B가 최대 하중에 도달했을 때 A의 순간 하중이 **117.295 N**임을 확인할 수 있습니다. **− / +**로 250 µs씩 이동하거나 **느린 재생**으로 접촉 전후를 살펴보세요.

<details>
<summary>어느 시점에서 피크를 놓쳤을까요? 16 ms 파형과 전체 324쌍 보기</summary>

[![B의 하중을 250 µs마다 계산한 파형. 0 µs부터 기록하면 놓치는 2.93850초의 피크가 500 µs부터 기록하면 잡힙니다.](docs/fr3-recording/peaks/trace-ko.svg)](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ko&family=square&x=-1.6&c=0.4&seed=17&a=straight-joints&b=straight-both&compare=peak&phase=500&magnify=2#replay)

기록 시작을 여덟 시점으로 바꿨을 때 최대 하중의 순서가 뒤집힌 경우는 324쌍 중 한 쌍이었습니다. 전체 결과를 확인한 뒤 고른 사례입니다. [검증 방법과 한계](docs/fr3-recording/peaks/#한국어) · [여덟 시점의 수치](docs/fr3-recording/peaks/example.csv) · [전체 비교표](docs/fr3-recording/peaks/pairs.csv)

</details>

## FR3 · 손목 센서는 언제 도움이 될까?

[−1.6 mm에서 재생](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ko)한 뒤 [+1.6 mm로 바꿔 보세요](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ko&x=1.6&ms=3146). 소켓과 두 제어기는 그대로입니다. 손목 신호 덕분에 입구를 통과한 플러그가 오차 방향을 바꾸면 오히려 걸립니다.

[![3.726초의 FR3 단면. 관절만 쓴 쪽은 0.89 mm에서 걸리고, 손목 신호를 더한 쪽은 25.94 mm까지 들어갑니다.](docs/fr3-shapes/pair-ko.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ko)

[실험 결과](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ko#findings)에서 **성공으로 전환**과 **실패로 전환**을 펼치면 각 장면을 재생할 수 있습니다. 탐색 시범에서 손목 신호를 더하자 8건이 성공으로, 7건이 실패로 바뀌었습니다. 직선 시범에서는 각각 21건과 6건입니다. 모두 같은 소켓 조건 54개와 학습 시드 3개를 사용했습니다. 물리 계산 간격을 넓히면 두 시범의 순증 차이가 뒤집히기도 합니다.

[첫 접촉](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ko&ms=1864) · [조건 지도](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ko#map) · [센서 50 ms 고정](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ko&freeze=50#inputs) · [실험 설계와 재현 명령](docs/fr3-shapes.md) · [데이터 ZIP](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/data/fr3-shapes.zip)

**[3D로 접촉 순간을 한 단계씩 살펴보세요.](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ko&family=square&x=-3.2&c=0.4&seed=17&a=straight-joints&b=straight-both&ms=3998&us=3998000&phase=0&frame=3998000&magnify=2#replay)** 3.99800초에 B의 벽면 하중은 147.527 N입니다. **+**를 눌러 250 µs만 진행하면 **264.448 N**으로 뜁니다. 접촉점을 확대하고 두 로봇의 자세와 힘을 JSON으로 내려받을 수 있습니다.

| [접촉 순간 확대](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ko&family=square&x=-3.2&c=0.4&seed=17&a=straight-joints&b=straight-both&ms=3998&us=3998250&phase=250&frame=3998250&magnify=2#replay) | [첫 측정 시점 바꾸기](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ko&family=square&x=-3.2&c=0.4&seed=17&a=straight-joints&b=straight-both&ms=3998&us=3998250&phase=250&frame=3998250&magnify=2#sampling) |
| --- | --- |
| [![3.99825초에 복원한 FR3의 두 접촉점](docs/fr3-recording/contact-ko.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ko&family=square&x=-3.2&c=0.4&seed=17&a=straight-joints&b=straight-both&ms=3998&us=3998250&phase=250&frame=3998250&magnify=2#replay) | [![같은 실행에서 2 ms마다 하중을 기록하되 시작 시점만 바꾼 8개 결과](docs/fr3-recording/clocks-ko.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ko&family=square&x=-3.2&c=0.4&seed=17&a=straight-joints&b=straight-both&ms=3998&us=3998250&phase=250&frame=3998250&magnify=2#sampling) |

같은 동작을 2 ms마다 기록해도 [0 µs부터 측정할 때](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ko&family=square&x=-3.2&c=0.4&seed=17&a=straight-joints&b=straight-both&ms=3240&us=3240000&phase=0&frame=3240000&magnify=2#sampling)와 [250 µs부터 측정할 때](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ko&family=square&x=-3.2&c=0.4&seed=17&a=straight-joints&b=straight-both&ms=3998&us=3998250&phase=250&frame=3998250&magnify=2#sampling)의 최대 하중은 **96.998 N** 차이가 납니다. 마지막 2 ms를 제외하면 여덟 시작 시점에서 얻은 피크의 최댓값과 최솟값 차이가 **0.378 N**으로 줄어듭니다. [648건 전체 결과와 검증 방법](docs/fr3-recording/)

## 연구 보고서

**[04 · 넘어지지 않으면 통과일까?](https://mosslandopendevs.github.io/physical-sim-lab/reports/04/?lang=ko)**　통과 12건, 낙상 4건, 미통과 1건입니다. 그래프에서 지형을 선택하면 평지와 비교할 수 있습니다.

[![04 · 넘어지지 않으면 통과일까?](docs/report04-ko.webp)](https://mosslandopendevs.github.io/physical-sim-lab/reports/04/?lang=ko)

[Research Workspace](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/terrain.html?lang=ko) · [JSON · 17](https://mosslandopendevs.github.io/physical-sim-lab/robots/workspace/terrain.json) · [MuJoCo · 2 ms](reports/04/README.md)

**[03 · 무엇이 판정을 바꿀까?](https://mosslandopendevs.github.io/physical-sim-lab/reports/03/?lang=ko)**　그래프의 막대를 누르면 같은 조건의 3D 장면이 열립니다. Go2는 Hip39가 두 번 더 성공했지만 둘 다 성공한 752개 자세 중 452개에서는 Reference PD가 더 빨랐습니다. G1은 같은 지지 확률을 예측한 두 지점에서 하중 48개 중 각각 48개와 3개를 버텼습니다. FR3 11번 조건에서는 손목 신호가 50 ms 멈추자 기록된 최대 하중이 84.47 N에서 154.25 N으로 올랐습니다.

[![세 실험의 3D 미리보기와 Go2 안정화 시간 비교 그래프](docs/report03-ko.webp)](https://mosslandopendevs.github.io/physical-sim-lab/reports/03/?lang=ko)

[Go2 · 780](https://mosslandopendevs.github.io/physical-sim-lab/reports/03/?lang=ko#go2) · [G1 · 2,584](https://mosslandopendevs.github.io/physical-sim-lab/reports/03/?lang=ko#g1) · [FR3 · 12](https://mosslandopendevs.github.io/physical-sim-lab/reports/03/?lang=ko#fr3) · [CSV · 3,376](https://mosslandopendevs.github.io/physical-sim-lab/reports/03/index.csv) · [원본 자료와 체크섬 (ZIP)](https://mosslandopendevs.github.io/physical-sim-lab/reports/03/data.zip)

**[02 · 측정 사이에 놓친 것들](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?lang=ko)**　FR3가 플러그를 끼울 때 소켓 벽면에 걸린 하중은 3.99800초에 147.527 N이었습니다. 불과 0.25 ms 뒤에는 264.448 N이 됐습니다. [3D로 한 단계씩 재생하고](https://mosslandopendevs.github.io/physical-sim-lab/lab/shapes/?lang=ko&family=square&x=-3.2&c=0.4&seed=17&a=straight-joints&b=straight-both&ms=3998&us=3998250&phase=250&frame=3998250&magnify=2#sampling) [기록 시작 시각을 250 µs 늦춰 보세요.](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?lang=ko&every=2000&phase=250#p9) 같은 동작인데도 기록한 최대 하중이 1 N 넘게 달라지는 경우는 얼마나 될까요?

[![밝은 테마의 연구 보고서 2호. FR3 하중 그래프의 세 시점과 Go2 착지, G1 낙상, 플러그 오차 방향 비교 화면](docs/display/between-ko.webp)](https://mosslandopendevs.github.io/physical-sim-lab/reports/?issue=2&lang=ko&theme=light)

[648개 동작 비교](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?lang=ko&metric=spread&rank=1#p10) · [Go2 안정화 제한 시간 바꾸기](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?lang=ko&deadline=686#p3) · [G1이 넘어지기 전 182 ms](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?lang=ko&slip=4#p5) · [FR3 안착 판정이 바뀐 15건](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?lang=ko&cell=138#p7) · [두 데이터셋에서 겹치는 조건 찾기](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/?lang=ko&key=2&pair=4609#p11)

브라우저에서 [실습 10개](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12-02/checks/?lang=ko)를 따라 해 보세요. 검산 자료에는 시뮬레이션 원본 파일 19개와 세 언어로 실행해 둔 노트북이 들어 있습니다. 인터넷 연결 없이 파이썬 표준 라이브러리만으로도 표의 값을 다시 계산할 수 있습니다.

[한국어 PDF](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/download/reports-2026-12-02/physical-sim-lab-between-samples-ko.pdf) · [오프라인 HTML](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/download/reports-2026-12-02/physical-sim-lab-between-samples.html) · [주피터 실습과 데이터](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/download/reports-2026-12-02/between-samples-checks-f501394.zip) · [SHA-256](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/download/reports-2026-12-02/SHA256SUMS) · [실험 방법과 인용 정보](reports/2026-12-02/README.md)

**[01 · 같은 동작, 다른 결말](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12/?lang=ko)**　걸어가는 G1을 240 N의 힘으로 밀었습니다. 50 ms 늦게 밀었을 때만 넘어지지 않은 이유는 무엇일까요? [보고서 미리보기](https://mosslandopendevs.github.io/physical-sim-lab/reports/?issue=1&lang=ko)에서 한 장면을 골라 같은 시점의 3D 실험을 여세요.

[![밝은 테마의 연구 보고서. 밀기 시작한 지 862 ms 뒤 두 G1의 자세와 골반 높이, FR3와 Go2 실험으로 가는 링크](docs/display/reports-ko.webp)](https://mosslandopendevs.github.io/physical-sim-lab/reports/?issue=1&lang=ko&theme=light)

[Go2의 780개 착지 자세](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12/?lang=ko&height=48&roll=31#p8)를 비교해 보세요. G1 실험에서는 [하중 45번을 제외했을 때](https://mosslandopendevs.github.io/physical-sim-lab/reports/2026-12/?lang=ko&omit=45#p11) 지형별 순위가 뒤바뀌는 이유를 살펴볼 수 있습니다. 13쪽에 담긴 결과는 모두 시뮬레이션에서 얻었습니다. 실습 ZIP에 포함된 데이터와 세 언어의 주피터 노트북으로 여섯 가지 비교 결과를 다시 계산할 수 있습니다.

[한국어 PDF](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/download/reports-2026-12/physical-sim-lab-results-ko.pdf) · [오프라인 HTML](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/download/reports-2026-12/physical-sim-lab-results.html) · [주피터 실습과 데이터](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/download/reports-2026-12/physical-sim-lab-checks-cded23c.zip) · [SHA-256](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/download/reports-2026-12/SHA256SUMS) · [제작 방법과 인용 정보](reports/2026-12/README.md)

## 연구와 재현성

[**G1 낙상 판정 직전의 2 ms를 확인해 보세요.**](https://mosslandopendevs.github.io/physical-sim-lab/research/?lang=ko&case=g1&ms=4500) 골반 높이가 기준선보다 3.77 mm 위에 있다가 한 단계 뒤 0.13 mm 아래로 내려갑니다. 3D 시점을 돌려 보고 원하는 순간을 링크로 공유할 수 있습니다.

[![4.500초의 G1과 0.50 m 기준면, 골반 높이 그래프와 2 ms 이동 버튼](docs/research/research-ko.webp)](https://mosslandopendevs.github.io/physical-sim-lab/research/?lang=ko&case=g1&ms=4500&theme=light)

[Go2의 안정화 제한 시간](https://mosslandopendevs.github.io/physical-sim-lab/research/?lang=ko&case=go2&deadline=500)을 바꿔 착지 780건을 비교하거나, [FR3의 기록 시작점](https://mosslandopendevs.github.io/physical-sim-lab/research/?lang=ko&case=fr3&phase=250)을 옮겨 관측한 최대 하중이 96.998 N 달라지는 이유를 확인해 보세요. 각 장면에서 원자료로 이동할 수 있습니다.

[검증 보고서](research/aeb8c50/README.ko.md) · [검증 자료 ZIP](https://mosslandopendevs.github.io/physical-sim-lab/research/physical-sim-lab-validation-aeb8c50.zip) · [SHA-256](https://mosslandopendevs.github.io/physical-sim-lab/research/SHA256SUMS) · [연구 페이지 배포 검증](research/publication/e63fb7c/README.md#한국어) · [연구 메모 15편](https://mosslandopendevs.github.io/physical-sim-lab/research/?lang=ko#notes) · [연구 로드맵](https://mosslandopendevs.github.io/physical-sim-lab/research/?lang=ko#roadmap)

[GitHub 릴리스](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/tag/validation-aeb8c50)의 ZIP에는 `aeb8c50`에서 확인한 기록을 담았습니다. 압축을 푼 폴더에서 `python3 verify.py`를 실행하면 인터넷 없이 검사할 수 있습니다. [보고서의 오프라인 검산 절차](research/aeb8c50/README.ko.md#오프라인-검산)를 따라 원본 파일에서도 세 결과를 다시 계산할 수 있습니다.

## 0.1 mm 차이가 결과를 바꿀까요?

[FR3 삽입 과정을 확대해 보세요.](https://mosslandopendevs.github.io/physical-sim-lab/lab/?lang=ko) 로봇팔과 소켓은 그대로 두고 두 실험의 접촉 시정수를 20 ms로 맞췄습니다. 목표 위치만 0.1 mm 옮겼습니다. **두 경우 모두 안착하지 못했지만 이유가 다릅니다.**

| 목표 위치 오차 | 4초 후 깊이 | 최종 좌우 오차 | 판정 |
| --- | ---: | ---: | --- |
| +3.2 mm | 24.80 mm | 2.329 mm | 깊이는 충분하지만 중심에서 2 mm 넘게 벗어남 |
| +3.3 mm | 0.54 mm | 3.186 mm | 소켓 입구에 걸림 |

**한쪽만 접촉**을 누르면 두 3D 장면이 2.434초에서 멈춥니다. 2 ms 앞으로 이동하면 깊이 차이가 0.826 mm에서 1.030 mm로 커집니다. **한쪽만 24 mm 이상**을 누르면 한쪽 플러그만 깊이 24 mm에 도달한 순간(3.170초)을 기준으로 앞뒤 40 ms의 변화를 볼 수 있습니다. 깊이 24 mm에 도달해도 좌우 오차가 허용 범위를 벗어나면 안착에 실패합니다.

3D 장면 위의 **비교 집중 보기**를 누르면 현재 시점에서 재생이 멈추고 두 장면과 그래프, 시점 버튼이 한 화면에 모입니다. 휴대폰을 가로로 돌리면 버튼이 오른쪽으로 이동합니다. **실험으로 돌아가기** 또는 Esc로 닫아도 선택한 시점과 실험 조건은 유지됩니다.

집중 보기에서 각 그래프 아래의 **첫 접촉** 또는 **최대 하중**을 누르면 두 장면 모두 실험 시작 후 같은 시간이 지난 지점에서 멈춥니다. 하중 그래프는 기록 범위 안에서 전후 40 ms를 보여줍니다. 기본 조건에서 A의 최대 하중은 2.416초에 146.5 N입니다. B의 기록상 최대 하중은 마지막 표본인 4.000초에 160.1 N이며 이때 A는 16.0 N입니다.

**최대 하중 차이**를 누르면 0~4초의 2,001개 표본을 2 ms 간격으로 비교해 같은 시각의 |A − B|가 처음으로 최대가 되는 지점에서 두 3D 장면과 하중 그래프가 멈춥니다. 기본 모의실험에서는 2.490초에 153.7 N입니다(A 0.0 N, B 153.7 N). 마지막 표본도 포함합니다. 하중 기록이 같으면 0 N을 표시하고 이동 버튼을 비활성화합니다. 하중이 누락되거나 시각이 맞지 않으면 재생을 중단합니다. 이 결과로 실제 장비의 하중이나 표본 사이·기록 종료 후의 최댓값을 알 수는 없습니다.

**비교 집중 보기 → 하중 기준**에서 두 그래프에 점선으로 표시된 기준을 바꾸고, 초과 구간을 골라 시작·최대·끝 표본으로 이동할 수 있습니다. 기본 모의시험에서 A는 140 N을 **52 ms** 동안 넘습니다(노란색, 순간). B는 기록 끝까지 **1,636 ms** 동안 넘습니다(윗줄이 있는 빨간색, 지속). 지속 기준을 100 ms에서 20 ms로 낮추면 두 구간 모두 지속으로 분류됩니다.

**잠깐 튄 힘일까요, 계속 눌린 걸까요?** 모의시험에서 140 N을 넘은 힘의 누적값은 **A 0.173 N·s, B 22.916 N·s**입니다. 그래프 아래 누적값을 누르면 두 장면과 그래프가 그 값의 절반에 처음 도달한 시점(A 2.402초, B 3.340초)으로 이동합니다. 막대는 각 시도의 누적 비율입니다. 기준을 20 N으로 낮추면 A는 기준 이하로 내려갔다가 29번 다시 넘고, B는 처음 넘은 뒤 계속 기준 위에 머뭅니다.

매 단계에서 기준을 넘은 힘에 0.002초를 곱해 더합니다. 초과 시간은 모든 구간의 합이고, 다시 초과한 횟수에는 첫 초과를 넣지 않습니다. 지속 기준을 바꿔도 구간 분류만 달라집니다. 이 값만으로 실제 손상 여부나 원인을 판단할 수 없습니다.

청록색 점선 윤곽은 선택한 구간 직전 표본에서 각 플러그가 있던 위치입니다. 첫 초과·최대·마지막 초과·기준 이하로 돌아온 첫 표본을 차례로 비교하세요. A는 2.418초에 65.416 N으로 낮아져도 접촉을 유지합니다. **한쪽만 접촉**은 구간 시작부터 마지막 초과 표본 이후 40 ms까지 기록된 범위에서 두 접촉 상태(하중 > 0.05 N)가 처음 달라지는 시점을 찾습니다. 2.434초에는 B만 접촉하고 깊이 차이는 0.826 mm입니다. 이 시간 관계만으로 원인을 확정할 수는 없습니다. B는 기준 이하로 돌아온 기록이 없어 **기록 끝**만 표시합니다. 세션 저장소를 사용할 수 있으면 같은 탭을 새로고침할 때 열린 구간과 시점이 복원됩니다.

초기 자세를 제외하고 기준을 연속으로 초과한 계산 단계마다 2 ms를 더합니다. 표시 시각은 각 단계의 끝이며 기준과 같아지면 구간이 끊깁니다. 기준값은 합성 시험을 분석하기 위한 설정입니다. 장비의 안전 한계를 뜻하지 않으며 4초 이후 B의 하중이 언제 낮아지는지는 알 수 없습니다.

각 3D 장면 아래에서 위 그래프는 깊이, 아래 그래프는 접촉 하중을 보여줍니다. 선택한 시간 구간에서 두 시도에 같은 눈금을 적용합니다. 맨 아래 띠는 하중이 0.05 N을 넘은 구간입니다. 그래프를 누르거나 드래그해 보세요. 키보드 방향키로도 이동할 수 있습니다. 2.434초에 A는 접촉이 끊겼지만(0.0 N), B는 깊이 0.60 mm에서 여전히 148.7 N을 받습니다. 하중은 크기만 표시합니다.

1. 접촉 시각과 최대 하중 버튼을 번갈아 눌러 보세요. 두 화면이 같은 시점으로 움직입니다. 빨간 점은 접촉력이 가장 큰 곳입니다.
2. 조건 지도에서 A나 B에 적용할 셀을 고르세요. 그래프를 누르면 그 순간의 삽입 깊이와 법선 하중을 확인할 수 있습니다.
3. 화면 링크를 복사하거나 A/B 시계열을 내려받으세요. CSV 열 이름과 제어기 식별자는 언어와 관계없이 같습니다.

## 최대 하중이 걸린 순간을 맞춰 보면 어떨까요?

[두 제어기의 최대 하중 시점을 0 ms로 맞춰 보세요.](https://mosslandopendevs.github.io/physical-sim-lab/lab/?a=3.2&b=3.2&bc=Search&sync=peak&span=40&speed=0.1&lang=ko&theme=light) 목표 위치 오차를 +3.2 mm, 접촉 시정수를 20 ms로 맞춰도 직선 삽입은 **2.416초**, 탐색은 **1.866초**에 최대 하중을 기록합니다. 전후 40 ms씩을 0.1배속으로 재생한 뒤 그래프를 ‘끝단 깊이’로 바꾸면 힘이 줄어든 직후 플러그가 어느 쪽으로 움직이는지 보입니다.

[![각각 최대 하중이 걸린 시점의 3D 단면과 두 하중 곡선을 한 장에 담은 그림](docs/display/fr3-figure-ko.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/?a=3.2&b=3.2&bc=Search&sync=peak&span=40&speed=0.1&lang=ko&theme=light)

**그림 저장**을 누르면 현재 단면과 그래프를 한 장의 PNG로 받습니다. 구간을 확대해도 CSV와 JSON에는 두 실험의 전체 표본 4,002개가 담깁니다. **저장한 실험 결과 대조하기**에서 JSON을 다시 선택하면 이 기기에서 재계산한 값과 대조합니다. [휴대폰 화면](docs/display/fr3-peaks-ko.webp) · [검증 방법](docs/insertion.md#export-and-check-a-comparison)

## 좌우로 똑같이 어긋나도 결과가 다를까요?

[−3.2 mm와 +3.2 mm를 나란히 재생해 보세요.](https://mosslandopendevs.github.io/physical-sim-lab/lab/?lang=ko&pair=3.2) 접촉 시정수가 20 ms일 때 삽입 깊이는 각각 **15.33 mm와 24.80 mm**입니다. 둘 다 안착에 실패했지만 한쪽은 중간에서 멈추고 다른 쪽은 중심을 벗어난 채 깊숙이 들어갔습니다.

그래프를 드래그하면 두 오차의 크기가 함께 바뀝니다. [±2.0 mm에서 재시도 횟수 비교](https://mosslandopendevs.github.io/physical-sim-lab/lab/?lang=ko&pair=2&bc=Continuous&measure=attempt)에서는 −방향만 두 번 다시 시도합니다. **50쌍 · CSV**를 누르면 양쪽 수치와 차이를 내려받을 수 있습니다. [휴대폰 비교 화면](docs/display/fr3-pairs-ko.webp)

## 센서가 멈췄을 때 측정값 하나를 되살린다면?

[두 로봇에 같은 모델을 적용해 보세요.](https://mosslandopendevs.github.io/physical-sim-lab/lab/wrist/?i=206&a=Attention&b=Attention&s=tail&seed=1731&at=23&restore=23&pair=1&lang=ko) 손목 센서가 마지막 50 ms 동안 직전 값을 반복합니다. B에만 2.110초의 측정값을 한 번 돌려주면, A는 **0.32 mm** 깊이에서 멈추고 B는 **25.98 mm**까지 들어가 안착을 유지합니다. [복원 전후 비교](https://mosslandopendevs.github.io/physical-sim-lab/lab/wrist/?lang=ko#repair)에서 실패로 바뀐 건수를 누르면 값을 되살린 뒤 오히려 실패한 위치도 찾을 수 있습니다.

[![플러그 단면 두 개와 손목 센서 여섯 축의 측정값, 시점별 가중치와 삽입 깊이](docs/display/fr3-wrist-pair-ko.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/wrist/?i=206&a=Attention&b=Attention&s=tail&seed=1731&at=23&restore=23&pair=1&lang=ko)

같은 시드에서 2.110초 측정값 하나를 복원하면 **168곳에서 새로 안착을 유지했고 10곳에서는 오히려 실패했습니다**. 복원 실험 30,720건을 종합하면, 가중치가 가장 큰 시점을 고른 결과는 두 학습 방식과 세 시드 모두에서 무작위 선택의 기댓값을 밑돌았습니다.

[신호가 멈춘 시간을 바꿔 보세요.](https://mosslandopendevs.github.io/physical-sim-lab/lab/wrist/?lang=ko&scanMs=60#duration) 짧은 신호 정지를 학습한 두 모델을 같은 1,024개 위치에서 비교했습니다. **50 ms**에서는 세 학습 시드 모두 MLP가 안착을 더 자주 유지했습니다. **60 ms**에서는 시드마다 순위가 달랐고, **70 ms**에서는 세 시드 모두 트랜스포머가 앞섰습니다.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/fr3-wrist-ko-dark.svg">
  <img alt="신호 정지 시간 13개와 시드 3개에 따른 안착 유지 횟수. 50 ms에서는 MLP가, 70 ms에서는 트랜스포머가 모두 앞섭니다." src="docs/fr3-wrist-ko-light.svg">
</picture>

**직접 예측한 보정량도 시험할 수 있습니다.** [NumPy 실습 자료](https://mosslandopendevs.github.io/physical-sim-lab/lab/wrist/data/fr3-wrist-kit.zip)를 풀고 `python fr3_wrist_example.py`를 실행하세요. [브라우저 채점 화면](https://mosslandopendevs.github.io/physical-sim-lab/lab/wrist/?lang=ko#practice)에서 `commands.json`을 열어 64개 위치로 먼저 확인한 다음 전체 1,024개를 채점합니다. `propose` 함수를 바꾸면 내 알고리즘으로 비교할 수 있습니다. 파일과 순위는 이 탭에만 남습니다. 평가 조건이 공개된 실습입니다.

[한국어 휴대폰 화면](docs/display/fr3-wrist-main-ko.webp) · [복원 전후](docs/display/fr3-wrist-restore-ko.webp) · [실습 화면](docs/display/fr3-wrist-practice-ko.webp) · [실험 방법과 재현 명령](docs/fr3-wrist.md)

## 삽입 보정, 추론 한 번이면 될까요?

[같은 신경망을 한 번 또는 16번 실행해 보세요.](https://mosslandopendevs.github.io/physical-sim-lab/lab/step/?lang=ko) 손목에서 힘과 토크를 25번 측정하고 플러그를 어디로 옮길지 정합니다. 첫 화면에서는 한 번 계산한 쪽이 입구에서 0.31 mm만 들어갔고, 16번 계산한 쪽은 25.98 mm 깊이에서 안착을 유지했습니다.

계산 간격 0.25 ms에서 신호가 정상일 때는 세 학습 시드 모두 **보정량을 바로 예측한 회귀 모델**이 학습한 제어기 중에서 가장 자주 안착을 유지했습니다. 그런데 [마지막 50 ms 동안 신호가 멈추면](https://mosslandopendevs.github.io/physical-sim-lab/lab/step/?lang=ko&x=-3.6&y=-1.2&c=0.7&t=14&a=Regressor&b=Regressor&rb=frozen&channel=0&frame=1055&zoom=1#signals) 시드 1731의 안착 유지 횟수는 1,024건 중 638건에서 248건으로 줄었습니다.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/fr3-step-ko-dark.svg">
  <img alt="제어기 5종과 시드 3개의 안착 유지 횟수. 마지막 다섯 표본을 고정하면 모든 조합에서 유지 횟수가 줄었습니다." src="docs/fr3-step-ko-light.svg">
</picture>

브라우저와 Python에서 각각 50,176건을 실행하자 [안착 유지 판정이 7건에서 달랐습니다.](https://mosslandopendevs.github.io/physical-sim-lab/lab/step/?lang=ko#boundary) 두 보정 명령을 각 환경에서 교차 실행한 결과를 2 ms 간격으로 살펴보세요. [판정에 필요한 벽 간격도 바꿔 볼 수 있습니다.](https://mosslandopendevs.github.io/physical-sim-lab/lab/step/?lang=ko&um=50#sensitivity) 화면에 표시되는 미세한 차이는 시뮬레이션의 수치 민감도를 뜻합니다.

[휴대폰에서 본 3D 비교](docs/display/fr3-step-ko.webp) · [손목 신호와 보정 궤적](docs/display/fr3-freeze-ko.webp) · [실험 자료 ZIP](https://mosslandopendevs.github.io/physical-sim-lab/lab/step/data/fr3-step.zip) · [재현 방법](docs/fr3-step.md#reproduce)

## 힘으로 위치 오차를 알 수 있을까요?

[6축 접촉 탐색 실험](https://mosslandopendevs.github.io/physical-sim-lab/lab/probe/?lang=ko)에서는 로봇 팔이 같은 자세에서 시작합니다. 소켓만 두 방향으로 옮긴 뒤, 제자리에서 힘과 토크를 측정하는 방식과 240 ms 동안 옆으로 움직이며 탐색하는 방식을 비교합니다.

[![접촉 시정수가 25 ms일 때 왼쪽은 벽과 약 9 µm 겹치고 오른쪽은 약 69 µm의 틈이 남습니다.](docs/display/probe-figure-ko.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/probe/?lang=ko&theme=light&t=25&view=gap)

[접촉 시정수를 15 ms에서 25 ms로 바꾸면](https://mosslandopendevs.github.io/physical-sim-lab/lab/probe/?lang=ko&t=25&view=gap) 두 방식의 안착 판정이 뒤바뀝니다. **적분 간격에 따라서도 결과가 크게 달라집니다.** 고정 측정으로 안착을 유지한 조건은 1,734개 중 학습 때와 같은 2 ms에서 1,032개, 1 ms에서 193개였습니다. 제어와 센서 측정 주기는 2 ms로 고정했습니다. 실제 장비의 정밀도를 뜻하는 수치는 아닙니다.

[모바일 실험 화면](docs/display/probe-ko.webp) · [벽과의 간격 확대](docs/display/probe-gap-ko.webp) · [네 가지 적분 간격 비교](docs/fr3-probe-stability.svg) · [모의 실험 69,360건과 센서 기록 내려받기](https://mosslandopendevs.github.io/physical-sim-lab/lab/probe/data/fr3-probe.zip) · [재현 방법](docs/fr3-probe.md)

## 관절 정보만으로 소켓의 위치를 찾을 수 있을까요?

[관절 감각 실험](https://mosslandopendevs.github.io/physical-sim-lab/lab/transfer/?lang=ko)을 열면 왼쪽 플러그는 입구에서 0.27 mm 들어간 채 멈추고, 오른쪽 플러그는 25.98 mm까지 들어가 안착합니다. [적분 간격을 2 ms로 바꾸면](https://mosslandopendevs.github.io/physical-sim-lab/lab/transfer/?lang=ko&us=2000) 양쪽 모두 안착합니다. 두 팔은 보정 전까지 240 ms 동안 똑같이 움직이며 접촉을 탐색합니다.

[![세 종류의 입력과 네 가지 적분 간격에서 고정 학습과 혼합 학습의 안착 유지 횟수를 비교한 그래프](docs/display/transfer-ko.svg)](https://mosslandopendevs.github.io/physical-sim-lab/lab/transfer/?lang=ko#generalization)

학습에 쓰지 않은 0.25 ms에서 관절 정보만으로 안착을 유지한 경우는 1,024개 중 **24개에서 245개**로 늘었습니다. 적분 간격을 2 ms로 고정해 학습한 모델과 2, 1, 0.5 ms를 섞어 학습한 모델을 비교한 결과입니다. 관절과 손목 신호를 모두 썼을 때는 **6개에서 512개**로 늘었고, 손목의 힘·토크만 쓴 혼합 학습 모델은 **592개**에서 안착을 유지했습니다. 반대로 2 ms에서는 세 가지 입력 모두 고정 학습의 성적이 더 좋았습니다. 같은 시뮬레이터에서 적분 간격을 바꿔 본 결과이며, 실물 로봇의 성능은 확인하지 않았습니다.

[20개 신호 중 하나를 골라 두 팔의 같은 시점 보기](https://mosslandopendevs.github.io/physical-sim-lab/lab/transfer/?lang=ko&a=Joints&b=JointsMix&ch=8&frame=1030&zoom=1#observations) · [모바일 화면](docs/display/transfer-ko.webp) · [발표용 그래프 예시](docs/display/transfer-figure-ko.webp) · [센서 기록 5,184쌍과 모의실험 51,200건](https://mosslandopendevs.github.io/physical-sim-lab/lab/transfer/data/fr3-transfer.zip) · [실험 방법과 예시 선정 기준](docs/fr3-transfer.md)

[두 센서 실험에서 얻은 기록 120,560건을 모두 다시 계산했습니다.](docs/fr3-replay.json) 각 실험에서 2,001개 시점의 값을 기록한 뒤 깊이, 끝단의 두 좌표, 벽과의 최소 간격, 최대 힘, 충격량을 대조했습니다. 여섯 값과 최종 안착 여부, 마지막 200 ms 동안의 안착 유지 여부가 모두 저장된 결과와 일치했습니다.

## 센서가 읽은 높이가 같은데 왜 한쪽만 떨어질까요?

[G1 발목을 두 위치에 내려놓아 보세요.](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/?lang=ko) 40 mm 간격으로 잰 높이 28개는 모두 같습니다. 같은 하중 조건 48개를 적용해 보니 왼쪽은 **3번**, 오른쪽은 **48번** 하중을 지탱했습니다. G1의 왼쪽 발목에 가상 하중을 얹어 발판이 얼마나 잘 받쳐 주는지 살피는 실험입니다. 로봇 전체가 걷는 상황은 별도의 보행 실험에서 다룹니다.

[![같은 힘을 가했을 때 A는 돌에서 미끄러져 떨어지고 B는 버팁니다. 브라우저 재생 화면을 실제 속도의 10분의 1로 기록했습니다.](docs/display/g1-fall-ko.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/?lang=ko&theme=light&ms=510&d=29)

- [측정 간격을 10 mm로 좁혀 보세요.](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/?lang=ko&pitch=10#scan) 325개 지점 중 36곳에서 높이 차이가 드러납니다. 두 위치 모두 24.7%였던 지지 확률 예측이 새 간격으로 학습한 모델에서는 6.0%와 95.4%로 갈립니다. 실제 낙하 조건은 그대로입니다.
- [센서만 두 축으로 20 mm씩 옮겨 보세요.](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/?lang=ko&pitch=10&dx=20&dy=20#alignment) 브라우저에서 신경망을 다시 실행하면 오른쪽의 예측값이 95.4%에서 49.0%로 떨어집니다.
- [지형에 따라 가중치를 바꿔 보세요.](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/?lang=ko&center=0&outer=100&seed=37&region=terrains#mix) 계산 간격이 2 ms이고 두 축 중 큰 쪽의 위치 오차가 20 mm일 때, 2,588개 위치를 똑같이 세면 40 mm 간격이 가장 정확했습니다. 일곱 지형에 똑같은 비중을 두면 세 시드 모두 20 mm 간격이 앞섰습니다. 그래프의 점을 누르면 해당 하중 조건을 뺐을 때 순위가 바뀌는지도 알 수 있습니다.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/g1-foothold-ko-dark.svg">
  <img alt="40 mm 간격으로 측정한 높이는 같았지만 하중을 지탱한 횟수는 3회와 48회였습니다. 센서 위치 오차와 지형별 가중치에 따라 브라이어 점수 순위가 달라집니다." src="docs/g1-foothold-ko-light.svg">
</picture>

[1585번 위치에서 384건을 직접 검증할 수 있습니다.](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/?lang=ko&a=1585&b=1585&mode=step&d=1&ms=600&metric=support&view=contact#audit) Chrome과 WebKit에서 각각 993,792건을 다시 계산한 결과 지지 여부와 실패 원인은 네이티브 실행과 모두 일치했습니다. 마지막 접촉점은 달라질 수 있습니다. 계산과 제어 갱신 간격을 2 ms에서 1 ms로 줄이자 **496,896쌍 중 11,945쌍**에서 지지 판정이 달라졌습니다.

[휴대폰 화면](docs/display/g1-drops-ko.webp) · [위치 오차 히트맵](docs/display/g1-offset-ko.webp) · [가중치와 순위](docs/display/g1-mixture-ko.webp) · [접촉 검증](docs/display/g1-audit-ko.webp) · [저장한 그림](docs/display/g1-scan-figure-ko.webp) · [실험 자료](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=ko&set=foothold) · [재현 방법](docs/g1-foothold.md)

## 마지막 2 ms에 착지 판정이 바뀔까요?

[G1 발목을 같은 발판에 내려놓고 비교해 보세요.](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?lang=ko) 물리 계산 간격은 양쪽 모두 0.25 ms입니다. 토크를 갱신하는 주기만 A는 2 ms, B는 0.25 ms로 다릅니다. [598 ms](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?lang=ko&value=598)에는 양쪽 모두 지지 조건을 충족합니다. [600 ms](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?lang=ko&value=600)에는 접촉점이 A에 한 개, B에 다섯 개 남아 B에서만 지지 삼각형이 만들어집니다.

[![엇갈린 발판 위에서 같은 하중을 받는 G1 발목 두 개. 마지막 40 ms 동안 A는 21회 중 20회, B는 21회 모두 지지 조건을 충족했습니다.](docs/display/g1-clocks-ko.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?lang=ko&theme=light)

**같은 위치와 하중을 짝지은 124,224쌍**에서 598 ms에는 A가 50회, 600 ms에는 B가 84회 더 많이 통과했습니다. 마지막 시점에 A만 통과한 경우가 828건, B만 통과한 경우가 912건입니다. [막대를 눌러 판정 시점을 옮기거나](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?lang=ko#effect) 통과 기준을 [21회 중 11회 이상](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?lang=ko&rule=votes&value=11#grid) 또는 [21회 모두](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?lang=ko&rule=votes&value=21#grid)로 바꿔 보세요.

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/g1-clocks-ko-dark.svg">
  <img alt="판정이 갈린 횟수는 마지막 한 시점에서 1,740회, 과반 기준으로 301회, 21회 모두 통과해야 할 때 4,554회입니다." src="docs/g1-clocks-ko-light.svg">
</picture>

**[지형에 주는 비중에 따라 순위가 달라질까요?](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?lang=ko#weights)** 600 ms에 모든 위치와 자세를 똑같이 세면 B의 성공률이 0.0676%p 높습니다. 일곱 지형에 각각 같은 비중을 주면 A가 0.1017%p 앞섭니다. 경사면에는 자세가 네 가지뿐입니다. [모든 위치에서 하중 45번을 빼면](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?lang=ko&omitDraw=45#weights) B가 다시 앞섭니다. [18° 경사면에서 뺀 조건을 재생하거나](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?lang=ko&site=2584&d=45&omitDraw=45#stage) [계산 과정을 살펴보세요.](docs/g1-clocks.md#what-happens-if-every-terrain-has-the-same-influence)

[![지형별 성공률 차이와 하중 48개. 600 ms에 지형별 비중을 같게 했을 때 순위가 바뀌는 유일한 조건인 45번에 마름모가 표시됩니다.](docs/display/g1-weights-ko.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?lang=ko&theme=light&omitDraw=45#weights)

일곱 설정으로 계산한 869,568건 중 [네이티브 MuJoCo와 Node의 최종 판정이 달랐던 한 건](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?lang=ko&auditMs=515.5#exception)을 열고 **현재 브라우저**를 눌러 직접 계산한 결과와 비교해 보세요. [반올림 실험](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/?lang=ko&probeMs=34&neighbour=-1#precision)에서는 이 한 사례를 다시 계산해, 토크 계산에 쓰이는 값 하나를 한 번만 바꿔도 판정이 달라지는 시점을 찾았습니다. 가상 하중을 받는 발목 하나를 모델링했으므로 실제 로봇의 보행 안정성을 판단할 수는 없습니다.

[휴대폰 화면](docs/display/g1-clocks-ko-phone.webp) · [계산 간격과 제어 주기](docs/display/g1-timing-ko.webp) · [접촉점 비교](docs/display/g1-exception-ko.webp) · [반올림 실험 화면](docs/display/g1-precision-ko.webp) · [하중 48가지](docs/display/g1-loads-ko.webp) · [실험 방법과 재현 명령](docs/g1-clocks.md)

## G1을 50 ms 늦게 밀면 어떻게 될까요?

[두 보행을 나란히 재생해 보세요.](https://mosslandopendevs.github.io/physical-sim-lab/robots/balance/?lang=ko&theme=light) 왼쪽으로 240 N의 힘을 100 ms 동안 가합니다. 오른발로 체중을 지탱할 때 밀면 862 ms 뒤에 넘어집니다. 50 ms 늦게 밀면 왼발에 체중이 실려 있습니다. 이때는 넘어지지 않지만 8초 뒤 출발선에서 왼쪽으로 2.29 m 벗어납니다.

[![같은 힘을 50 ms 간격으로 가한 두 보행의 골반 높이와 낙상 시점](docs/display/g1-balance-figure-ko.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/balance/?lang=ko&theme=light)

- [양발 하중과 8초간의 이동 경로](https://mosslandopendevs.github.io/physical-sim-lab/robots/balance/?lang=ko&theme=light#phase-map)에서 시점을 바꿔 보세요. 100 ms 동안 밀었을 때 넘어지지 않고 속도까지 회복한 1,818건 중 898건은 밀지 않았을 때의 종점에서 1 m 넘게 벗어났습니다.
- [힘을 절반으로 줄이고 미는 시간을 두 배로 늘리면](https://mosslandopendevs.github.io/physical-sim-lab/robots/balance/?lang=ko&mode=duration&a=600&ms=772) 2,048쌍 중 61쌍에서는 낙상을 피했지만 36쌍에서는 새로 넘어졌습니다. 링크를 열면 약하게 오래 밀었을 때만 넘어진 예시가 나옵니다.
- [관절 움직임과 모터 토크로 추정한 힘](https://mosslandopendevs.github.io/physical-sim-lab/robots/balance/?lang=ko&window=push&ms=40&rate=0.1#signals)을 실제로 가한 힘과 비교해 보세요. 미는 구간은 미리 알고 계산했으며 추정값은 보행 제어에 쓰지 않았습니다.

**기록한 토크를 그대로 재생해도 걸을 수 있을까요?** [같은 보행을 네 가지 방식으로 재생한 화면](https://mosslandopendevs.github.io/physical-sim-lab/robots/balance/feedback/?lang=ko)에서는 밀지 않아도 토크만 재생한 로봇이 4.398초에 넘어집니다. 별도 검증에서 브라우저 보행 129건의 토크 명령을 네이티브 MuJoCo에 그대로 입력하자 모두 넘어졌습니다. 목표 각도와 현재 관절 상태를 바탕으로 토크를 다시 계산하면 원래의 낙상 10건을 포함해 129건 전부 판정이 일치했습니다. 이동 경로에는 차이가 남았습니다.

[![한국어로 본 토크 재생과 관절 피드백 비교](docs/display/g1-feedback-figure-ko.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/balance/feedback/?lang=ko&theme=light)

[휴대폰 화면](docs/display/g1-balance-ko.webp) · [발 하중과 이동 경로](docs/display/g1-phase-ko.webp) · [외력 4,096조건 검색](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=ko&set=balance&file=sweep.csv&metric=drift#viewer) · [실험 기록 ZIP](https://mosslandopendevs.github.io/physical-sim-lab/robots/balance/g1-balance.zip) · [재현 절차와 한계](docs/g1-balance.md)

## 착지 조건을 바꿔도 같은 제어기가 더 빠를까요?

[![Go2 착지 1.8초 후 한쪽은 네 발로 서고 다른 쪽은 넘어진 장면](docs/display/go2-pair.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/recovery/?lang=ko)

[Go2 착지 회복 지도](https://mosslandopendevs.github.io/physical-sim-lab/robots/recovery/?lang=ko)에서 낙하 자세 780개 중 하나를 고르세요. 높이 40 cm, 기울기 8°에서는 감쇠형 PD가 20 ms 빨랐지만 28°에서는 기준 PD가 38 ms 빨랐습니다. 두 제어기는 강성과 감쇠 이득이 모두 다릅니다. [시행 1,560건 내려받기](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing/recovery.csv) · [휴대폰 화면](docs/display/go2-ko.webp)

## 실험 결과에서 3D 화면으로

[데이터 라이브러리](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=ko)에서 FR3·G1·Go2 연구 자료 **10종, CSV 71개, 총 547,951행**을 열어 볼 수 있습니다. 이 중 424,425행에서 해당 실험이나 집계에 포함된 대표 사례를 3D로 재생할 수 있습니다. 전체 행 수에는 학습 입력과 반복 측정, 집계 결과도 포함됩니다. [판정이 엇갈린 한 쌍](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?set=clocks&file=switches.csv&a=6&site=1879&draw=13&lang=ko#viewer)을 선택하거나 [제어 주기 실험 전체 자료](https://mosslandopendevs.github.io/physical-sim-lab/robots/foothold/clocks/data/g1-clocks.zip)를 내려받으세요.

[![연구 자료 10종과 FR3 최대 하중을 측정한 세 가지 조건](docs/study-catalog/overview-ko.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=ko&set=shapes)

**[두 학습 자료를 합치면 어떤 위치가 겹칠까요?](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=ko&set=probe&join=xy&pair=4609#overlap)** 접촉 탐색 실험과 관절·손목 센서 실험을 X·Y 좌표로 짝지으면 공통 위치가 5,156개입니다. 그중 17개는 한쪽에서 학습에, 다른 쪽에서는 검증에 쓰였습니다. 틈새와 접촉 시정수까지 같은 4,920쌍에서는 이런 차이가 없었습니다. 지도에서 점을 골라 양쪽 원자료를 대조하거나 짝지은 목록을 CSV로 내려받으세요.

[![같은 좌표에 서로 다른 틈새와 시정수를 적용한 FR3 학습·검증 자료 비교](docs/study-catalog/split-ko.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=ko&set=probe&join=xy&pair=4609#overlap)

**[G1 한 쌍의 낙하를 21개 시점에서 다시 판정하기](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=ko&set=clocks&file=switches.csv&row=1796#record)**에서 **이 행 다시 계산**을 누르세요. A는 17회, B는 14회 지지에 성공했습니다. 원하는 시점을 누르면 두 장면이 함께 열립니다. G1 발목 집계표 7개의 99,394행은 [검증 명령](docs/study-catalog.md#verify-a-download-or-a-citation)으로 원자료에서 다시 계산할 수 있습니다.

[![560~600 ms 구간의 지지 결과와 입력 파일 검증 화면](docs/study-catalog/checks-ko.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=ko&set=clocks&file=switches.csv&row=1796#record)

[FR3 최대 하중을 기록한 11번 행](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=ko&set=shapes&file=data%2Fsampling.csv&row=11#record) · [Go2 접촉 여유 0.95 mm로 다시 낙하시킨 1,190번 행](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=ko&set=landing&file=margins%2Fnative.csv&row=1190#record) · [출처와 단위](docs/study-catalog.md) · [검증한 예시 30개](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/examples.json)

**행 정보 JSON**에는 반올림 전 값과 원본 표·해당 행의 SHA-256, 재생 링크가 담깁니다. 인용할 때는 원본 표와 함께 보관하세요.

[G1 발목 실험 결과표](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=ko&set=foothold&file=support.csv&site=489#viewer)의 각 행에는 같은 위치에서 시험한 하중 조건 48개의 결과가 담겨 있습니다. [화면 예시](docs/display/library-foot-ko.webp)에서 3D를 누르면 계산 간격 2 ms와 1 ms를 나란히 비교할 수 있습니다.

[손목 센서 실험 145,408건](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=ko&set=wrist&file=tail.csv&metric=errorMm#viewer) 중에서 조건을 고르세요. 측정값을 한 번 복원한 기록을 열면 A에 복원 전, B에 복원 후가 표시됩니다.

[같은 위치에서 제어기 8종 비교](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=ko&set=transfer&file=dt-250us.csv&metric=marginMm&clearanceMm=0.375&timeMs=23&dxMm=-2.75&dyMm=-1.75#viewer) · [휴대폰 화면](docs/display/library-matched-ko.webp). 행 번호를 누르면 물리 조건이 같은 기록을 모아서 볼 수 있습니다. G1에서는 미는 조건을 고정하고 보행 위상별로 비교합니다.

[안착을 유지한 512개 조건](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=ko&set=transfer&file=dt-250us.csv&metric=marginMm&controller=FusionMix&result=Held#viewer)에서 플러그와 벽 사이의 최소 여유를 살펴보세요. 막대를 누르면 그 구간의 행만 남습니다. 각 행의 **3D**를 누르면 해당 조건이 왼쪽에 재생됩니다. 선택한 행만 CSV로 저장하거나, 받은 파일의 SHA-256이 공개된 값과 일치하는지 브라우저 안에서 확인할 수도 있습니다.

[모바일 데이터 탐색 화면](docs/display/library-subset-ko.webp) · [6축 접촉 탐색 데이터](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=ko&set=probe) · [관절·손목 센서 데이터](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=ko&set=transfer)

## 직접 시험할 수 있는 질문

- [하중 중심을 잘못 측정하면 어떤 정책이 유리할까요?](https://mosslandopendevs.github.io/physical-sim-lab/lab/?study=policy&lang=ko) 처음 보는 조건 100개에서 고정 보정과 두 학습 모델을 비교하고 관측값에 0.75 mm 편향을 더해 보세요.
- [학습 시드를 바꿔도 결과가 같을까요?](https://mosslandopendevs.github.io/physical-sim-lab/lab/?study=stress&replicas=1&lang=ko) 같은 시연으로 다섯 번 학습했을 때 2,130개 조건 중 48개에서 마지막 0.20초 동안 안착을 유지했는지가 달라졌습니다.
- [내 제어기는 얼마나 빨리 균형을 되찾을까요?](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing/?lang=ko) Go2 착지 조건을 고정하고 관절 이득을 바꿔 보세요. 공개 순위에 참가하려면 평가한 JSON 파일을 GitHub 사용자 이름으로 저장하고 [제출 폴더](web/landing-entries)에 추가해 풀 리퀘스트를 보내세요. 병합 후 공개 기록이 갱신됩니다.
- [건물의 그림자가 냉방부하에 미치는 영향](https://mosslandopendevs.github.io/physical-sim-lab/solar/?lang=ko)과 [전실 문을 열 때의 기류 변화](https://mosslandopendevs.github.io/physical-sim-lab/door/?lang=ko)도 비교할 수 있습니다.

[FR3 데이터 묶음](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/fr3-research.zip)에는 CSV 12개와 학습 가중치 파일 5개가 있습니다. 16,605행에는 같은 조건에서 반복한 시행이 포함됩니다. 실물 로봇으로 보정하지 않은 결과입니다. 건물 모형은 교육용 예시이며 설비 설계나 안전 판정에 사용할 수 없습니다. 외부 뷰어로 열리는 실험에는 해당 사이트의 화면 설정이 적용됩니다.

[실험 재현 방법](docs/insertion.md#reproduce) · [데이터 구조](docs/fr3-data.md) · [전체 실험 안내와 소스](README.md#run-the-3d-demos)

## 라이선스

이 저장소의 소스코드는 [Apache License 2.0](LICENSE)으로 제공합니다. 외부 로봇 모델과 정책은 각 원본 라이선스([Go2](web/public/robots/assets/go2-LICENSE.txt), [FR3](web/public/robots/assets/fr3-LICENSE.txt), [G1](web/public/robots/g1/UNITREE-LICENSE.txt))를 따릅니다.

---

작성 방식: **AI 보조 · 사람 검토** (2026년 12월 배지·상태·라이선스 안내) · [AI 생성 콘텐츠 표시 정책 v1.0](https://github.com/mossland/Disclosure-and-Materials/blob/main/disclosures/2026/2026-09-16_ai-content-labelling-policy.md)

AI 보조 · 사람 검토 / AI 번역 · 사람 검토 (충전·배송 인계·G1 시점 비교와 기록 검증·실험 목록) · [AI 생성 콘텐츠 표시 정책](https://github.com/mossland/Disclosure-and-Materials/blob/main/disclosures/2026/2026-09-16_ai-content-labelling-policy.md)

AI 보조 · 사람 검토 / AI 번역 · 사람 검토 (소포 인계 시점 비교) · [AI 생성 콘텐츠 표시 정책](https://github.com/mossland/Disclosure-and-Materials/blob/main/disclosures/2026/2026-09-16_ai-content-labelling-policy.md)
