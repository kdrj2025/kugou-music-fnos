# Third-party components

- KuGouMusicApi 1.6.2 — MIT, https://github.com/MakcRe/KuGouMusicApi. The upstream MIT license is included under server/vendor/kugou/LICENSE. The application adds a separate UI and service; it is not an official KuGou product.
- @trimjs/web-app 0.4.2 — official fnOS web SDK, https://www.npmjs.com/package/@trimjs/web-app. Bundled in the frontend.
- FFmpeg static Linux x64 and arm64 builds — GPL v3, distributed by ffmpeg-static release b6.1.1. These files are invoked as separate executables. The per-architecture README and full license are included next to this notice. The release tag contains builds with different actual FFmpeg versions; consult each README rather than assuming the tag is a version number.
  - Binary distribution and build scripts: https://github.com/eugeneware/ffmpeg-static/tree/b6.1.1
  - Static build provider and corresponding sources: https://johnvansickle.com/ffmpeg/ and https://johnvansickle.com/ffmpeg/release-source/
  - FFmpeg source: https://ffmpeg.org/download.html
- JavaScript dependencies and pinned versions are recorded in package-lock.json; their package license files are retained in node_modules.
- Maple Mono CN v7.9 — SIL Open Font License 1.1, https://github.com/subframe7536/maple-font. Regular, Medium and SemiBold fonts are bundled locally for lyrics, with unchanged glyphs converted losslessly from TTF to WOFF2. The full license and source/checksum information are included in web/fonts/MapleMono-LICENSE.txt and web/fonts/MapleMono-SOURCE.json.

This local installation package includes no account, credential, downloaded song, or private application state. Keep the full license notices with any redistributed copy. Build scripts are included in the project source.
