# NOTES（作業メモ）

- 公開: https://uruurus15.github.io/niwamori-td/ （repo uruurus15/niwamori-td、main / ルート）
- 版の更新: `node tools/bump.mjs 2026.12.20b`
- テスト: `node tests/test.js`。各ステージを次の4通りで遊ばせる。
  - 何も置かない（必ず負ける）
  - 混ぜて置くボット
  - カエルだけ
  - 強化なしでのんびり
- 2026.12.20a の目安は次のとおり。混ぜて置けば星1〜3で勝つ。カエルだけだとステージ3・4・6で負ける。
- 難しさのつまみ:
  - data.js の `waveHp` の `__DIFF`（既定 3）。虫の体力だけを変え、数と露は変えない。
  - 数を増やすと露も増えて釣り合ってしまうので、数ではなく体力で難しさを決める。
  - ステージごとに `hpMul` も調整する。
- tests/eff.js は番人ごとの「使った露あたりのダメージ」、tests/diag.js は波ごとの命・露・番人を出す。
- ブラウザ確認: Workspace/.claude/launch.json の "niwamori"（8783）。
  `window.__nw`（startStage, step, place, callWave など）で早送りしてからスクショする。
