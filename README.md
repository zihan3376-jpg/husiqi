# 小qiqi · 出走相册

GitHub Pages 发布目录为 `main` 分支的 `/docs`。它包含地图和仓库中的相册快照。线上新增的相册由 Sites 保存。

管理入口由现有的 Sites 站点提供。服务端实现位于 `worker/index.js`。Sites 构建使用 `node build.mjs`，需要站点的 `.openai/hosting.json`、`BUCKET` 存储绑定及服务端的 `ALBUM_EDITORS` 环境变量。
