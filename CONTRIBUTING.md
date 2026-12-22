# Language coverage · 三语同步 · 다국어 동시 제공

Every feature and release must ship Simplified Chinese, English and Korean together. Include the three translations, locale-switch tests and documentation in the same change.

所有新功能和版本必须在同一次变更中同步交付简体中文、英文、韩文、切换测试及文档。不得留待后续补译。

모든 기능과 버전은 중국어 간체, 영어, 한국어를 동시에 제공해야 합니다. 번역과 언어 전환 테스트, 문서를 같은 변경에 포함하세요.

1. Use shared/i18n.ts or a typed i18n-*.ts table registered in src/office-localization.test.ts. Cover dialog turns, accessible names, tooltips, commands, empty states and async results.
2. Test zh-CN → en → ko → zh-CN with a draft and an open review. Keep input, identity and consent intact. Never send a live message in a test.
3. For releases, update orca-plugin.json, all three READMEs, CHANGELOG.md, docs/REFERENCE.md, docs/releases and version pins together.
4. Run `orca plugin test .`, `orca plugin validate .`, `orca plugin check .` and `python3 tools/capture-office.py /tmp/bot-world-preview i18n`. Inspect all languages for clipping and stale text. See [the 1.3.1 inventory](docs/i18n-audit-1.3.1.md).
