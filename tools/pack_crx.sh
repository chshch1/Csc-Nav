#!/usr/bin/env bash
# 一键打包：生成 dist/CscNav_v<version>_release.crx 与同名 .zip
#
#   ./tools/pack_crx.sh              # 用仓库根目录的 key.pem 签名
#   CHROME_BIN=/path/to/chrome ./tools/pack_crx.sh
#   KEY=/path/to/other.pem ./tools/pack_crx.sh
#
# 说明：
#   * 同一个 key.pem 签出的扩展 ID 永远不变，升级后能覆盖安装；
#     换 key 就等于变成另一个扩展，旧数据不会跟着走 —— key.pem 必须妥善保存（已在 .gitignore 里）。
#   * key.pem 不存在时会自动生成一份并保留在仓库根目录。
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
KEY="${KEY:-$ROOT/key.pem}"
DIST="$ROOT/dist"

find_chrome() {
    for c in "${CHROME_BIN:-}" google-chrome google-chrome-stable chromium chromium-browser \
             "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"; do
        [ -n "$c" ] && command -v "$c" >/dev/null 2>&1 && { echo "$c"; return 0; }
        [ -x "$c" ] && { echo "$c"; return 0; }
    done
    return 1
}
CHROME="$(find_chrome)" || { echo "✗ 找不到 Chrome / Chromium，请设置 CHROME_BIN" >&2; exit 1; }

VER="$(python3 -c "import json,sys;print(json.load(open('$ROOT/manifest.json'))['version'])")"
NAME="CscNav_v${VER}_release"

WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT
STAGE="$WORK/Csc-Nav"
mkdir -p "$STAGE" "$DIST"

# 只把扩展运行需要的文件拷进打包目录（排除仓库产物与密钥）
command -v rsync >/dev/null 2>&1 \
    && rsync -a --exclude '.git' --exclude 'dist' --exclude '.github' --exclude 'tools' \
             --exclude 'tests' --exclude 'node_modules' \
             --exclude '*.pem' --exclude '*.crx' --exclude '*.zip' --exclude '.DS_Store' \
             --exclude 'README.md' --exclude '.gitignore' --exclude 'package.json' \
             --exclude 'package-lock.json' --exclude 'eslint.config.js' \
             "$ROOT/" "$STAGE/" \
    || { ( cd "$ROOT" && tar -cf - --exclude='./.git' --exclude='./dist' --exclude='./.github' \
             --exclude='./tools' --exclude='./tests' --exclude='./node_modules' \
             --exclude='*.pem' --exclude='*.crx' --exclude='*.zip' \
             --exclude='./README.md' --exclude='./.gitignore' \
             --exclude='./package.json' --exclude='./package-lock.json' \
             --exclude='./eslint.config.js' . ) | ( cd "$STAGE" && tar -xf - ); }

ARGS=(--pack-extension="$STAGE" --no-message-box)
if [ -f "$KEY" ]; then
    ARGS+=(--pack-extension-key="$KEY")
else
    echo "… 未找到 $KEY，将生成新的密钥（请务必保存）"
fi

# 打包不需要界面；容器里要 --no-sandbox，无头不成就借 xvfb，再不行裸跑
pack() {
    rm -f "$WORK/Csc-Nav.crx"
    "$@" >/dev/null 2>&1 || true
    [ -f "$WORK/Csc-Nav.crx" ]
}
pack "$CHROME" "${ARGS[@]}" --no-sandbox --headless=new \
    || { command -v xvfb-run >/dev/null 2>&1 && pack xvfb-run -a "$CHROME" "${ARGS[@]}" --no-sandbox; } \
    || pack "$CHROME" "${ARGS[@]}" --no-sandbox \
    || { echo "✗ 打包失败，Chrome 没有输出 crx" >&2; exit 1; }
if [ ! -f "$KEY" ]; then
    mv "$WORK/Csc-Nav.pem" "$KEY"
    chmod 600 "$KEY"
    echo "✓ 已生成密钥：$KEY（请备份，不要提交到仓库）"
fi

mv -f "$WORK/Csc-Nav.crx" "$DIST/$NAME.crx"
# 先删旧 zip：zip -r 是追加更新，不清空的话重复打包会把历史版本的文件留在包里
rm -f "$DIST/$NAME.zip"
( cd "$STAGE" && zip -qr "$DIST/$NAME.zip" . )

ID="$(python3 - "$KEY" <<'PY'
import base64, hashlib, subprocess, sys
der = subprocess.run(['openssl','rsa','-in',sys.argv[1],'-pubout','-outform','DER'],
                     capture_output=True, check=True).stdout
print(''.join(chr(97 + int(c, 16)) for c in hashlib.sha256(der).hexdigest()[:32]))
PY
)"

# 供 CI / 用户核对签名：扩展 ID 与锁文件一起放
echo "$ID" > "$DIST/extension-id.txt"

echo "✓ dist/$NAME.crx  $(du -h "$DIST/$NAME.crx" | cut -f1)"
echo "✓ dist/$NAME.zip  $(du -h "$DIST/$NAME.zip" | cut -f1)"
echo "  版本：$VER    扩展 ID：$ID"
