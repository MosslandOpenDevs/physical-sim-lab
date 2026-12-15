# Research & Reproducibility

[Interactive evidence](https://mosslandopendevs.github.io/physical-sim-lab/research/) · [한국어](https://mosslandopendevs.github.io/physical-sim-lab/research/?lang=ko) · [日本語](https://mosslandopendevs.github.io/physical-sim-lab/research/?lang=ja)

| Start here | What to check |
|---|---|
| [Verification report](aeb8c50/README.md) · [한국어](aeb8c50/README.ko.md) · [日本語](aeb8c50/README.ja.md) | Replay a G1 fall, change the Go2 deadline or shift the FR3 recorder. Check the measurements against the five input files. |
| [Evidence ZIP](https://mosslandopendevs.github.io/physical-sim-lab/research/physical-sim-lab-validation-aeb8c50.zip) · [SHA-256](https://mosslandopendevs.github.io/physical-sim-lab/research/SHA256SUMS) | Unpack and run `python3 verify.py` inside the folder. The checks use the Python standard library offline. |
| [Research page checks](publication/e63fb7c/README.md) · [한국어](publication/e63fb7c/README.md#한국어) · [日本語](publication/e63fb7c/README.md#日本語) | Check the published ZIP against the website and inspect separate records for the local build and the live research page. |
| [15 research notes](notes/README.md) | Read how the comparison was designed, what changed and which choices followed earlier results. |
| [Research roadmap](ROADMAP.md) | See what ships today, which questions remain and what evidence would answer them. |
| [Reports and notebooks](https://mosslandopendevs.github.io/physical-sim-lab/reports/) · [Dataset browser](https://mosslandopendevs.github.io/physical-sim-lab/lab/data/) | Go from a reported count to its source study, trial and replay. |

The snapshot refers to [aeb8c50](https://github.com/MosslandOpenDevs/physical-sim-lab/tree/aeb8c50bc55bc0bd1af185a7aa64adbc94777af4). The [publication tag](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/tag/validation-aeb8c50) identifies the edit that packages these records. The two research reports retain their original release files.

## Rebuild

Use Python 3.9 or later for the evidence archive. Run these commands from the repository root at the publication revision.

```sh
python3 research/aeb8c50/verify.py --source .
python3 scripts/build_validation.py /tmp/physical-sim-evidence
```

The [site build](../scripts/build_cable_site.py) runs these archive checks and [recomputes three G1 trajectories](../web/build-research.js) with the fixed model and policy. It compares each of the 206 exit-to-fall height readings at full precision before exporting the body poses for rendering. The viewer uses these poses for display and uses the original values in [readings.json](aeb8c50/evidence/readings.json) for the chart and threshold. The 3D shell follows the [model notice](../web/public/robots/g1/UNITREE-LICENSE.txt).

리포트와 수업 자료는 발행 시점에 따라 버전이 다릅니다. 수업에는 [현재 실습 자료](https://mosslandopendevs.github.io/physical-sim-lab/classroom/?lang=ko)를, 과거 결과 재현에는 각 보고서의 릴리스를 사용하세요.

レポートと授業用教材には版の違いがあります。授業には[現在の教材](https://mosslandopendevs.github.io/physical-sim-lab/classroom/?lang=ja)を、過去の結果の再現には各レポートのリリースを使用してください。
