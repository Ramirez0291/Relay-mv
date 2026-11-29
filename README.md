# Relay · 接力

一支 4 分 15 秒的 MV：一根信号线从 1804 年的打孔卡走到今天，一路衰减，一路被"继电器"接住、满格重发。每个历史时刻都是一站：提花机、Mark II 日志里的飞蛾、AlphaGo 第二局、蛋白折叠、黎曼零点……最后一站是我们自己。

整支片子是一个网页。每一帧都是歌曲时间 t 的确定函数（Canvas 2D，没有随机、没有实时状态），预览、截图、成片逐帧一致。画面里只用真实的文档和数据：真笔迹、真棋谱、真蛋白坐标、真零点、真手稿。

| | |
|---|---|
| film | Claude |
| materials | Rami0291 / Gemini |
| music | musicGPT |
| storyboard | Rami0291 |

## 目录

- `film/`：片子本体（`index.html` + `src/` + `data/` + `audio/` + `fonts/`）。怎么看、怎么渲、每一幕怎么搭的，见 [film/README.md](film/README.md)。
- `tools/film.cjs`：截图、预览和成片渲染（playwright + WebCodecs + ffmpeg）。
- `docs/TREATMENT.md`：分镜与风格规则；`docs/PUNK.md`：审片标准。

## 跑起来

```
npm install
npx --yes serve film                                  # 浏览器里看，空格播放
node tools/film.cjs render --out dist/Relay_v3_1080p60.mp4   # 成片（需要 ffmpeg 和 Chrome/Edge）
```

成片视频不在仓库里（单个文件 400 MB，超过 GitHub 的文件上限），渲染出来在 `dist/`。

## 素材来源

片尾字幕里有完整来源，也写在 `film/data/credits.json`：Mark II 日志（NH 96566-KN，公有领域）、AlphaGo–李世石第二局棋谱、PDB 7JX6（CC0）、Mathlib（Apache-2.0）、黎曼 1859 年论文、贝多芬/肖邦/狄金森手稿（公有领域，Wikimedia Commons）、梭子声（freesound_community 65454）。字体为 SIL OFL。歌曲由 musicGPT 生成。
