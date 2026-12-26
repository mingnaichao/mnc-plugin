# mnc-claude-enhanced-prompt

`mnc-dsh-enhanced-prompt`（DeepSeek Harness 插件）的 Claude Code 纯提示词移植版：提供一个 `/mnc-enhance` 斜杠命令，把输入框里的草稿改写成更清晰、更完整、可直接执行的提示词。

- 只改写，不回答也不执行草稿，不调用任何工具。
- 没有运行时脚本与依赖：命令文件 `commands/mnc-enhance.md` 是纯提示词，由 `scripts/build-command.mjs` 从 `../mnc-dsh-enhanced-prompt/rules.mjs` 生成，规则与 DSH 插件保持同一份源。
- 适用于 Claude Code CLI 与 VS Code 的 Claude Code 扩展（共用 `~/.claude` 配置）。

## 用法

在 Claude Code 输入框（VS Code 的 Claude 面板）中输入：

```text
/mnc-enhance 把登录模块的测试补齐
/mnc-enhance 技术 给订单接口加幂等
/mnc-enhance minimal 这段需求帮我润色一下
/mnc-enhance 意图 帮我处理一下这个文件
```

第一个词是可选模式关键字（不区分大小写），其余部分全部作为草稿；不写模式时默认 `balanced`。

| 模式关键字 | 规则集 | 徽标 | 说明 |
|---|---|---|---|
| `balanced` / `均衡` / `均` | balanced（默认） | 均 | 补齐目标 / 输入 / 范围 / 方法 / 输出 / 质量标准，通常约原文 1.2–3 倍 |
| `minimal` / `简洁` / `简` | minimal | 简 | 最小改动，只修歧义与表达，不扩写，通常不超过原文约 1.8 倍 |
| `technical` / `技术` / `技` | technical | 技 | 面向工程与代码任务，补全输入、环境、约束、交付物与验收标准 |
| `intent-first` / `intent` / `意图` / `意图优先` | intent-first | MNC | 意图优先，主动补全六个维度，通常约原文 2–5 倍 |

> 规则集 `intent-first` 的规则正文逐字取自参考插件 `dsh-prompt-rewriter` v1.14.0（MIT），并附带 MNC 保真守卫，详见 `../mnc-dsh-enhanced-prompt/NOTICE.md`。

执行后模型会按规则中的输出契约回复：

```text
ENHANCED
<改写后的完整提示词>
```

复制标签下面的正文粘贴回输入框即可（或 `UNCHANGED` 表示草稿已足够清晰、保持原样）。与 DSH 插件的区别：

- 没有输入框旁的鲸鱼尾按钮、模式徽标、原地回填和撤销；命令调用本身就是一次对话消息，结果出现在 Claude 的回复里。
- 使用的模型是当前会话模型（等价于 DSH 插件 `mncDshEnhancedPromptUseCustomModel: false` 的跟随模式）。
- 会话历史就是当前对话（等价于 DSH 插件 `mncDshEnhancedPromptReferenceContext: true`）。

## 典型使用场景：任务进行中途，增强下一条指令

这个命令的定位是「**发送前先改写**」：在正在进行的会话里先用斜杠命令把草稿改写好，从回复里复制结果，再作为下一条正式指令发出去。命令本身不会执行你的任务。

假设你和 Claude 已经就某个接口聊了几轮，现在想提下一个需求，但只想到一句很糙的话：「改一下刚才那个接口，加上重试，顺便把测试也补上」。

1. 在**同一个会话**的输入框里输入（不要把草稿单独发出去）：

   ```text
   /mnc-enhance 技术 改一下刚才那个接口，加上重试，顺便把测试也补上
   ```

   - `技术` 是模式关键字（可省略，默认 `balanced`）。写代码时用 `技术` 最合适；只是想把句子润色通顺用 `简洁`；草稿非常短、想让它扩成一份完整任务说明用 `意图`。
   - 写成 `/mnc-prompt-enhance:mnc-enhance 技术 ...` 效果一样（插件命名空间下的完整命令名）。

2. 发送后，Claude 不会去改代码，只会按规则回复改写结果，例如：

   ```text
   ENHANCED
   为刚才讨论的接口增加重试机制：在现有实现基础上补充失败重试逻辑，重试次数、退避策略与可重试的错误类型按项目现有约定选择，并在说明中写明假设；同时为新增的重试路径补充单元测试，覆盖重试成功、重试耗尽与不可重试错误三种情况。修改后运行相关测试确认全部通过，并简要说明改动内容与测试结果。
   ```

   - 回复第一行 `ENHANCED` 是标签，复制时**不要带上标签行**，只复制正文（在 VS Code 的 Claude 面板里用消息上的复制按钮即可）。
   - 如果它认为草稿已经够清楚，会回 `UNCHANGED` 加原稿，那就直接用原稿发送。

3. 把正文粘贴回输入框，**作为下一条普通消息发送**，之后就是正常的执行回合。

为什么适合中途使用：

- 命令在**当前会话**里执行，改写时能看到前面几轮的对话：「刚才那个接口」「上面的测试」这类指代会被结合上下文展开，已经确认过的约束也会保留。
- 只把对话历史当参考数据，当前草稿优先；**不回答、不执行草稿、不自动发送，也不调用工具**。
- 改写消耗的是当前会话模型，和普通消息一样计一次对话。

注意点：

- 草稿直接跟在命令后面，一整行写即可；可选模式关键字放在命令名和草稿之间（`/mnc-enhance 技术 <草稿>`）。
- 命令调用和改写结果会留在对话历史里，属于正常的上下文开销。若不想混进上下文，可以在新会话里单独增强后再粘贴回来，但那样就看不到当前任务的上下文，中途使用不建议。
- 增强结果不满意时，直接在它基础上改几个字再发，或换个模式重跑（例如短草稿改用 `/mnc-enhance 意图 ...`）。
- 输入 `/mnc-enhance` 提示命令不可用时，改用 `/mnc-prompt-enhance:mnc-enhance`，或新开一个 Claude 会话让命令表刷新。

## 安装

在 Claude Code 会话里一条命令安装（需先推送本仓库到 GitHub）：

```text
/plugin install mnc-prompt-enhance@mnc-plugin
```

或从终端：

```sh
claude plugin install mnc-prompt-enhance --marketplace mingnaichao/mnc-plugin
```

从本地目录安装（不经过 GitHub）：

```text
/plugin marketplace add <本仓库路径>
/plugin install mnc-prompt-enhance@mnc-plugin
```

在 VS Code 里，也可以用内置的 Claude Code 二进制（在仓库根目录执行时 `<本仓库路径>` 就是 `$PWD`）：

```sh
~/.vscode/extensions/anthropic.claude-code-*/resources/native-binary/claude \
  plugin marketplace add <本仓库路径>
~/.vscode/extensions/anthropic.claude-code-*/resources/native-binary/claude \
  plugin install mnc-prompt-enhance@mnc-plugin
```

安装或更新后，新开一个 Claude Code 会话（VS Code 中重开 Claude 面板/新对话）即可使用 `/mnc-enhance`；会话内输入 `/` 可看到命令列表。

> 通过插件安装时，命令在会话里的完整名字是带插件命名空间的 `/mnc-prompt-enhance:mnc-enhance`。如果想让短名 `/mnc-enhance` 直接可用，再建一个个人命令链接即可：
>
> ```sh
> mkdir -p ~/.claude/commands
> ln -sfn "$PWD/mnc-claude-enhanced-prompt/commands/mnc-enhance.md" ~/.claude/commands/mnc-enhance.md
> ```

> 插件名是 `mnc-prompt-enhance`（避免使用以 `claude` 开头的名字，否则 Claude Code 校验器会提示名字像 Anthropic 官方插件），`commands/mnc-enhance.md` 提供的斜杠命令名仍是 `/mnc-enhance`。

## 修改规则后重新生成命令

规则源是 `../mnc-dsh-enhanced-prompt/rules.mjs` 与 `mnc-intent-first-rules.mjs`。改完后重新生成（Node >= 22）：

```sh
cd mnc-claude-enhanced-prompt
node scripts/build-command.mjs          # 重新生成 commands/mnc-enhance.md
node scripts/build-command.mjs --check  # 只校验是否与规则源同步（CI 可用）
```

Claude Code 安装时会把插件复制一份到 `~/.claude/plugins/cache/mnc-plugin/mnc-prompt-enhance/<version>/`，所以改完规则重新生成后，还要把 `plugin.json`（和根目录 `marketplace.json`）里的 `version` 号加一，再重新执行一次安装命令，新的命令内容才会生效；之后新开一个会话即可。

## 目录结构

```text
mnc-claude-enhanced-prompt/
├── .claude-plugin/plugin.json   # Claude Code 插件清单
├── commands/mnc-enhance.md      # 生成的纯提示词斜杠命令（勿手改）
├── scripts/build-command.mjs    # 从 DSH 规则模块生成命令文件
└── README.md
```

仓库根目录的 `.claude-plugin/marketplace.json` 把本插件登记为 marketplace `mnc-plugin`。
