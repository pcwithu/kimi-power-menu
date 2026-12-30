# Kimi Code 电源菜单插件（kimi-power-menu）

给 Kimi Code 桌面版（Windows）侧边栏加一个电源菜单：一键**刷新页面 / 重启 Kimi Code / 关闭 Kimi Code**，不用再翻托盘图标。

全部是本地 Node.js 脚本：不联网、不收集数据、不装插件、不占后台进程、不花模型 token，自动备份原版，可一键还原。

## 功能

- **电源按钮**：出现在侧边栏左下角（设置齿轮左侧），外观与 Kimi 自带图标按钮一致，支持浅色/深色主题。
- **刷新页面**：重新加载当前界面（`location.reload()`），适合页面卡住或补丁更新后立即生效。
- **重启 Kimi Code**：弹出确认框，确认后让主进程重启应用（等同内置的 restart-app：重新启动并退出当前进程）。
- **关闭 Kimi Code**：等同托盘「退出」；如果当前有任务在跑，Kimi 会弹出自己的退出确认框。
- **安全降级**：在浏览器里打开 Kimi Code 页面时没有桌面桥接，重启/关闭两项自动置灰并提示「仅 Kimi Code 桌面版支持」，刷新页面照常可用。
- **快捷键**：`Esc` 或点击空白处关闭菜单/确认框。

## 系统要求

- Windows，已安装 Kimi Code 桌面版
- Node.js（终端能运行 `node --version` 即可；没有的话去 https://nodejs.org 装 LTS 版）

## 安装

1. 下载本仓库（点 Code → Download ZIP，或 `git clone`）；也可以到 Releases 页面下载打包好的压缩包。
2. **完全退出 Kimi Code**（右下角托盘图标也要退出，确保任务管理器里没有 Kimi Code 进程）。
3. 打开终端，进入本文件夹，运行：

   ```bash
   node install.mjs
   ```

   看到 `"ok": true`、`"asarStateAfter": "patched"` 即成功。脚本在写入前会做 `node --check` 语法校验，校验不通过不会改动任何文件。

4. 重新启动 Kimi Code，看侧边栏左下角设置齿轮左侧多出一个电源按钮；点击应弹出「刷新页面 / 重启 Kimi Code / 关闭 Kimi Code」菜单。

安装脚本会自动查找 Kimi Code 安装目录（依次尝试 `D:\Agents\Kimi Code`、`C:\Agents\Kimi Code`、`D:\Kimi Code`、`C:\Kimi Code`、`E:\Kimi Code`、`F:\Kimi Code`、`%LOCALAPPDATA%\Programs\Kimi Code`、`Program Files\Kimi Code`）。原版文件自动备份到 `%USERPROFILE%\.kimi-code\kimi-power-menu-backup\`（`boot.js` + `app.asar`）。

### 安装目录不在默认位置

先找到有 `Kimi Code.exe` 的安装目录，设置环境变量后再运行（把路径换成实际路径）：

```bat
:: cmd
set KIMI_DESKTOP_DIST=C:\你的路径\Kimi Code\resources\desktop-dist
set KIMI_POWER_ASAR=C:\你的路径\Kimi Code\resources\app.asar
node install.mjs
```

PowerShell 用 `$env:KIMI_DESKTOP_DIST='...'`、`$env:KIMI_POWER_ASAR='...'`。

## 使用

点击侧边栏左下角电源按钮（设置齿轮左侧）：

| 菜单项 | 行为 | 说明 |
|---|---|---|
| 刷新页面 | `location.reload()` | 重新加载界面，立即生效；不影响后台任务 |
| 重启 Kimi Code | 确认框 → 重启应用 | 会中断正在进行的任务，先确认再执行 |
| 关闭 Kimi Code | 退出应用 | 等同托盘「退出」；忙碌会话时走 Kimi 自带的退出确认 |

`window.__kimiPowerMenu` 提供脚本接口：`version`、`open()`、`close()`、`toast(text, ms)`。

## 状态检查

```bash
node status.mjs
```

输出 `bootPatched`（boot.js 是否含本补丁标记块）、`asarState`（`original` / `patched` / `partial` / `unknown`）以及备份是否存在。

## 还原

在本文件夹运行：

```bash
node restore.mjs
```

- 移除 `boot.js` 里本补丁的标记块，不影响其它补丁（如 `kimi-smooth-stream`、`kimi-usage-patch`）。
- 反向还原 `app.asar` 里的主进程补丁（移除 preload 桥接与 `kimi:power-menu` 监听，保持文件有效）。
- 想直接还原到首次安装前的备份（`boot.js` 和 `app.asar` 都会覆盖为原版），运行 `node restore.mjs --from-backup`。

## 与其它补丁共存

- `boot.js`：本补丁只读写自己的一对标记块 `/*==kimi-power-menu:start==*/` … `/*==kimi-power-menu:end==*/`，追加在文件末尾，可以和 `kimi-smooth-stream`、`kimi-usage-patch` 同时使用；重复运行 `node install.mjs` 是幂等的。
- `app.asar`：本补丁只改 `out/preload.cjs` 和 `out/lifecycle-*.cjs` 两个文件，且采用「追加式重建」：改动后的文件内容追加到数据区末尾，只更新 header 里这两个文件的 offset/size/integrity，其余文件字节与偏移完全不变。所以：
  - 正在运行的 Kimi Code 仍能按内存里的旧 header 读旧数据，安装过程不会影响当前会话；
  - 其它同样通过「扫描当前 asar 内容再重建」方式打补丁的脚本（例如 `kimi-usage-patch` 的 asar 补丁）可以叠加使用，各自的插入串互不干扰。

## 生效时机

- `boot.js` 部分：下次**刷新页面或重启**后生效。
- `app.asar` 部分：Kimi Code 启动时读取，必须**完全退出（含托盘）再启动**才生效；未重启前菜单里的重启/关闭会显示为不可用（浏览器环境同理）。

## Kimi Code 更新后

Kimi Code 自动更新会覆盖 `boot.js` 和 `app.asar`，补丁会失效。更新后重新运行一次 `node install.mjs` 即可。

## 工作原理

- **渲染层**：向 `resources/desktop-dist/boot.js` 末尾追加带标记块的脚本。脚本用 `MutationObserver`（rAF 节流）在 `.side-footer` 的 `.side-footer-settings` 前插入电源按钮；点击后在 Shadow DOM 里渲染菜单与确认框，样式全部复用 Kimi 的 CSS 变量（`--color-menu-bg`、`--shadow-menu`、`--radius-lg` 等），带系统色 fallback。
- **主进程**：给 `app.asar` 打两处小补丁：
  - `out/preload.cjs`：在 `window.kimiDesktop` 上增加 `powerMenu(action)`，通过 IPC 发送 `kimi:power-menu`；
  - `out/lifecycle-*.cjs`：增加 `kimi:power-menu` 监听，只接受主窗口 webContents 发来的消息；`restart` 走内置重启逻辑（设跳过退出确认 → `app.relaunch()` → `app.quit()`），`quit` 走 `app.quit()`（与托盘退出相同，忙碌会话仍弹 Kimi 自带确认框）。
- 不修改 Kimi 的任何配置、数据库或用户文件。

## 兼容性与注意事项

- 只在 Windows + 当前版本 Kimi Code 上测试过；其他版本可能不兼容（`install.mjs` 找不到锚点时会报错并**不改动任何文件**）。
- `app.asar` 的修改依赖当前版本的文件名与代码结构；Kimi Code 更新后如果 `install.mjs` 提示不兼容，请等补丁适配后再安装。
- 重启会中断正在进行的任务，菜单里有二次确认；关闭交给 Kimi 自带的退出确认。
- 补丁修改的是 Kimi Code 安装目录下的 `boot.js` 和 `app.asar`，请自行评估风险；用 `restore.mjs` 可随时还原。
- 备份在 `%USERPROFILE%\.kimi-code\kimi-power-menu-backup\`，不要删除。
- 本地开发用的测试脚本（含本机路径与会话 ID）不随仓库发布。

## 让 AI 帮你安装

把本仓库/压缩包解压后，对 Kimi Code 或其他 AI 助手说：

> 请阅读 `给AI的安装说明.md`，按步骤帮我安装 Kimi Code 电源菜单插件。

## 文档

- `使用说明.txt` —— 详细安装/使用/还原/常见问题
- `给AI的安装说明.md` —— 给 AI 助手的安装指引
- `更新日志.txt` —— 全部版本迭代记录

## License

MIT，见 `LICENSE`。
