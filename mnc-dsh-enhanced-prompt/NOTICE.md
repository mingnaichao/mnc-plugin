# Notices

`mnc-dsh-enhanced-prompt` is an implementation built with reference to
`dsh-prompt-rewriter` v1.14.0 (MIT): its Host/Client split, bundle layout,
composer-button interaction, settings-section pattern, and HTTP envelope
conventions informed this package's design. Portions of the client-side composer
draft-replacement logic — reference/command chip handling, task-state and undo
patterns — are adapted from that project. The intent-first rule body
(`mnc-intent-first-rules.mjs`) is copied verbatim from that project, with only
its export identifier namespaced. A WorkBuddy rule body was shipped in
v1.1.0–v1.2.1 and has been removed in v1.3.0.
The route names, config keys, slot ids, locale namespace, slash command, the
remaining rule prompts, settings UI, and the MNC badge artwork are original to
this plugin and namespaced under `mnc-dsh-enhanced-prompt` or its prefixes.

The adapted project is:

- `dsh-prompt-rewriter` v1.14.0
- Copyright (c) 2026 dsh-prompt-rewriter contributors
- Repository: https://github.com/huaguoxingkong/dsh-prompt-rewriter
- Licensed under the MIT License:

```text
MIT License

Copyright (c) 2026 dsh-prompt-rewriter contributors

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Whale-tail contours — MIT

The 36 whale-tail contours used for the composer button's idle/busy states and
the first contour in `icon.svg` are copied unchanged from the corresponding
constants in `dsh-prompt-rewriter` v1.14.0. That project's NOTICE attributes
them to:

- **`dsh-status-rotator` v0.38.0**, `TAIL_TWIST_POSES`
- Author: **01Virex** — https://github.com/01Virex/dsh-status-rotator
- License: **MIT** (Copyright (c) 2026 01Virex)

The upstream MIT notice is retained here:

```text
MIT License

Copyright (c) 2026 01Virex

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## Brand artwork

The DeepSeek “big fish” brand mark that `dsh-prompt-rewriter` uses as its
resting composer icon is **not** copied here (that project could not locate a
license for it). The resting and busy states in this package use the
MIT-licensed whale-tail contour above instead. The surrounding gradient icon
background and MNC badge are original to this plugin.
