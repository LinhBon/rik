# RIK tools

Three independent projects for working with conversations, browsing in Safari and converting documents. Each directory contains its own setup instructions. You can try the context tool without any account or API key.

| Project | What you can do | What you need |
| --- | --- | --- |
| [Context Handoff Bridge](context-handoff-bridge/) | Estimate a conversation's token use and turn selected messages into a Markdown handoff. | Node.js 20+ and a terminal or MCP client |
| [Block Ads for Safari](block-ads-safari/) | Filter page elements and manage site rules with a Vietnamese interface. | Xcode on a Mac, a signing setup and Safari |
| [PDF to Word Extractor](pdf-to-word-extractor/) | Review a Gemini transcription and export an editable DOCX. | Node.js 22+, npm and your own Gemini API access |

## Try a handoff

Run this from the checkout root with Node.js 22 or later.

```sh
node context-handoff-bridge/bridge.mjs handoff < context-handoff-bridge/example.json
```

The sample uses a fictional photo gallery. You should see the project goal, recent progress and the next step in the terminal. Replace the sample with text you choose to share. Check the output for sensitive details before passing it to anyone else.

## Run the offline checks

These checks use Node.js, Python 3.9+ and synthetic data. They do not require a Gemini key, a paid service or browser permissions.

```sh
node --test context-handoff-bridge/bridge.test.mjs block-ads-safari/smoke.test.mjs pdf-to-word-extractor/test.mjs
python3 block-ads-safari/check.py
```

The Safari check validates project references, scripts and resources. To test the extension on a device, follow the build steps in its README. The PDF tests use a simulated Gemini client. Real conversions share the selected PDF with Google after you confirm and may incur API charges.

## Help improve the tools

Start with [the contribution guide](CONTRIBUTING.md). Reports with a small, reproducible example are especially useful. Please keep customer documents, browsing data, personal conversations and credentials private.

## License

This Source Code Form is subject to the terms of the Mozilla Public License, v. 2.0. If a copy of the MPL was not distributed with this file, You can obtain one at https://mozilla.org/MPL/2.0/.

See [LICENSE](LICENSE) for the full terms. Third-party dependencies retain their own licenses.
