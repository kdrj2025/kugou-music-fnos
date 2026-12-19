#!/bin/bash
# 打包 fpk：app.tgz 由工程目录生成；cmd/ config/ 图标 manifest 与 ffmpeg 二进制取自已有 fpk（默认 0.5.11 原包）。
# 用法：scripts/pack-fpk.sh [基础fpk] [输出fpk]
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
PARENT="$(dirname "$ROOT")"
VER="$(node -p "require('$ROOT/package.json').version")"
BASE_FPK="${1:-$PARENT/酷狗概念版-0.5.11.fpk}"
OUT="${2:-$PARENT/酷狗概念版-$VER.fpk}"
WORK="$(mktemp -d /tmp/fpk-build.XXXXXX)"
trap 'rm -rf "$WORK"' EXIT
mkdir -p "$WORK/base" "$WORK/base-app" "$WORK/stage"
tar xzf "$BASE_FPK" -C "$WORK/base"
tar xzf "$WORK/base/app.tgz" -C "$WORK/base-app" server/bin
cp -r "$WORK/base/cmd" "$WORK/base/config" "$WORK/base/ICON.PNG" "$WORK/base/ICON_256.PNG" "$WORK/base/manifest" "$WORK/stage/"
# node_modules 是符号链接，-h 解引用；.git 不进包；ffmpeg 二进制不进源码树，从基础包补回
( cd "$ROOT" && LC_ALL=C tar cf "$WORK/stage/app.tar" -h --exclude=.git config licenses node_modules package-lock.json package.json README.md server ui web web-src 工程说明.md )
( cd "$WORK/base-app" && tar rf "$WORK/stage/app.tar" server/bin )
gzip -9 -n -c "$WORK/stage/app.tar" > "$WORK/stage/app.tgz"
MD5="$(md5sum "$WORK/stage/app.tgz" | cut -d' ' -f1)"
sed -i "s/^version *=.*/version               = $VER/; s/^checksum *=.*/checksum              = $MD5/" "$WORK/stage/manifest"
tar czf "$OUT" -C "$WORK/stage" app.tgz cmd config ICON.PNG ICON_256.PNG manifest
echo "OK $OUT $(du -h "$OUT" | cut -f1) version=$VER checksum=$MD5"
