# Working on Humanoit

For character likeness, fitting and visual review, start with [Humanoit fitting](skills/humanoit-fitting/SKILL.md). Follow the relevant guide for [body](skills/humanoit-body/SKILL.md), [face](skills/humanoit-face/SKILL.md), [hair](skills/humanoit-hair/SKILL.md), [smoothing](skills/humanoit-smoothing/SKILL.md), [hands](skills/humanoit-hands/SKILL.md), [feet](skills/humanoit-feet/SKILL.md), [stylization](skills/humanoit-stylization/SKILL.md), [anime](skills/humanoit-anime/SKILL.md) or [Tripo and scans](skills/humanoit-tripo/SKILL.md). Keep study files private.

Before assigning, creating, fitting, matching, reviewing or packaging any garment, shoe or accessory, read [Humanoit clothing](skills/humanoit-clothing/SKILL.md) and [photographic material review](skills/humanoit-clothing/references/materials.md). Apply the same photographic standard to project pieces and Library work. In [New Human](skills/humanoit-wizard/SKILL.md#project-garments) use project tools only. Show drafts immediately. Request normal approval only after independent critique and personal lead inspection clear every defect on the current version.

## Keep restricted assets out of the repository

For every change, check what will enter Git, the web build and the Companion installer. If redistribution is prohibited or unclear, keep the files out of all three. This applies to models, weights, rigs, textures, datasets and any restricted derivatives, including converted files, previews, test fixtures and data embedded in source. Use synthetic fixtures for tests.

## Add external assets through Companion

Commit the integration code, package metadata and required notices. Let users obtain the actual files on their own machines through **Settings → Integrations → Packages**.

1. Check the publisher’s terms for the intended use and download method. If automated downloads are allowed, fetch directly from an authorized source after the user reviews the terms and chooses **Download**. Otherwise, support local import of a copy the user is authorized to use. If neither path is clear, leave the asset out and flag the issue.
2. Follow [the package catalog](services/package-catalog.mjs). Record the publisher, terms, revision, source, expected byte count and SHA-256. The browser requests a package by ID. Companion controls the source and destination.
3. Reuse [the verified downloader](services/package-download.mjs) and [package store](services/package-store.mjs). Keep downloads, conversion work and installed files in private storage outside the checkout. When a package is missing, guide the user to setup and keep unrelated features available.
4. Update [package setup](docs/packages.md) and [license notices](LICENSES.md). Test missing, invalid and successfully installed packages.

## Before committing

Inspect the staged files and run `npm run packages:audit -- --source-only`. For packaging changes, rebuild the affected artifacts and run `npm run packages:audit` to check them too. Run `npm run licenses:check` when dependencies or notices change. The audit catches known files and patterns. Always review the rights for new inputs separately.

## 工程工作原则（2026-12-20 纳入，源自 `C:\Users\002\.codex\AGENTS.md`）

所有人偶工坊改动（含 `desktop/` 桌面封装、`src/studio-app/` 工作台与预置模板）都遵循 [工程工作原则](docs/工程原则.md)：需求先复述目标/限制/验收；修复先复现基线，改后跑测试或真实流程对比证据，不虚报完成度；能用架构、类型或 API 约束的就不靠人工记规则。

桌面版补充约束：

- 前端必须用 `vite build --mode development`（直连本机 `/api` 中间件，不依赖 Companion）；改完前端后重打载荷并重新发布 exe（见 README「人偶工坊 · 桌面版」）。
- 用户可见界面默认全中文；新增文案写中文或同步补 `src/studio-app/dict.js`，并跑 `desktop/e2e-studio.cjs` 检查残留英文。
- 导出/录制落盘链路：`saveBytes()` → WebView2 `postMessage({type:'save'})` → `Program.cs` 写入 `文档\人偶工坊导出`；内置 Node 通过 `HUMANOIT_PARENT_PID` 看门狗随桌面壳退出。
- 验证顺序：`node --test tests/studio-templates.test.mjs` → 构建 → `desktop/e2e-studio.cjs`（先 `PORT=5890 node desktop/server.mjs`）→ 启动真实 exe 冒烟；语音与视觉图片分析需真实 API Key / 麦克风，报告中要如实标注未由自动化覆盖。
