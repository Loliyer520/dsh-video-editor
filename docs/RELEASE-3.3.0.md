# D剪 3.3.0

正式支持 **标准 DSH 插件** 分发形态，实现 **DSH 0.2（React 18）与 DSH 0.3（React 19）单产物双兼容**。

## 标准 DSH 插件安装（推荐）

任意 DSH 启动器（官方 CLI / Web / 桌面端 / DSHL）直接通过内置 plugin-manager 安装：

```bash
dsh plugin --profile <profile名> add github:Loliyer520/dsh-video-editor
```

也可指定本版本标签：

```bash
dsh plugin --profile <profile名> add github:Loliyer520/dsh-video-editor#v3.3.0
```

## 本版更新

- **标准 DSH 插件形态**：根 `package.json` 声明 `dsh.bundle.patch`、`dsh.client` 与 `engines.dsh`，构建自包含 `dist/plugin/`（宿主桥接、客户端面板、内置引擎依赖与 `djian-edit` / `djian-style` 技能）；非 DSHL 环境下由宿主插件按需自动拉起并托管本机引擎。
- **DSH 0.2 / 0.3 单产物双兼容**（`engines.dsh: ">=0.2.0-rc.2 <0.4.0"`）：
  - 移除 `cordis.patch.yml` 中 DSH 0.3 已废弃的 `{{cwd}}` 模板变量（工作目录由宿主自动注入）。
  - 轨道遮罩移除 `react-dom/server` 内联，改为纯 SVG 序列化，单一 `dist/plugin/client.js` 同时兼容 React 18 与 React 19 宿主。
  - 所有 `djian_*` 工具声明 `host: 'independent'`，兼容 DSH 0.3 远程 exec-host 架构；会话历史恢复优先使用异步 `session.readEvents()` 并回退 `session.eventAt()`。
  - 修复自动拉起引擎子进程在 CLI / headless 场景下阻塞宿主退出的问题，增加父进程退出看门狗。
- **合规与质量门禁**：补齐仓库 MIT `LICENSE` 与 `djian-style` 上游风格库（`mg-styles-15`）归属说明，新增 `npm run check:plugin` 标准插件格式自检。
- **仓库更名**：仓库正式更名为 `Loliyer520/dsh-video-editor`。

## DSHL 整合包（兼容保留）

仍使用 DSHL 启动器一键导入的用户，可直接下载本页附件中的 `djian-3.3.0.dspack`（及 `.sha256` 校验文件）。

## 验证

- 类型检查 `npm run check`、208 项单元测试 `npm test`、像素渲染测试（遮罩/文字渐变）、标准插件自检 `npm run check:plugin`、`npm run pack` 整合包构建与自检全部通过。
- 实测同一份 `dist/plugin/client.js` 在 React 18.3.1 与 React 19.3.1 下均可加载；在真实 DSH `0.3.0-rc.1` Web（无头 Chrome）与 headless CLI 下完整跑通（persona、24 个 `djian_*` 工具、双技能注册、右侧栏「D剪」与「资源库」双面板 0 控制台错误）。
