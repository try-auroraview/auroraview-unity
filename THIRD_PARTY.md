# Third-party notices

`Editor/WebAssets/vendor/` contains unmodified files from the
[Web SDK 0.5.17 release](https://github.com/try-auroraview/auroraview-web-sdk/releases/tag/sdk-v0.5.17)
at `87fb07969cc6d64784999fea14f524af1d58d1ff`. The injection archive provides
`core/event_bridge.js`. The npm package provides `dist/auroraview.js` and its
MIT `LICENSE`. Both pages load the browser client offline. CMake embeds the
injection script in the native DLL. Rebuild the DLL after a bridge update.

| File | SHA-256 |
| --- | --- |
| event_bridge.js | `1e7124f446320535afe87987d05409804b35f0c842844a12a6a24c887c67b722` |
| auroraview.js | `25cd7bbe69f85b7a7a7c24aa7e94af5a063508fbe0f4d56e33677e5166fc7fcd` |
| LICENSE | `471e51d3c7259a8f2d91fd4d5d6c5990d391d0dc848993095fb7095cd3dcab06` |

Microsoft.Web.WebView2 1.0.3537.50 is downloaded from Microsoft's official NuGet
package feed at build time. Its publisher catalog SHA512 is verified before use;
if the official catalog leaf is unavailable, a trusted Microsoft author signature
is required through `dotnet nuget verify --all` instead.
It is licensed under Microsoft's WebView2 SDK terms, contained in the package's
`LICENSE.txt`. The release package includes those terms. Microsoft Edge WebView2
Runtime is installed and updated independently by Microsoft; it is not bundled.

Unity Editor is a separately licensed prerequisite and is not redistributed.
