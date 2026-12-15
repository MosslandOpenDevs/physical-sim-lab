# Go2 landing control · 45 minutes

[Browser workshop](https://mosslandopendevs.github.io/physical-sim-lab/classroom/) · [한국어](https://mosslandopendevs.github.io/physical-sim-lab/classroom/?lang=ko) · [日本語](https://mosslandopendevs.github.io/physical-sim-lab/classroom/?lang=ja) · [Download the complete kit](https://mosslandopendevs.github.io/physical-sim-lab/classroom/go2-workshop.zip)

## Use the extracted kit

Extract **go2-workshop.zip** and open the `go2-workshop` folder in a terminal. Python 3.9 or newer is sufficient. The kit includes its browser runtime, three measurement tables and the simplified Go2 model. The two commands below require neither a network connection nor a package installation.

```sh
python3 check.py
python3 serve.py
```

Open `http://127.0.0.1:8740/classroom/`. Press Ctrl+C in the terminal when finished. Choose `python3 serve.py --port 8750` if the port is busy. Use the new port in the address. On Windows the Python launcher may be `py -3`.

- Predict an outcome before starting the comparison. Adjust only the hip gain. Try the 24 poses first. On a slow machine, load the checked example at 39. Change the deadline and capture a row that challenges your first explanation.
- Use **Teaching materials** to open the guide, check one or more worksheets or get the student notebook. The notebook contains all 2,340 rows. It needs a Python Jupyter kernel to run interactively. The analysis uses only the standard library.
- Save your work before leaving the page. Answers and worksheets stay local. The public replay link includes experiment settings, without the answers. Links marked ↗ open online resources. In the classroom kit, the three CSV files are in `robots/landing-grid/data/`.
- `check.py` checks the internal file digests and recalculates the example’s scores. Verify the outer ZIP against the published SHA-256 as a separate step. To check a new worksheet, use the browser or Node.js 24+ from the extracted folder. No npm install is needed there.

```sh
node verify-worksheet.js classroom/example.json
node verify-worksheet.js --physics classroom/example.json
```

You can replace `classroom/example.json` with one or more exported file paths. The fast check returns 0 for the published example, 2 when at least one custom gain still needs a physics rerun and 1 on an invalid file. The physics check integrates 780 poses for each worksheet. The public challenge is separate from this exercise.

## 한국어

수업 자료 ZIP의 압축을 풀고 `go2-workshop` 폴더에서 위의 Python 명령 두 개를 차례로 실행하세요. `http://127.0.0.1:8740/classroom/?lang=ko`를 엽니다. Python 3.9 이상이면 추가 설치 없이 브라우저 실습을 진행할 수 있습니다. 종료할 때는 터미널에서 Ctrl+C를 누르세요.

처음 자세의 결과를 예측하고 고관절 이득만 바꿔 보세요. 24개 자세부터 시작하고 계산이 오래 걸리면 이득 39로 검증한 예시를 불러오세요. 수업 자료 메뉴에서 안내서와 학생용 노트북을 열 수 있습니다. 노트북은 Python 커널이 있는 Jupyter에서 실행합니다. 링크만으로는 답이 저장되지 않으므로 페이지를 닫기 전에 JSON 실습지를 내려받으세요. ↗ 표시가 있는 링크는 인터넷 연결이 필요합니다.

`check.py`는 파일과 예시 점수를 확인합니다. 직접 설정한 이득은 실습지 검토 화면이나 위의 `--physics` 명령으로 780개 자세를 다시 계산해 검증하세요. 파일은 서버에 전송되지 않습니다. 수업 결과는 공개 순위에 반영되지 않습니다.

## 日本語

教材のZIPを展開し、`go2-workshop`フォルダーで上のPythonコマンドを順に実行して、`http://127.0.0.1:8740/classroom/?lang=ja`を開きます。Python 3.9以上があれば、追加のインストールなしでブラウザ実習を始められます。終了時はターミナルでCtrl+Cを押します。

最初の姿勢で結果を予想してから、股関節のゲインだけを変えます。24姿勢で試し、計算に時間がかかる場合はゲイン39の検証済みの例を開いてください。「教材」から指導ガイドと受講者用ノートブックを開けます。ノートブックはPythonカーネルのあるJupyterで実行します。リンクに回答は含まれないので、ページを閉じる前にJSON形式で実習シートを保存してください。↗の付いたリンクにはネット接続が必要です。

`check.py`はファイルと実習例の得点を照合します。独自のゲインは提出物の確認画面か、上の`--physics`コマンドで780姿勢を再計算して検証してください。ファイルは送信されず、授業の結果は公開順位に反映されません。

## Build from source

In a source checkout, install the pinned web packages using `npm --prefix web ci --ignore-scripts` and run `python3 scripts/build_cable_site.py _site` from the repository root. Use the ZIP in `_site/classroom/`. The short commands at the top apply after extraction. [Sources and notices](NOTICE.md)
