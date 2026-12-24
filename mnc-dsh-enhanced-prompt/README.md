# mnc-dsh-enhanced-prompt

面向 DeepSeek Harness（DSH）的提示词增强插件。它在输入框旁放一个按钮：读取当前草稿，调用模型把它改写成更清晰、更完整、可直接执行的提示词，然后**原地**替换回输入框——不发送消息，也不会自动执行任何任务。

实现结构、HTTP 信封、Client 槽位和配置方式参考了 `dsh-prompt-rewriter` v1.14.0；包名、Loader 行、Client 模块、路由、配置键、Locale 命名空间、槽位 id 和斜杠命令均使用 `mnc-dsh-enhanced-prompt` 或对应前缀，因此两个插件可以在同一个 profile 中共存，也可以按本文件的迁移表替换原插件。v1.1.0 新增了与参考插件规则正文一致的「意图优先」模式，以及对应的模式菜单与快捷键；v1.2.0 对齐了输入框按钮的鲸鱼尾图标、旋转动画与状态反馈样式；v1.2.1 让输入框文本为空时隐藏整套增强控件；v1.3.0 移除了 WorkBuddy 模式；v1.3.1 将忙碌提示精简为「点击停止」；v1.3.2 将无需改动提示精简为「无需改动」；v1.3.3 精简图标素材的来源说明；v1.3.4 补充四种模式的具体区别与使用场景；v1.3.5 将模式显示名精简为「意图优先」。

## 功能

- **一键原地改写**：输入框右侧的鲸鱼尾按钮把草稿改写成更清晰的提示词，结果直接回填到输入框。
- **保留原意与约束**：系统规则明确要求保留意图、范围、语气、显式事实与硬约束（数字、路径、版本、格式、禁止项、验收标准等），不得回答或执行草稿，也不得反问用户。
- **四种模式并存**：`balanced`（默认，补齐目标 / 输入 / 范围 / 输出 / 质量标准）、`minimal`（最小改动）、`technical`（工程与技术任务），以及 `mnc-dsh-enhanced-prompt:intent-first`（意图优先，规则正文取自参考插件 v1.14.0 并附加 MNC 保真守卫）。
- **输入框内切换模式**：按钮旁的当前模式徽标、按钮右键或模式快捷键会打开模式菜单；`↑` / `↓` 移动、`Home` / `End` 跳转、`Enter` / 空格应用、`Esc` 关闭。选择会通过带前缀的 `ruleSet` 配置立即持久化；设置页下拉也提供同一组四种模式。
- **可撤销**：增强成功后按钮变成回退箭头，一键恢复原草稿；编辑器自身的 `Ctrl+Z` / `Cmd+Z` 仍然可用。
- **错误可见**：非文本、超长、无模型、超时、模型错误、凭据/限流/上下文超限等都有明确错误信息；失败时不覆盖草稿，按钮可重试。空输入在界面中直接隐藏整套增强控件，HTTP 接口仍返回 `DRAFT_EMPTY`。
- **上下文可控**：默认参考当前会话最近的文字消息；蓝点表示下一次会使用上下文；可在设置中关闭。
- **模型可选**：默认跟随当前会话模型，也可固定一个单独的改写模型。
- **可配置快捷键**：增强快捷键默认 `Mod+Shift+E`（macOS 为 `Cmd+Shift+E`，其他平台为 `Ctrl+Shift+E`）；模式菜单快捷键默认 `Mod+Alt+R`。两者各有独立开关，并受总开关约束。
- **斜杠命令**：`/mnc-enhance <草稿>` 直接返回增强结果，不发送给 Agent。
- **可独立安装**：没有构建步骤；Host 是标准 ESM，Client 使用 DSH 的 `window.__ModuleLoader__` 工厂格式。

## 四种模式说明与使用场景

四种模式共用同一个模型、上下文设置、错误处理和发送限制；区别在于送给模型的改写规则，以及扩写的力度。不知道选哪个时保持默认的 **均衡** 即可。

| 模式 | 徽标 | 具体做法 | 推荐使用场景 | 注意事项 |
|---|---|---|---|---|
| **均衡（默认）** | 均 | 推断目标，补齐目标、输入、范围、方法、输出与质量标准；只添加与任务有关的细节，通常约为原文的 1.2–3 倍 | 日常写需求、一句话草稿、拿不准选哪个模式 | 不擅自扩大范围；未知细节交给执行者决定并说明假设 |
| **简洁** | 简 | 尽量保留原句和结构，只修歧义、语法和表达，不扩写新要求，通常不超过原文约 1.8 倍 | 只想润色措辞、修正表达，不想改变原文风格 | 草稿已经清楚时返回「无需改动」 |
| **技术** | 技 | 补全技术任务的输入、环境、约束、交付物和验收标准；保留版本、命令、路径，不擅自添加技术栈 | 写代码、接口、测试、自动化部署，或交给开发助手的任务 | 非技术草稿会按接近均衡的方式处理 |
| **意图优先** | 意 | 先推断真正目标，再按目标、输入、范围、方法、输出、质量标准扩写，允许把一句话扩展成完整 brief，通常可达原文约 2–5 倍 | 草稿很简短或模糊、需要完整执行说明，或希望模型主动补全缺失维度 | 扩写更积极；未指定的选择会交给执行者并声明假设。规则正文来自参考插件并附加 MNC 保真守卫 |

**快速选择**：日常默认用 **均衡**；只想改措辞用 **简洁**；代码和工程需求用 **技术**；草稿太薄或想要一份完整可执行说明用 **意图优先**。

补充说明：

- 表中的比例是规则给模型的写作指引，不是硬性截断；最终写入仍受 `mncDshEnhancedPromptMaxOutputChars`（默认 12000 字符）限制。
- 所有模式都要求保留原意、显式事实和硬约束，不回答草稿、不反问、不自动发送。
- 如果模型只给出反问，插件会改用 **简洁** 模式重试；仍只得到反问则保留原草稿并提示，不把问句写回输入框。
- 模式可在输入框的模式徽标/右键菜单、模式快捷键或设置页切换；具体操作见下文「切换模式」。

## 目录结构

```text
mnc-dsh-enhanced-prompt/
├── package.json          # 包清单、dsh.bundle / dsh.client 声明、依赖、exports、files
├── cordis.patch.yml      # bundle patch：插入一行 id/name 均为 mnc-dsh-enhanced-prompt 的插件
├── index.js              # Host 半：路由、模型调用、历史裁剪、规则调用、设置、斜杠命令
├── rules.mjs             # 规则正文、输出契约、规则别名与默认值
├── mnc-intent-first-rules.mjs # 意图优先规则正文（取自参考插件 v1.14.0，逐字保留）
├── client.js             # Client 半：输入框按钮、撤销/取消/错误提示、设置页、快捷键监听
├── locale/
│   ├── en.json           # 插件管理器显示元数据（英文）
│   └── zh.json           # 插件管理器显示元数据（中文）
├── icon.svg              # 鲸鱼尾 + MNC 徽标图标（尾轮廓为 MIT 素材，见 NOTICE）
├── tests/                # 不随 npm 包发布；本地验证 Host、Client 模块和元数据
├── README.md             # 本文件
├── LICENSE               # MIT
├── NOTICE.md             # 参考项目说明与素材来源
└── package-lock.json     # 本地开发的依赖锁（发布时由 npm 管理依赖）
```

运行时文件均列在 `package.json#files` 中：`index.js`、`rules.mjs`、`mnc-intent-first-rules.mjs`、`client.js`、`cordis.patch.yml`、`locale/*.json`、`icon.svg`、`README.md`、`LICENSE`、`NOTICE.md`。`tests/` 不进入 npm 包，但保留在源码目录中。

## 依赖与环境

| 项目 | 要求 | 说明 |
|---|---|---|
| DSH | `>=0.1.0`（本版本在 `0.3.0-rc.5` 上开发和验证） | 需要提供 `connection.fetch`、Client `slots`、`locale`、`remote.session` 以及可选的 `remote.models` 服务 |
| Node.js | `>=22.0.0` | Host 使用 `AbortSignal.any`、`AbortSignal.timeout`、全局 `Response`/`Request` |
| npm 运行时依赖 | `@deepseek-ai/schemastery@^3.18.1` | 唯一直接依赖；用于导出 `Config`（volatile 配置 schema） |
| 宿主机提供的可选 peer | `@deepseek-ai/dsh-client-ui-conversation`、`@deepseek-ai/dsh-client-locale` | 已在 `dsh.client.inject` 中声明，由 DSH 提供，不需要在插件里安装 |
| 构建工具 | 无 | Host 直接 ESM 加载；Client 是可直接加载的工厂脚本 |

Host 在运行时使用：`ctx.connection.fetch.register`、`ctx.llm.prepareCall/listProviders/resolveModelInfo`、`ctx.get('sessions')`、`ctx.get('sessionProjections')`、`ctx.get('agentDefaultModel')`、`ctx.get('settings')` 和 `commands.register`。其中会话、设置、模型默认值和斜杠命令都按可选服务处理；缺少 `llm` 时增强接口不会注册。

## 安装与启用

### 方式 A：从本地目录安装（推荐）

```sh
# 1. 安装插件自己的运行时依赖（本地目录安装时，DSH 链接的是源码目录）
cd /path/to/mnc-dsh-enhanced-prompt
npm install --ignore-scripts

# 2. 安装到正在使用的 profile（把 desktop 换成你的 profile 名）
dsh plugin --profile desktop add "$PWD"

# 3. 重启一次 DeepSeek Harness（首次安装必须；之后 Host 变更也需要重启）
```

也可以在 DSH Desktop 的 **设置 → 插件 → 添加插件** 中选择这个目录。插件管理器会在安装时处理 bundle 选择和依赖；若它没有自动安装目录内的依赖，请先执行上面的 `npm install --ignore-scripts`。

### 方式 B：从打包文件安装

```sh
cd /path/to/mnc-dsh-enhanced-prompt
npm pack
dsh plugin --profile desktop add ./mnc-dsh-enhanced-prompt-1.3.5.tgz
```

### 启用检查

1. 安装后该 bundle 默认启用：`cordis.patch.yml` 会插入一行 id 为 `mnc-dsh-enhanced-prompt` 的 Host 插件。
2. 打开 **设置 → 提示词增强（MNC）**（英文界面为 **MNC prompt enhance**），确认设置页能打开。
3. 在一个会话的输入框里输入非空草稿；输入框右侧应出现鲸鱼尾按钮和模式徽标。
4. 建议卸载或停用旧的 `dsh-prompt-rewriter`，否则界面会出现两个增强按钮，也会各自发起模型调用。两者因命名全部隔离，可以在排查时临时并存。

### 停用与卸载

在插件管理里停用或移除 `mnc-dsh-enhanced-prompt`。如果手工改过 profile 的 `cordis.patch.yml`，同时删除对应覆盖项。插件卸载时会中止自己的在途请求并移除路由、槽位、样式与快捷键监听。

## 配置

所有配置项都带 `mncDshEnhancedPrompt`（camelCase）前缀。`ruleSet` 之外的运营上限用于防止误用，不暴露在设置页，只能编辑 profile 的 `cordis.patch.yml`。

### 配置项清单

| 配置项 | 默认值 | 设置页可写 | 说明 |
|---|---|---:|---|
| `mncDshEnhancedPromptUseCustomModel` | `false` | 是 | 是否固定使用单独改写模型；`false` 时跟随当前会话模型 |
| `mncDshEnhancedPromptProvider` | `""` | 是 | 固定模型的服务商 id；与模型 id 同时非空且开关开启才生效，否则回退到当前会话模型 |
| `mncDshEnhancedPromptModel` | `""` | 是 | 固定模型的模型 id |
| `mncDshEnhancedPromptRuleSet` | `balanced` | 是 | 规范值：`balanced` / `minimal` / `technical` / `mnc-dsh-enhanced-prompt:intent-first`；也接受输入别名 `legacy`→`minimal`、`intent-first`→意图优先、`mnc-intent-first`→意图优先；写入和响应会规范化为带命名空间的值。已移除的 WorkBuddy 值不再识别，配置中残留时回退为默认 `balanced` |
| `mncDshEnhancedPromptReferenceContext` | `true` | 是 | 是否读取当前会话最近文字消息作为数据参考 |
| `mncDshEnhancedPromptShortcutEnabled` | `true` | 是 | 快捷键总开关；关闭后增强快捷键和模式切换快捷键都不生效 |
| `mncDshEnhancedPromptShortcut` | `Mod+Shift+E` | 是 | 增强快捷键组合；`Mod` 在 macOS 是 Cmd，在其他系统是 Ctrl；空字符串表示停用组合键 |
| `mncDshEnhancedPromptRuleShortcutEnabled` | `true` | 是 | 模式切换快捷键的独立开关；仍受上一行总开关约束 |
| `mncDshEnhancedPromptRuleShortcut` | `Mod+Alt+R` | 是 | 打开模式菜单的快捷键组合；空字符串表示停用组合键；菜单内用方向键选择、Enter 应用、Esc 关闭 |
| `mncDshEnhancedPromptMaxDraftChars` | `8000` | 否 | 草稿 Unicode 码点上限；超过时拒绝，不截断 |
| `mncDshEnhancedPromptMaxOutputChars` | `12000` | 否 | 改写结果 Unicode 码点上限；超过时拒绝写入，不悄悄截断 |
| `mncDshEnhancedPromptMaxOutputTokens` | `2000` | 否 | 首次请求输出预算；实际起始值为它加上 1500 token 推理余量，并受模型声明上限和 16000 硬上限约束 |
| `mncDshEnhancedPromptTimeoutMs` | `90000` | 否 | 一次增强的端到端超时（毫秒），上限 600000 |
| `mncDshEnhancedPromptHistoryTokenBudget` | `6000` | 否 | 历史注入的估算 token 预算 |
| `mncDshEnhancedPromptHistoryMaxMessages` | `24` | 否 | 最多参考多少条历史文本消息 |
| `mncDshEnhancedPromptHistoryMessageChars` | `4000` | 否 | 单条历史消息保留的最大字符数 |

模式顺序固定为：`balanced`、`minimal`、`technical`、`mnc-dsh-enhanced-prompt:intent-first`。默认仍是 `balanced`。`balanced` 适合一句话草稿；`minimal` 做最小改动并尽量保留原句；`technical` 面向工程、自动化与代码任务；意图优先的规则正文逐字取自参考插件 v1.14.0，并额外附加 MNC 保真守卫（详见「与参考实现的差异」）。

### 在 profile 中覆盖配置

编辑 profile 目录下的 `cordis.patch.yml`（当前桌面版通常是 `~/.dsh/profiles/desktop/cordis.patch.yml`）。已有 `- id: mnc-dsh-enhanced-prompt` 覆盖项时修改它，否则加入类似条目：

```yaml
- id: mnc-dsh-enhanced-prompt
  name: mnc-dsh-enhanced-prompt
  config:
    mncDshEnhancedPromptUseCustomModel: false
    mncDshEnhancedPromptProvider: ""
    mncDshEnhancedPromptModel: ""
    mncDshEnhancedPromptRuleSet: balanced
    mncDshEnhancedPromptReferenceContext: true
    mncDshEnhancedPromptShortcutEnabled: true
    mncDshEnhancedPromptShortcut: Mod+Shift+E
    mncDshEnhancedPromptRuleShortcutEnabled: true
    mncDshEnhancedPromptRuleShortcut: Mod+Alt+R
    mncDshEnhancedPromptMaxDraftChars: 8000
    mncDshEnhancedPromptMaxOutputChars: 12000
    mncDshEnhancedPromptMaxOutputTokens: 2000
    mncDshEnhancedPromptTimeoutMs: 90000
    mncDshEnhancedPromptHistoryTokenBudget: 6000
    mncDshEnhancedPromptHistoryMaxMessages: 24
    mncDshEnhancedPromptHistoryMessageChars: 4000
```

改 profile patch 后需要重启/重新组合 profile。设置页里的 9 项被 `Config` 声明为 volatile，保存后立即生效，不需要手工编辑 YAML。

注意：DSH 的覆盖项会替换完整的 `config`；不要只把想改的一个键写在覆盖项里而期待其余键保留。上面的完整示例可作为起点。非法值在 Host 侧会回退到默认值。

## 使用方式

### 输入框按钮

1. 在输入框输入草稿（至少一个非空白字符），按钮和模式徽标才会出现。
2. 点击鲸鱼尾按钮；期间按钮显示旋转指示和「点击停止」，再点一次会取消请求，草稿保持不变。
3. 成功后草稿被替换为改写结果，按钮变成回退箭头。
4. 点击回退箭头可恢复原草稿；直接编辑结果后，回退按钮消失，避免覆盖你已经改过的内容。
5. 失败时按钮变为错误图标并显示原因；点击原因可展开全文和明确的「重试」按钮，点击主按钮也可以重试。失败不会覆盖草稿。
6. 如果请求返回 `UNCHANGED` 或结果与原始草稿相同，界面只提示「无需改动」；模型只给出反问时会保留原草稿并给出相应提示，不会把可疑内容写进输入框。

如果增强过程中切换到别的会话，请求仍会继续；回到原会话且草稿未改动时，结果会自动写入，否则会提示结果未写入。该行为由每个 `sessionId` 独立的任务记录保证。

输入框文本变为空或只有空白字符时，整套增强控件（增强按钮、模式徽标、提示/错误摘要、重试按钮和模式菜单）立即隐藏；此前留下的完成提示、错误、取消提示和未落盘的临时状态也会清除，不会在你重新输入时突然出现。清空草稿不会取消已经在后台运行的请求；如果请求随后返回，结果不会被写入空草稿。后台任务完成后重新输入文本，如果草稿已变化，也不会误用旧结果。

按钮右下角的蓝点表示“下一次点击会参考本会话上下文”：它只在 `mncDshEnhancedPromptReferenceContext` 为真、当前会话已有至少一条非空用户消息且当前不处于运行/撤销状态时出现。

### 切换模式

按钮右侧的小徽标显示当前模式（中文缩写为「均 / 简 / 技 / 意」，英文为 `B / Min / T / IF`），悬停提示会给出完整模式名。有三种打开方式，效果一致：

1. 点击模式徽标；
2. 右键点击鲸鱼尾增强按钮；
3. 按模式快捷键（默认 `Mod+Alt+R`，macOS 为 `Cmd+Option+R`，其他平台为 `Ctrl+Alt+R`）。输入框必须含非空白文本，空输入时快捷键不会打开菜单。

菜单打开后可用 `↑` / `↓` 移动高亮、`Home` / `End` 跳到首尾、`Enter` 或空格应用、`Esc` 关闭并回到徽标；也可直接点击模式项。选择新的模式会立即向 `POST /api/mnc-dsh-enhanced-prompt/settings` 写入带前缀的 `mncDshEnhancedPromptRuleSet`，保存成功后显示「已切换到 …」并更新按钮提示，失败则保留原模式并显示原因。正在增强或输入框处于发送/提交阶段时，徽标与模式菜单不会打开。

设置页的「增强模式」下拉也列出同一组四种模式；在设置页保存后，当前输入框按钮会立即使用新选择。模式名称、配置值与菜单项都不复用参考插件的未加前缀 id。

### 图标与触发效果

输入框按钮的视觉与状态反馈参考了 `dsh-prompt-rewriter`：

- **静止态**：灰色鲸鱼尾轮廓，当前模式缩写显示在按钮右上角的白色小徽标里；徽标绝对定位，不占用输入框控件行的宽度。
- **上下文标记**：右下角 4px 蓝色圆点表示下一次增强会参考当前会话上下文，仅在参考上下文开启、存在可用历史且未处于运行/撤销态时出现。
- **增强中**：鲸鱼尾切换为品牌蓝色，并按 36 帧轮廓以 `1000ms` 离散旋转（`steps(1, end)`，不插值）；旁边只显示「点击停止」四个字。`prefers-reduced-motion` 下停止旋转。
- **完成**：图标切换为蓝色回退箭头；顶部状态提示显示所用模式并带参考样式的淡入/淡出动画（约 2.6 秒后自动消失，不会推开控件行）。
- **失败**：图标切换为红色重试图标（环形箭头），旁边显示错误摘要；点击摘要展开详情和「重试」按钮。
- **模式切换**：徽标、菜单选中圆点、键盘高亮与切换后的状态提示都使用参考的交互语言；选择后徽标立即变成新模式的缩写。
- **空输入**：输入框文本为空或纯空白时，上述按钮、徽标、菜单和提示全部隐藏；重新输入非空文本后按当前状态重新显示。

为遵守素材许可并避免误用未授权品牌标识，静止态使用与参考插件忙碌动画相同的 MIT 鲸鱼尾轮廓（许可详情见 [NOTICE.md](NOTICE.md)），没有复制参考的 DeepSeek 品牌「大肥鱼」图标；插件图标也同步换成鲸鱼尾 + MNC 徽标。该组素材的版权与完整 MIT 文本已经写入 NOTICE。

### 快捷键

- **增强快捷键**：默认 `Mod+Shift+E`（macOS 为 `Cmd+Shift+E`，Windows/Linux 为 `Ctrl+Shift+E`），输入或聚焦当前输入框时按一次增强，运行中再按一次取消。
- **模式菜单快捷键**：默认 `Mod+Alt+R`（macOS 为 `Cmd+Option+R`，其他平台为 `Ctrl+Alt+R`），在输入框有非空白文本时打开模式菜单。
- **总开关与独立开关**：`mncDshEnhancedPromptShortcutEnabled` 是总开关，关闭后两个快捷键都不生效；`mncDshEnhancedPromptRuleShortcutEnabled` 只控制模式菜单快捷键。两个组合可分别清空以停用。
- 快捷键作用于当前挂载的输入框；编辑器不处于可写阶段或没有挂载输入框时不会触发。焦点在设置对话框或输入/选择控件内时也不会触发，避免误改后台草稿。
- 两个快捷键都用本插件自己的 `window.keydown` 监听，不注册到 DSH 的快捷键服务，也不出现在宿主的快捷键中心或自动检测与其他插件/浏览器的冲突。默认值避开了参考插件的 `Ctrl+J`，如仍有冲突请在设置页改组合或关闭开关。

### 斜杠命令

在桌面/Web 的输入框中输入：

```text
/mnc-enhance 把登录模块的测试补齐，保持现有测试框架不变
```

命令会把斜杠后的全文作为草稿，按当前配置调用模型，然后把改写结果作为命令结果返回，不发送给 Agent、不修改输入框。空输入会返回用法提示。若 `/mnc-enhance` 已被其他命令注册，会回退到 `/mnc-dsh-enhanced-prompt`。命令不读取附件（`input.attachments: false`），一次性超时为 55 秒（同时仍受配置的 `mncDshEnhancedPromptTimeoutMs` 约束，取较小值）。

斜杠命令始终使用当前已选模式，**不接收额外的模式参数**；要换模式，请先用输入框模式菜单或设置页切换（这与参考插件的 `/rewrite` 使用当前规则的方式一致）。命令的响应也算一次正常增强调用，因此当前 `ruleSet` 会写入返回结果。

## HTTP 接口

所有路由继承 DSH `ctx.connection.fetch` 的鉴权、来源校验和请求中间件，路径统一带 `/api/mnc-dsh-enhanced-prompt` 前缀。

| 方法 | 路径 | 作用 |
|---|---|---|
| `POST` | `/api/mnc-dsh-enhanced-prompt` | 改写草稿（必需的 JSON 请求） |
| `GET` | `/api/mnc-dsh-enhanced-prompt/settings` | 读取当前生效的前缀配置值、限额和规则 id |
| `POST` | `/api/mnc-dsh-enhanced-prompt/settings` | 写入 9 个 volatile 偏好项；请求体是这些前缀键的子集 |
| `GET` | `/api/mnc-dsh-enhanced-prompt/context-status?sessionId=...` | 只读判断当前会话是否已有用户消息（不调用模型） |

### POST 增强接口

请求头必须为 `Content-Type: application/json`，请求体为 JSON 对象：

```json
{
  "draft": "把登录模块的测试补齐，保持现有测试框架不变",
  "sessionId": "可选的当前会话 id"
}
```

`sessionId` 可选，用于解析当前会话模型和（当 `mncDshEnhancedPromptReferenceContext` 为真时）参考历史。请求体中的 `images`、`files`、`commandAttachments` 都会被忽略，不会读取任何附件内容。

成功响应示例：

```json
{
  "ok": true,
  "kind": "enhanced",
  "text": "为登录模块补齐自动化测试……",
  "ruleSet": "balanced",
  "model": "provider / model-id",
  "mode": "plain",
  "historyTurns": 0,
  "historyTokens": 0,
  "historyTruncated": false
}
```

成功响应中的 `ruleSet` 是实际使用的规范模式 id（`balanced`、`minimal`、`technical` 或 `mnc-dsh-enhanced-prompt:intent-first`）。增强请求不接受独立的模式覆盖参数；调用方要换模式，先写设置接口，或使用输入框模式菜单（与参考插件的当前规则切换方式一致）。

当模型判断无需改动、结果与原文相同或模型只给出反问时，返回 `"kind": "unchanged"`，`"text"` 始终是**调用方传入的原始草稿**；可选 `"guard"` 为 `question-dropped`、`same-text`，或 `retry-minimal` / `retry-balanced`（表示反问后重试了哪种规则）。

失败响应延续参考插件的信封约定：已处理的领域失败仍是 HTTP 200，响应体为 `{ "ok": false, "code": "...", "message": "...", "limit"?: number }`；调用方应首先判断 `ok`，不要把 HTTP 200 当作成功。非 200 状态码或无法解析响应体表示接口本身不可达，例如插件未启用、鉴权失败或网络中断。

| 情况 | `code` | 行为 |
|---|---|---|
| 空字符串 / 纯空白 | `DRAFT_EMPTY` | 不调用模型，草稿不变 |
| `draft` 缺失或不是字符串（数字、数组、对象、`null`、布尔） | `DRAFT_INVALID` | 不调用模型 |
| 草稿超过 `MaxDraftChars` | `DRAFT_TOO_LONG` | 不调用模型；响应附 `limit` |
| 非 JSON Content-Type、非法 JSON、请求体不是对象 | `BAD_REQUEST` | 不调用模型 |
| 请求体过大 | `REQUEST_TOO_LARGE` | 不调用模型 |
| 没有可选模型 | `NO_MODEL` | 不调用模型 |
| 模型服务不可用或缺少 `llm` | `UNAVAILABLE` | 不修改草稿 |
| 模型请求超时 / 被取消 | `TIMEOUT` / `ABORTED` | 不修改草稿 |
| 凭据缺失、限流、上下文窗口超限、模型不可用、额度不足、网络中断 | `AUTH` / `RATE_LIMIT` / `CONTEXT_WINDOW_EXCEEDED` / `NO_ADAPTER` / `MODEL_NOT_FOUND` / `QUOTA` / `NETWORK` 等 | 返回可操作的中文原因；不改草稿 |
| 模型返回空内容、只消耗了推理预算、预算耗尽 | `EMPTY` / `EMPTY_REASONING` / `OUTPUT_TRUNCATED` | 不修改草稿；部分情况会自动扩容重试 |
| 模型返回超过 `MaxOutputChars` | `OUTPUT_TOO_LONG` | **拒绝**写入，不截断；响应附 `limit` |

输出预算会自动增长：初始 `MaxOutputTokens + 1500`（不超过模型声明上限与 16000 硬上限），遇到 `max-tokens`、仅推理无文本或可重试的输出上限错误时最多尝试 3 次、预算按翻倍增长。输出被明确判为截断时，不会把半截文本写回输入框。

### 设置接口

`GET /api/mnc-dsh-enhanced-prompt/settings` 返回：

```json
{
  "ok": true,
  "values": {
    "mncDshEnhancedPromptUseCustomModel": false,
    "mncDshEnhancedPromptProvider": "",
    "mncDshEnhancedPromptModel": "",
    "mncDshEnhancedPromptRuleSet": "balanced",
    "mncDshEnhancedPromptReferenceContext": true,
    "mncDshEnhancedPromptShortcutEnabled": true,
    "mncDshEnhancedPromptShortcut": "Mod+Shift+E",
    "mncDshEnhancedPromptRuleShortcutEnabled": true,
    "mncDshEnhancedPromptRuleShortcut": "Mod+Alt+R"
  },
  "limits": { "maxDraftChars": 8000, "maxOutputChars": 12000 },
  "ruleSets": [
    "balanced",
    "minimal",
    "technical",
    "mnc-dsh-enhanced-prompt:intent-first"
  ]
}
```

`POST /api/mnc-dsh-enhanced-prompt/settings` 接收同一组前缀键的任意非空子集，例如：

```json
{
  "mncDshEnhancedPromptRuleSet": "mnc-dsh-enhanced-prompt:intent-first",
  "mncDshEnhancedPromptReferenceContext": false,
  "mncDshEnhancedPromptShortcut": "Ctrl+Alt+E",
  "mncDshEnhancedPromptRuleShortcut": "Ctrl+Alt+R"
}
```

Host 会校验类型、规则 id 与快捷键格式，只把合法字段交给 `settings.update('mnc-dsh-enhanced-prompt', patch)`；未知键被忽略。`ruleSet` 的迁移别名（包括未加前缀的 `intent-first`）会被规范化为本插件的带命名空间 id 后再保存；`workbuddy` 已不再接受，写入会返回 `BAD_REQUEST`。若设置服务缺失、无法定位插件行或写入失败，返回 `SETTINGS_UNAVAILABLE` / `SETTINGS_WRITE_FAILED`，不会假装保存成功。

### 在页面中调用（与插件使用同一鉴权）

```js
const response = await fetch('/api/mnc-dsh-enhanced-prompt', {
  method: 'POST',
  credentials: 'same-origin',
  headers: { 'content-type': 'application/json' },
  body: JSON.stringify({ draft: '帮我写个脚本整理下载目录' }),
});
const result = await response.json();
if (!result.ok) throw new Error(`${result.code}: ${result.message}`);
console.log(result.text);
```

用普通 `curl` 访问还需要 DSH 自己的认证头/Cookie；本项目不新增独立的认证方式，也不建议绕过 DSH 直接暴露该路由。

### 斜杠命令 / 客户端调用

```js
// 在 DSH 输入框中
/mnc-enhance 把 README 的安装步骤改清楚，不改变原有命令
```

Client 半调用的 fetch 形状与 dsh-prompt-rewriter 相同（见「迁移」）；只是 route 前缀不同。

## 从 dsh-prompt-rewriter 迁移

| 项目 | dsh-prompt-rewriter | mnc-dsh-enhanced-prompt |
|---|---|---|
| 包名 / Loader 行 / Client 模块 id | `dsh-prompt-rewriter` | `mnc-dsh-enhanced-prompt` |
| 增强路由 | `POST /api/prompt-enhance` | `POST /api/mnc-dsh-enhanced-prompt` |
| 设置路由 | `/api/prompt-enhance/settings` | `/api/mnc-dsh-enhanced-prompt/settings` |
| 上下文状态路由 | `/api/prompt-enhance/context-status` | `/api/mnc-dsh-enhanced-prompt/context-status` |
| 斜杠命令 | `/rewrite`、`/prompt-rewrite` | `/mnc-enhance`、`/mnc-dsh-enhanced-prompt` |
| Client slot id | `prompt-enhance` 等 | `mnc-dsh-enhanced-prompt:enhance`、`mnc-dsh-enhanced-prompt:settings` |
| Locale 命名空间 | `prompt-enhance` | `mnc-dsh-enhanced-prompt` |

请求/响应的核心形状保持不变（`draft` 入参；`ok / kind / text / ruleSet / model / mode / historyTurns / historyTokens / historyTruncated` 出参）。把调用方代码里的路由前缀替换即可；新接口返回的 `text` 在 `unchanged` 时保证等于入参草稿，超长不再截断而是返回 `OUTPUT_TOO_LONG`。

配置键对应关系：

| 旧键 | 新键 |
|---|---|
| `useCustomModel` | `mncDshEnhancedPromptUseCustomModel` |
| `enhanceProvider` | `mncDshEnhancedPromptProvider` |
| `enhanceModel` | `mncDshEnhancedPromptModel` |
| `ruleSet` | `mncDshEnhancedPromptRuleSet` |
| `referenceContext` | `mncDshEnhancedPromptReferenceContext` |
| `shortcutEnabled` | `mncDshEnhancedPromptShortcutEnabled` |
| `ruleShortcutEnabled` | `mncDshEnhancedPromptRuleShortcutEnabled` |
| `ruleShortcut` | `mncDshEnhancedPromptRuleShortcut` |
| `maxDraftChars` | `mncDshEnhancedPromptMaxDraftChars` |
| `maxOutputChars` | `mncDshEnhancedPromptMaxOutputChars` |
| `maxOutputTokens` | `mncDshEnhancedPromptMaxOutputTokens` |
| `timeoutMs` | `mncDshEnhancedPromptTimeoutMs` |
| `historyTokenBudget` | `mncDshEnhancedPromptHistoryTokenBudget` |
| `historyMaxMessages` | `mncDshEnhancedPromptHistoryMaxMessages` |
| `historyMessageChars` | `mncDshEnhancedPromptHistoryMessageChars` |

模式值映射如下（旧值可以作为输入别名，保存和响应时会规范化成新 id）：

| dsh-prompt-rewriter `ruleSet` | mnc-dsh-enhanced-prompt 规范值 |
|---|---|
| `legacy` | `minimal` |
| `intent-first` | `mnc-dsh-enhanced-prompt:intent-first` |
| （本插件新增）`balanced` | `balanced` |
| （本插件新增）`technical` | `technical` |

`mnc-intent-first` 是 `intent-first` 的额外输入别名；`legacy` 映射到 `minimal`。`balanced` 与 `technical` 是本插件的原有模式。WorkBuddy 模式已在 v1.3.0 移除：`workbuddy`、`mnc-workbuddy`、`mnc-dsh-enhanced-prompt:workbuddy` 不再被接受为别名或规范值；已有配置残留这些值时 Host 会回退到默认 `balanced`，通过设置接口再次写入会返回 `BAD_REQUEST`。v1.0.0 曾把 `intent-first` 暂映射到 `balanced`；v1.1.0–v1.2.x 使用带命名空间的意图优先 id。如果仍想沿用 v1.0.0 的 `intent-first` 行为，请把配置显式设为 `balanced`。

旧插件独有的 `customRules`、`predict*`、`referenceImages`、`referenceFiles` 没有迁移到本版本；`ruleShortcut` 与 `ruleShortcutEnabled` 已按上表迁移为带前缀的对应键。新插件只负责核心的重写/增强，不实现提示词预测、图片/附件读取或自定义规则。安装新插件后，从旧配置中删除不支持的键，并按上表改写其余键，然后停用旧插件。

### 与参考实现的差异

以下差异是为了满足本插件现有命名、既有约定或范围约束而保留的：

1. **规则正文：逐字保留 + 追加守卫**。`mnc-dsh-enhanced-prompt:intent-first` 使用 `dsh-prompt-rewriter` v1.14.0 的 `INTENT_FIRST_RULES` 原文（测试中校验规则正文的 SHA-256），并沿用参考的 `INTENT_FIRST_OUTPUT_PROTOCOL` 和上下文模式说明。规则正文之后额外追加本插件的 MNC 保真守卫（保留显式事实、硬约束、不反问等）；原因是需求要求新插件继续遵守既有的保真约定。参考实现不追加这段守卫。
2. **规范 id 带命名空间**。本插件使用 `mnc-dsh-enhanced-prompt:intent-first` 作为规范值、菜单项值和设置页选项值；参考插件的 `intent-first` 只作为迁移输入别名，不会成为本插件的保存值或页面标签。WorkBuddy 模式及其 id 已在 v1.3.0 移除。
3. **默认模式与顺序**。保留 `balanced` 为默认模式，原有三种模式排在前面，新增的意图优先追加在后（见配置项清单）。参考插件的默认是 `legacy`；本插件不复制该默认值，以免升级时改变现有行为。
4. **模式菜单的范围和快捷键**。本插件复现参考的「输入框当前模式徽标 + 点击/右键打开菜单 + 设置页选择」流程，可读取规则菜单快捷键并用方向键/Enter/Esc 操作；但菜单只列本插件的四种内置模式，不包含参考的自定义规则。默认模式快捷键选为 `Mod+Alt+R`，而不是参考的 `Ctrl+J`，以降低与参考插件、浏览器快捷键并发冲突的风险；可在设置页用本插件前缀的 `mncDshEnhancedPromptRuleShortcut` 改回或停用。参考的快捷键校验/冲突中心更完整，本插件仍是自有的 `window.keydown` 监听。
5. **反问回退**。参考实现在模型返回反问时使用 `legacy` 规则重试；本插件重试使用 `minimal`（或当当前模式就是 `minimal` 时使用 `balanced`），之后仍仅得到反问则返回 `unchanged` 和原始草稿。原因是没有把 `legacy` 作为本插件的规范模式。
6. **`UNCHANGED` 的文本**。参考协议的 `UNCHANGED` 可带「最小修正后的提示词」；本插件延续此前既有约定，`kind: "unchanged"` 时响应 `text` 始终是入参原草稿，不把模型的最小修正落回输入框。原因见「迁移」中的安全约定。
7. **斜杠命令与接口**。`/mnc-enhance` 和 POST 增强接口沿用「使用当前模式、不额外传模式参数」的方式（与参考的 `/rewrite` 一致）；切换模式通过输入框菜单或设置接口完成。其余输入、响应信封、错误码和草稿替换行为沿用本插件现有实现。
8. **图标素材与状态动画**。按钮尺寸、右上角模式徽标、蓝色上下文圆点、忙碌鲸鱼尾旋转、回退/重试图标和顶部状态淡出效果按参考实现对齐；但静止态使用 MIT 许可的鲸鱼尾轮廓，而不是参考插件中没有可查许可的 DeepSeek 品牌「大肥鱼」图标。因此两个插件的静止图标不完全相同，这是有意的许可取舍。

## 开发与测试

```sh
cd mnc-dsh-enhanced-prompt
npm install --ignore-scripts
npm run check          # index.js / rules.mjs / client.js / 意图优先规则模块的语法
npm test               # Host 契约、规则、边界情况、Client 模块与包元数据
npm pack --dry-run     # 检查实际打包文件
```

测试覆盖：配置前缀与默认值、规则别名与新增模式的规范 id、意图优先参考规则正文的逐字节哈希、模式提示词组合与保真守卫、设置切换模式后下一次调用实际使用新提示词、已移除 WorkBuddy 值被拒绝和配置回退、斜杠命令继承当前模式、反问回退、空/非文本/超长草稿、非法 JSON 与错误 Content-Type、`UNCHANGED`、输出超长拒写、模型错误/超时、输出预算翻倍、历史裁剪、固定模型路由、会话上下文、设置读写及错误、模式快捷键校验、Client 模块 id/槽位注册与本地化元数据。

## 已知限制

- **模型质量决定效果**：规则要求保留原意与约束，但不会对改写结果做逐字事实校验；模型仍可能遗漏、改写过度或加入不属于原需求的细节，提交前请复核。
- **不处理图片、附件与链接内容**：`images` / `files` 字段不参与请求；输入框中的附件/引用芯片只以短标记（如 `[附件1: 文件名]`）出现在给模型的草稿文字里，模型看不到文件内容。插件也不读取历史图片或历史附件。
- **带引用芯片或斜杠命令的草稿**：改写和撤销都会保留芯片/命令节点本身（附件不会被删除，命令仍然是命令），但为了不篡改节点，文字会被移到节点之后；撤销可以恢复原文字和节点，但无法把引用芯片放回原句中间的位置。纯文字草稿可完整原地回退。
- **不包含预测、自定义规则、DSH Go 面板**：没有“预测下一条提示词”、自定义规则集、DSH Go 原生胶囊/设置面板或内嵌更新日志。`/mnc-enhance` 只接受纯文本。
- **上下文来源有限**：只从 `sessions.get(sessionId).deriveMessages()` 读取当前 Host 已加载会话的纯文本块；不读取工具结果、推理块、图片/附件块，也不做重启后的磁盘日志回退。冷会话在尚未加载时可能没有上下文。历史会被字符、条数和 token 预算裁剪。
- **规则仅在提示词层面保证保真**：例如模型可能把“不要使用某库”改写成较弱的措辞；插件没有独立的硬约束检查器。
- **参考模式仍是提示词级约束**：意图优先规则提到的扩写倍数是给模型的指令，不是硬性截断；最终写入仍只受本插件 `mncDshEnhancedPromptMaxOutputChars` 拒绝阈值约束。若要严格限制长度，请调低该上限。
- **模式菜单不包含自定义规则**：菜单只提供四种内置模式；与参考实现不同，本插件没有 `customRules` 编辑器，也不能保存用户自定义规则。`/mnc-enhance` 同样不能临时指定模式，只能继承当前设置。
- **错误响应 HTTP 200**：领域失败遵循参考插件的信封约定（见 HTTP 接口一节）；外部调用方如果只看 HTTP 状态会误判，请检查 `ok`。Host 的模型/内部错误文本为中文。
- **快捷键不经过 DSH 快捷键中心**：无法自动检测冲突，也不出现在宿主快捷键列表；需要用户自行改组合或关闭。默认组合可能与浏览器或其它扩展冲突。
- **设置页是极简表单**：没有模型搜索、更新日志或自定义规则编辑器；模型目录来自当前宿主 `remote.models.catalog()`（旧宿主回退 `remote.session.modelCatalog()`），读取失败时仍可保存其它设置。
- **只在 Web/Desktop 验证**：`dsh.client.platform` 为 `web`；未适配 DSH Go 或终端界面。
- **超长不回退截断**：输入或输出超过限制时选择明确失败，避免丢失原始约束；需要用户精简草稿或调高运营上限。
- **没有独立的外部 HTTP 认证**：路由复用 DSH 连接通道的鉴权与来源校验；不要把它当作公网 API 暴露。
- **并发**：同一个会话同一时刻只保留一个增强任务；重复点击进行中的按钮是取消而不是并发启动。不同会话的任务互不影响。非流式替换，长草稿耗时取决于模型。
- **模型 pin 的容量**：`MaxOutputTokens` 只是初始预算，不保证模型会遵守；模型返回更长文本时由 `MaxOutputChars` 拒写。

## 许可与来源

代码采用 MIT，见 [LICENSE](LICENSE)。实现结构和交互流程参考了 `dsh-prompt-rewriter` v1.14.0（MIT）；输入框芯片/命令的替换、撤销适配逻辑、新增的意图优先规则正文，以及经其转引的 MIT 鲸鱼尾轮廓取自上游并保留版权与许可声明；其余规则文本、设置界面、渐变底图及 MNC 徽标为本项目独立编写。未使用许可不明的 DeepSeek 品牌「大肥鱼」图标。详见 [NOTICE.md](NOTICE.md)。
