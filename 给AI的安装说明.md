# 给 AI 助手的安装说明：Kimi Code 电源菜单插件

你正在帮用户给 Windows 上的 Kimi Code 安装一个本地补丁（当前目录就是补丁根目录，含
`install.mjs`、`restore.mjs`、`status.mjs`、`src/power-menu.js`）：

- 补丁功能：在 Kimi Code 侧边栏左下角（设置齿轮左侧）加一个电源按钮，点开可
  「刷新页面 / 重启 Kimi Code / 关闭 Kimi Code」。
- 做法：
  1. 在 `resources/desktop-dist/boot.js` 末尾追加一段带标记块
     （`/*==kimi-power-menu:start==*/` … `/*==kimi-power-menu:end==*/`）的渲染层脚本；
  2. 给 `resources/app.asar` 打两处主进程小补丁：`out/preload.cjs` 增加
     `window.kimiDesktop.powerMenu(action)`（发送 IPC `kimi:power-menu`），
     `out/lifecycle-*.cjs` 增加对应监听（`restart` 走内置重启逻辑，`quit` 走
     `app.quit()`）。修改采用「追加式重建」：只更新这两个文件的 offset/size/integrity，
     其余文件字节与偏移不变。

补丁不改任何配置、不联网、不收集数据、不装插件、不占后台进程。

## 环境要求
- Windows，已安装 Kimi Code 桌面版
- Node.js（终端能运行 `node --version` 即可；没有的话先让用户安装 Node.js LTS）

## 步骤
1. 确认当前目录里有 `install.mjs`、`restore.mjs`、`status.mjs`、`src/power-menu.js`。
2. 请用户**完全退出 Kimi Code（包括托盘图标）**。可以用
   `tasklist | findstr /i "Kimi Code"` 检查，仍有进程就请用户自己退出，
   不要强杀正在工作的会话。
3. 可选：先运行 `node install.mjs --dry-run` 查看目标路径与改前改后状态（不写入）。
4. 在当前目录运行 `node install.mjs`。
   - 成功输出包含 `"ok": true`、`"bootChanged"`、`"asarChanged"`、
     `"asarStateAfter": "patched"`、`"bootSha256"`、`"asarSha256"`。
   - 脚本写入前会对合并后的 `boot.js` 做 `node --check` 语法校验，并检查 `app.asar`
     里能否找到两个锚点；任一失败会直接退出且**不改动任何文件**。
   - 如果提示"找不到 boot.js"或"找不到 app.asar"：让用户找到有 `Kimi Code.exe`
     的安装目录，设置环境变量后重试（把路径换成实际路径）：
     - cmd：
       `set KIMI_DESKTOP_DIST=安装目录\resources\desktop-dist`
       `set KIMI_POWER_ASAR=安装目录\resources\app.asar`
       `node install.mjs`
     - PowerShell：
       `$env:KIMI_DESKTOP_DIST='安装目录\resources\desktop-dist'`
       `$env:KIMI_POWER_ASAR='安装目录\resources\app.asar'`
       `node install.mjs`
   - 如果提示"未找到可识别的 preload / 生命周期代码，当前 Kimi Code 版本可能不兼容"：
     停止安装，把 Kimi Code 版本号告诉用户，不要尝试手工改 asar。
   - 如果提示写入失败：请用户完全退出 Kimi Code 后重试；如果 Kimi Code 装在
     `C:\Program Files` 下，需要用管理员权限打开终端。
5. 可选验证：
   - 运行 `node status.mjs`，应看到 `"bootPatched": true`、`"asarState": "patched"`；
   - 对输出里的 `bootPath` 运行 `node --check "<boot.js 路径>"`，应无输出且退出码为 0。
6. 请用户重新启动 Kimi Code，验证：
   - 侧边栏左下角设置齿轮左侧出现电源图标按钮；
   - 点击弹出「刷新页面 / 重启 Kimi Code / 关闭 Kimi Code」菜单；
   - 点「重启 Kimi Code」弹出确认框，取消不重启；确认后应用重启；
   - 点「刷新页面」界面重新加载且按钮仍在。
7. 如果 Kimi Code 出现异常或用户想撤销：在当前目录运行 `node restore.mjs`
   （移除 boot.js 标记块并反向还原 app.asar 补丁，不影响其它补丁）。只想还原首次
   安装前的完整原版时用 `node restore.mjs --from-backup`（会覆盖整个 boot.js 和
   app.asar，先确认用户没有装其它 boot.js / asar 补丁）。

## 注意
- 原版备份在 `%USERPROFILE%\.kimi-code\kimi-power-menu-backup\`（`boot.js`、`app.asar`
  及对应 `.json`），不要删除。
- `install.mjs` 只读写 `boot.js` 里自己的一对标记块，重复运行是幂等的；
  如果 `boot.js` 里已有其它补丁块（例如 `kimi-smooth-stream`、
  `kimi-usage-patch` 的 `/* KIMI_USAGE_UI_PATCH_START */`），保留它们，不要删除或重写。
- Kimi Code 自动更新会覆盖 `boot.js` 和 `app.asar`，更新后重新运行一次 `node install.mjs` 即可。
- 只允许改动 `resources/desktop-dist/boot.js` 和 `resources/app.asar`；不要改用户的
  `config.toml`，不要卸载或重装 Kimi Code。
- `boot.js` 补丁刷新页面/重启后生效；`app.asar` 补丁必须完全退出（含托盘）重启后生效。
- 详细版本历史见 `更新日志.txt`，使用说明见 `使用说明.txt`。

## 给用户的完成回复模板
- 已完成：Kimi Code 电源菜单插件 v1.0.0 已安装（已备份原版 boot.js 和 app.asar）。
- 验证方式：完全退出 Kimi Code（含托盘）后重新打开，点击侧边栏左下角设置齿轮左侧的电源按钮，测试刷新/重启/关闭。
- 异常处理：在补丁目录运行 `node restore.mjs` 可移除补丁并还原；`node restore.mjs --from-backup` 还原首次安装前的原版。
