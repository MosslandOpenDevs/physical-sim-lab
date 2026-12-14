# 모스랜드 물리 시뮬레이션 연구실

[English](README.md) · **한국어** · [日本語](README.ja.md)

[실험 34개 둘러보기](https://mosslandopendevs.github.io/physical-sim-lab/explore/?lang=ko) · [공개 챌린지](https://mosslandopendevs.github.io/physical-sim-lab/explore/?lang=ko&domain=Challenges#catalog) · [연구 데이터](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/?lang=ko)

브라우저에서 로봇을 움직이고 두 제어기의 결과를 같은 시점에 비교할 수 있습니다. 상단에서 언어를 고르고 해나 달 아이콘으로 테마를 전환하세요. 처음 방문하면 영어와 다크 테마가 적용됩니다. 위 링크는 한국어로 열립니다.

[![한국어 라이트 테마로 본 실험 목록](docs/display/catalog-ko.webp)](https://mosslandopendevs.github.io/physical-sim-lab/explore/?lang=ko&theme=light)

## 0.1 mm 차이가 결과를 바꿀까요?

[FR3 삽입 과정을 확대해 보세요.](https://mosslandopendevs.github.io/physical-sim-lab/lab/?lang=ko) 같은 로봇 팔과 소켓에서 접촉 시정수를 20 ms로 맞추고 목표 위치를 0.1 mm 바꿨습니다. **두 경우 모두 안착하지 못했지만 이유가 다릅니다.**

| 목표 위치 오차 | 4초 후 깊이 | 최종 좌우 오차 | 판정 |
| --- | ---: | ---: | --- |
| +3.2 mm | 24.80 mm | 2.329 mm | 깊이는 충분하지만 중심에서 2 mm 넘게 벗어남 |
| +3.3 mm | 0.54 mm | 3.186 mm | 소켓 입구에 걸림 |

1. 접촉 시각과 최대 하중 버튼을 번갈아 눌러 보세요. 두 화면이 같은 시점으로 움직입니다. 빨간 점은 접촉력이 가장 큰 곳입니다.
2. 조건 지도에서 A나 B에 적용할 셀을 고르세요. 그래프를 누르면 그 순간의 삽입 깊이와 법선 하중을 확인할 수 있습니다.
3. 화면 링크를 복사하거나 A/B 시계열을 내려받으세요. CSV 열 이름과 제어기 식별자는 언어와 관계없이 같습니다.

## 좌우로 똑같이 어긋나도 결과가 다를까요?

[−3.2 mm와 +3.2 mm를 나란히 재생해 보세요.](https://mosslandopendevs.github.io/physical-sim-lab/lab/?lang=ko&pair=3.2) 접촉 시정수가 20 ms일 때 삽입 깊이는 각각 **15.33 mm와 24.80 mm**입니다. 둘 다 안착에 실패했지만 한쪽은 중간에서 멈추고 다른 쪽은 중심을 벗어난 채 깊숙이 들어갔습니다.

그래프를 드래그하면 두 오차의 크기가 함께 바뀝니다. [±2.0 mm에서 재시도 횟수 비교](https://mosslandopendevs.github.io/physical-sim-lab/lab/?lang=ko&pair=2&bc=Continuous&measure=attempt)에서는 −방향만 두 번 다시 시도합니다. **50쌍 · CSV**를 누르면 양쪽 수치와 차이를 내려받을 수 있습니다. [휴대폰 비교 화면](docs/display/fr3-pairs-ko.webp)

## 힘으로 위치 오차를 알 수 있을까요?

[6축 접촉 탐색 실험](https://mosslandopendevs.github.io/physical-sim-lab/lab/probe/?lang=ko)에서는 로봇 팔이 같은 자세에서 시작합니다. 소켓만 두 방향으로 옮긴 뒤, 제자리에서 힘과 토크를 측정하는 방식과 240 ms 동안 옆으로 움직이며 탐색하는 방식을 비교합니다.

[![접촉 시정수가 25 ms일 때 왼쪽은 벽과 약 9 µm 겹치고 오른쪽은 약 69 µm의 틈이 남습니다.](docs/display/probe-figure-ko.webp)](https://mosslandopendevs.github.io/physical-sim-lab/lab/probe/?lang=ko&theme=light&t=25&view=gap)

[접촉 시정수를 15 ms에서 25 ms로 바꾸면](https://mosslandopendevs.github.io/physical-sim-lab/lab/probe/?lang=ko&t=25&view=gap) 두 방식의 안착 판정이 뒤바뀝니다. **적분 간격에 따라서도 결과가 크게 달라집니다.** 고정 측정으로 안착을 유지한 조건은 1,734개 중 학습 때와 같은 2 ms에서 1,032개, 1 ms에서 193개였습니다. 제어와 센서 측정 주기는 2 ms로 고정했습니다. 실제 장비의 정밀도를 뜻하는 수치는 아닙니다.

[모바일 실험 화면](docs/display/probe-ko.webp) · [벽과의 간격 확대](docs/display/probe-gap-ko.webp) · [네 가지 적분 간격 비교](docs/fr3-probe-stability.svg) · [모의 실험 69,360건과 센서 기록 내려받기](https://mosslandopendevs.github.io/physical-sim-lab/lab/probe/data/fr3-probe.zip) · [재현 방법](docs/fr3-probe.md)

## 착지 조건을 바꿔도 같은 제어기가 더 빠를까요?

[![Go2 착지 1.8초 후 한쪽은 네 발로 서고 다른 쪽은 넘어진 장면](docs/display/go2-pair.webp)](https://mosslandopendevs.github.io/physical-sim-lab/robots/recovery/?lang=ko)

[Go2 착지 회복 지도](https://mosslandopendevs.github.io/physical-sim-lab/robots/recovery/?lang=ko)에서 낙하 자세 780개 중 하나를 고르세요. 높이 40 cm, 기울기 8°에서는 감쇠형 PD가 20 ms 빨랐지만 28°에서는 기준 PD가 38 ms 빨랐습니다. 두 제어기는 강성과 감쇠 이득이 모두 다릅니다. [시행 1,560건 내려받기](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing/recovery.csv) · [휴대폰 화면](docs/display/go2-ko.webp)

## 직접 시험할 수 있는 질문

- [하중 중심을 잘못 측정하면 어떤 정책이 유리할까요?](https://mosslandopendevs.github.io/physical-sim-lab/lab/?study=policy&lang=ko) 처음 보는 조건 100개에서 고정 보정과 두 학습 모델을 비교하고 관측값에 0.75 mm 편향을 더해 보세요.
- [학습 시드를 바꿔도 결과가 같을까요?](https://mosslandopendevs.github.io/physical-sim-lab/lab/?study=stress&replicas=1&lang=ko) 같은 시연으로 다섯 번 학습했을 때 2,130개 조건 중 48개에서 마지막 0.20초 동안 안착을 유지했는지가 달라졌습니다.
- [내 제어기는 얼마나 빨리 균형을 되찾을까요?](https://mosslandopendevs.github.io/physical-sim-lab/robots/landing/?lang=ko) Go2 착지 조건을 고정하고 관절 이득을 바꿔 보세요. 공개 순위에 참가하려면 평가한 JSON 파일을 GitHub 사용자 이름으로 저장하고 [제출 폴더](web/landing-entries)에 추가해 풀 리퀘스트를 보내세요. 병합 후 공개 기록이 갱신됩니다.
- [건물의 그림자가 냉방부하에 미치는 영향](https://mosslandopendevs.github.io/physical-sim-lab/solar/?lang=ko)과 [전실 문을 열 때의 기류 변화](https://mosslandopendevs.github.io/physical-sim-lab/door/?lang=ko)도 비교할 수 있습니다.

[FR3 데이터 묶음](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/fr3-research.zip)에는 CSV 12개와 학습 가중치 파일 5개가 있습니다. 16,605행에는 같은 조건에서 반복한 시행이 포함됩니다. 실물 로봇으로 보정하지 않은 결과입니다. 건물 모형은 교육용 예시이며 설비 설계나 안전 판정에 사용할 수 없습니다. 외부 뷰어로 열리는 실험에는 해당 사이트의 화면 설정이 적용됩니다.

[실험 재현 방법](docs/insertion.md#reproduce) · [데이터 구조](docs/fr3-data.md) · [전체 실험 안내와 소스](README.md#run-the-3d-demos)
