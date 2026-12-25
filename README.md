# 人偶工坊 · Humanoit Studio

> ### ⬇️ 想直接使用？请下载完整可运行桌面版（298.6 MB，解压双击即用）
> **[下载 人偶工坊完整桌面版 ZIP（Windows x64）](https://github.com/526367064jx-glitch/humanoit-studio-zh/releases/download/v1.0.0-zh/Humanoit-Studio-Windows-Full.zip)** · [Release 页面与说明](https://github.com/526367064jx-glitch/humanoit-studio-zh/releases/tag/v1.0.0-zh)
>
> 内含 `人偶工坊.exe`（自带 .NET 8 / Node / 编辑器 / 中文工作台）、`使用说明.txt`、`版本信息.txt`，无需安装开发环境。首次启动按界面提示联网获取约 186 MB 官方角色数据即可开始创作。
>
> **注意**：点 GitHub 页面的「Code → Download ZIP」下载的是约 20 MB 的**源码包**，需要 Node.js 与命令行配置，不能直接双击运行；普通使用者请务必下载上面的完整桌面版。

> **在浏览器或单文件桌面程序里，把一名 3D 人体模特从身高、骨架、五官、发型、服装一直捏到可导出、可动画、可被 AI 助手接管的完整创作工具。**

本仓库是基于开源项目 [Humanoit](https://humanoit.dev/)（MIT，原作者 Avetis Zakharyan）构建的**中文增强版独立仓库**：在原版参数化 3D 人偶编辑器之上，补齐了全中文单文件桌面版、25×25 身材/脸型模板矩阵、36 款一键发型、图片/语音输入的 AI 助手、离线逐帧视频录制与完整的中文工程文档。

| 维度 | 一句话说明 |
| --- | --- |
| **定位** | 浏览器 + 本地 Companion 的 3D 人体模特全链路编辑器，另提供 Windows 单 exe 桌面版 |
| **核心优势** | 参数化可控 + 本地运行 + 表情/毛发/布料/骨骼一体化 + AI 助手可读写编辑状态 + 全中文开箱即用 |
| **数据归属** | 角色包、项目文件、API Key 全部留在自己电脑；不上传云端账号 |
| **代码许可** | 原项目代码 MIT；第三方角色/纹理按 [LICENSES.md](LICENSES.md) 各自条款，**受限资产不入库** |
| **详细文档** | [项目全景说明：价值 · 设计逻辑 · 功能 · 竞品对比](docs/项目全景说明.md) |

---

## 为什么值得用这套工具

1. **不是"抽卡式"AI 生成，而是毫米级可控的参数化建模。** 身高、体脂、肌肉、肩宽、胸围、腰围、臀围、局部横截面、脸部轮廓点、手指关节、指甲曲率都有独立控件与测量工具；改一个参数，其他部位按联动规则自动协调，随时可撤销。
2. **身体、脸、头发、衣服、动作在同一套工程里完成。** 不需要在 Blender、MakeHuman、Marvelous Designer、发型插件之间反复导入导出；头发按发束梳理与上色，服装支持 2D 版片编辑与布料垂坠烘焙，动画可保留当前帧继续编辑。
3. **中文桌面版是"双击即用"的单文件程序。** 自带 .NET 8 运行时、Node 服务与编辑器载荷，无需安装 Node/.NET，首次启动约 1–2 秒解包；左侧实时预览、顶部属性滑块、右侧 5×5 身材与 5×5 脸型模板矩阵，55 个命名模板点一下即套用。
4. **AI 助手不是聊天壳，而是接进命令层的真实操作者。** 支持 DeepSeek / OpenRouter / 任意 OpenAI 兼容接口，可读取当前角色状态、套用模板、修改控件；支持文字、图片（视觉模型估算比例）、语音输入；所有 AI 改动走与手工编辑同一套 zod 校验和权限开关，逐项报告已应用/被拒绝字段。
5. **导出链路面向真实生产。** 可导出可编辑工程、带骨骼与服装的 GLB、动画绑定 GLB、OBJ、尺寸 CSV、PNG（含 3840px 与透明背景）、以及 24/30fps 的 VP9 WebM 环绕视频；视频采用逐帧离线编码，慢机器只会等更久，不会丢帧或产生空文件。
6. **合规边界设计得清楚。** 仓库只提交代码与参数化预设；Epic/MetaHuman 等受限角色资产由本机 Companion 按发布方条款由用户自行获取并校验 SHA-256，不随仓库分发。

---

## 30 秒看懂能力版图

```
┌──────────────────────────────────────────────────────────────┐
│  人偶工坊桌面壳（单 exe / 全中文 / WebView2）                    │
│  实时预览 · 属性滑块 · 25+25 模板矩阵 · AI 对话 · PNG/WebM 导出   │
└───────────────────────────┬──────────────────────────────────┘
                            │ 内嵌 Node HTTP 服务（本机回环）
┌───────────────────────────▼──────────────────────────────────┐
│  3D 编辑器（Three.js + React + Vite）                          │
│  身体/脸部/手/脚 · Hair Studio · 服装版片与布料 · 姿态动画 · MCP  │
└───────────────────────────┬──────────────────────────────────┘
                            │ 授权回环连接 / 命令层校验
┌───────────────────────────▼──────────────────────────────────┐
│  Companion 本地服务 + MCP Bridge                              │
│  包管理与 SHA-256 校验 · 本地求解器 · 项目存储 · AI 密钥保管      │
└──────────────────────────────────────────────────────────────┘
```

---

## 快速开始

### 方式 A：Windows 桌面版（推荐给使用者）

构建源码后得到 `人偶工坊.exe`（本机构建产物约 299 MB，体积随载荷变化；需系统具备 WebView2 Runtime，Win11 / 多数 Win10 已内置）。**本仓库按 GitHub 单文件 100 MB 限制不提交 exe**，构建方法见 [重建桌面版](#重建桌面版)。

- 默认全中文，右上角可实时切换 中文 / English；
- 身材 25 格（5 身高 × 5 体型）+ 脸型 25 格（5 脸长 × 5 脸宽）+ 发型 36 款，全部内置参数化预设，不依赖云端下载；
- 导出图片直接保存到 `文档\人偶工坊导出`，重名自动编号。

### 方式 B：从源码运行（推荐给开发者）

需要 Node.js 22.12 或更高版本，桌面 Chrome / Edge。

```sh
npm ci
npm run dev
```

打开 `http://localhost:5848/editor`，按启动页提示运行 Companion 命令、批准本机连接并下载约 186 MB 的编辑器角色文件（无需 AI 账号）。若本机 `~/Humanoit` 已有角色包，也可直接：

```sh
node node_modules/vite/bin/vite.js --mode development
```

再打开 `http://127.0.0.1:5848/editor.html`。

```sh
npm run test:public   # 无需角色包即可运行的公共测试
npm run packages:check # 校验本机角色包完整性
```

---

## 文档索引

| 文档 | 内容 |
| --- | --- |
| **[docs/项目全景说明.md](docs/项目全景说明.md)** | **重点推荐**：全部好处、设计逻辑、功能清单、与 MetaHuman / MakeHuman / Blender / AI 抽卡工具的逐项对比、场景与限制 |
| [docs/editor.md](docs/editor.md) | 编辑器完整操作指南、快捷键、脸部雕刻、手部测量、服装与导出 |
| [docs/hair.md](docs/hair.md) | 发束梳理、剪裁、染色与发型复用 |
| [docs/packages.md](docs/packages.md) | 角色包清单、来源条款、校验与导入 |
| [docs/companion.md](docs/companion.md) | 本地 Companion 服务、文件位置与硬件支持 |
| [docs/browser-and-mcp.md](docs/browser-and-mcp.md) | 网页托管、MCP 协议对接与 AI 助手架构决策 |
| [docs/工程原则.md](docs/工程原则.md) | 本项目编码/调试/验收的工程约束与落地案例 |
| [README.upstream.md](README.upstream.md) | 上游 Humanoit 原版英文 README（保留原始说明与归属） |
| [LICENSES.md](LICENSES.md) / [LICENSE](LICENSE) | 第三方组件与资产许可 / MIT 代码许可 |

---

## 重建桌面版

```powershell
node node_modules/vite/bin/vite.js build --mode development
powershell.exe -NoProfile -ExecutionPolicy Bypass -File desktop\build-payload.ps1
dotnet publish desktop\HumanoitStudio\HumanoitStudio.csproj -c Release -r win-x64 `
  --self-contained true -p:PublishSingleFile=true `
  -p:IncludeNativeLibrariesForSelfExtract=true `
  -p:EnableCompressionInSingleFile=true -o desktop\publish
```

桌面壳源码在 `desktop/HumanoitStudio/Program.cs`，内置服务在 `desktop/server.mjs`，端到端验证脚本为 `desktop/e2e-studio.cjs` 与 `desktop/e2e-studio-ext.cjs`。

---

## 来源、许可与隐私

- 原始项目由 **Avetis Zakharyan** 创建与维护，原代码、文档与三张 Soft Porcelain v1 纹理采用 [MIT License](LICENSE)；本仓库保留原始版权与许可声明（见 [AUTHORS](AUTHORS)、[LICENSES.md](LICENSES.md)）。
- 第三方角色模型、纹理与求解器遵循各自发布方条款；受限资产**不随本仓库分发**，需用户在本机通过 Companion 自行按条款获取。
- 编辑器不要求登录；项目文件保存在用户自选目录；AI 服务商密钥仅保存在本机 `%LOCALAPPDATA%\Humanoit\ai-assistant.json`，不会回传浏览器。可选的使用统计遵循 [docs/usage.md](docs/usage.md) 中的匿名化与关闭机制。
- 请在使用任何角色资产、生成图或导出模型对外发布前，先核对 [LICENSES.md](LICENSES.md) 中对应素材的授权范围。
