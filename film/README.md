# 把世界装进浏览器

30 秒个人介绍短片，漫画风，1920×1080，30 帧，有配乐，没有旁白。成片：[`把世界装进浏览器.mp4`](把世界装进浏览器.mp4)；主页 README 放的是无声动图 [`preview.webp`](preview.webp)（GitHub 不能直接播放仓库里的 MP4），另有压到 10 MB 以内的有声版 [`web.mp4`](web.mp4)

一枚戴围巾的小图钉代表 Gary，每跳一下就多开一个浏览器标签页，也就翻过一页漫画。

- 画面：赛璐璐平涂、墨线描边、阴影网点（`src/toon.js`）；表情、气泡、拟声字、集中线（`src/comic.js`）；左下角的特写格是另搭的小舞台。
- 音乐：和声是动画歌里常见的“王道进行” F–G–Em–Am，全部由代码合成（`src/audio.py`）。
- 气泡和拟声字是配的戏；水、车、行人和仓库小车的运动仍是求解器算出来的。

| 时间 | 标签页 | 画面 | 数据从哪来 |
| --- | --- | --- | --- |
| 0–4 s | 你好 | 展开一张地图：“嗨，我是 Gary”“爱好是把世界装进浏览器” | 示意 |
| 4–8 s | 地球 | 云、雨、雪依次出现，对应 TerraView 的天气模块 | 陆地轮廓：Natural Earth（公有领域）；天气是示意 |
| 8–12 s | 洪水 | 开闸，图钉套着泳圈漂过三个小丘 | HydroSim 求解器实算：三驼峰溃坝算例，75 m × 30 m，约 6.4 倍速 |
| 12–16 s | 路口 | 图钉跟着人群过马路 | TrafficSim 实算：多伦多 Bay St / Dundas St W 晚高峰案例，4 倍速；图钉就是其中一位行人 |
| 16–20 s | 仓库 | 图钉坐在一台小车上 | TrafficSim 实算：“基准：24 台 AMR”预设，4.6 倍速 |
| 20–24 s | 积木 | AI 图钉把六块工具搭成塔 | 示意 |
| 24–30 s | 更多 | 标签页挤满，收成一颗住满东西的小星球 | 标签名都是公开仓库 |

多伦多数据：Contains information licensed under the Open Government Licence – Toronto。车道数来自 © OpenStreetMap contributors（ODbL）。

## 重新制作

需要 Node ≥ 22、Python（numpy、scipy、soundfile）、ffmpeg、Noto Sans CJK SC 字体和 Playwright 的 Chromium。

```bash
npm install
node src/record.mjs ../../hydrosim-web ../../trafficsim-web   # 可选：重录 data/，两个仓库要先 npm ci
python3 src/audio.py            # 配乐和音效，全部由代码合成
node src/render.mjs             # 900 帧，约 1.5 分钟
bash src/encode.sh
ffmpeg -y -i 把世界装进浏览器.mp4 -an -vf "fps=12,scale=720:-2:flags=lanczos" -c:v libwebp_anim -quality 45 -compression_level 5 -loop 0 preview.webp
```

只看几个时刻：`node src/render.mjs still 5 9.4`，图在 `build/s/`。文案、配色和时间在 `src/film.js` 各场景的开头，气泡、拟声字和特写格在同一文件的 `FX` 表里。

字体：得意黑 Smiley Sans、JetBrains Mono，均为 OFL，许可见 `src/fonts/`。
