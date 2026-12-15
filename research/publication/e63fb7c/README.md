# Research page checks · 연구 페이지 검증 · 研究ページの検証

2026-12-15 · [e63fb7c](https://github.com/MosslandOpenDevs/physical-sim-lab/tree/e63fb7c0dae876f2b2156ccc094714daee2240c3) · [Pages](https://github.com/MosslandOpenDevs/physical-sim-lab/actions/runs/49525364565) · [OpenUSD](https://github.com/MosslandOpenDevs/physical-sim-lab/actions/runs/49525364871) · [Versions and hashes](checks.json)

| Scope | Combinations per engine | Engines | Checks | axe violations | Horizontal overflow |
|---|---:|---:|---:|---:|---:|
| [Local site build](local-site.csv) | 59 routes and states × 4 widths × 3 languages × 2 themes | 3 | 4,248 | 0 | 0 |
| [Public research page](live-research.csv) | 3 experiments × 4 widths × 3 languages × 2 themes | 3 | 216 | 0 | 0 |

## English

The [release](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/tag/validation-aeb8c50) packages the [earlier verification report](../../aeb8c50/README.md) for `aeb8c50`. The tables above cover the subsequent publication at `e63fb7c`. The local build used the published leaderboards and contact sweeps. The two runs share some states. Keep their counts separate.

Chrome, Firefox and WebKit ran at 320, 390, 768 and 1,440 CSS pixels. Each row records one automated check. The `reading` key in the live table points to the two displayed values in [checks.json](checks.json). A zero covers the selected axe rules and measured page width. Touch emulation and resized windows cannot establish physical device performance or screen reader usability.

[Repeat the browser checks](../../../docs/display.md#verify-in-a-browser) or [check the ZIP locally](https://mosslandopendevs.github.io/physical-sim-lab/research/?lang=en#verify). The two copies downloaded from GitHub Releases and Pages matched byte for byte.

## 한국어

[공개 ZIP](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/tag/validation-aeb8c50)은 `aeb8c50`에서 확인한 [검증 기록](../../aeb8c50/README.ko.md)을 담고 있습니다. 위 표는 연구 페이지를 추가한 `e63fb7c`에서 다시 검사한 결과입니다. 로컬 빌드에는 공개된 순위표와 접촉 실험 결과를 사용했습니다. 전체 사이트 4,248건과 배포된 연구 페이지 216건은 일부 조건이 겹치므로 합산하지 않습니다.

Chrome·Firefox·WebKit에서 화면 너비 4종, 언어 3종, 테마 2종을 조합했습니다. 배포본 표의 `reading` 열을 [수치 목록](checks.json)과 연결하면 그때 표시된 두 값을 볼 수 있습니다. 선택한 자동 검사 규칙 위반과 페이지 가로 넘침은 없었습니다. 실제 휴대기기 성능과 화면 읽기 프로그램의 사용성은 별도 확인이 필요합니다.

[검사 재현 방법](../../../docs/display.md#verify-in-a-browser) · [내 기기에서 ZIP 대조](https://mosslandopendevs.github.io/physical-sim-lab/research/?lang=ko#verify). GitHub 릴리스와 웹사이트에서 받은 ZIP은 바이트 단위로 일치했습니다.

## 日本語

[公開ZIP](https://github.com/MosslandOpenDevs/physical-sim-lab/releases/tag/validation-aeb8c50)には `aeb8c50` の[検証記録](../../aeb8c50/README.ja.md)を収めています。上の表は研究ページを追加した `e63fb7c` の検査結果です。ローカルでの検査には、公開済みの順位表と接触実験の結果を使いました。サイト全体の4,248件と公開ページの216件には重複があるため、別々に集計しています。

Chrome、Firefox、WebKitで、4種類の画面幅、3言語、2テーマの組み合わせを検査しました。公開ページの表にある `reading` 列を[数値一覧](checks.json)と照合すると、画面に表示された二つの値を確認できます。対象とした自動検査ルールへの違反やページ幅の超過はありませんでした。実機での動作やスクリーンリーダーの使いやすさは別途確認が必要です。

[検査の再現手順](../../../docs/display.md#verify-in-a-browser) · [手元のZIPを照合](https://mosslandopendevs.github.io/physical-sim-lab/research/?lang=ja#verify)。GitHubリリースとサイトから取得したZIPはバイト単位で一致しました。
