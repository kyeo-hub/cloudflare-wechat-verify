#!/bin/bash

# Cloudflare Workers 部署脚本
# 用法: ./scripts/deploy.sh

set -e

echo "🚀 开始部署企业微信可信域名验证服务到 Cloudflare Workers..."

# 检查 wrangler
if ! command -v wrangler &> /dev/null; then
    echo "📦 安装 wrangler CLI..."
    npm install -g wrangler
fi

# 检查登录状态
echo "🔐 检查 Cloudflare 登录状态..."
if ! wrangler whoami &> /dev/null; then
    echo "请先登录 Cloudflare:"
    wrangler login
fi

# 创建 KV 命名空间
echo "🗄️  创建 KV 命名空间..."
KV_ID=$(wrangler kv:namespace create DOMAINS 2>&1 | grep -oP 'id = "\K[^"]+' || echo "")

if [ -z "$KV_ID" ]; then
    echo "⚠️  KV 命名空间可能已存在，尝试获取现有 ID..."
    KV_ID=$(wrangler kv:namespace list | grep -A2 "title = \"DOMAINS\"" | grep -oP 'id = "\K[^"]+' || echo "")
fi

if [ -z "$KV_ID" ]; then
    echo "❌ 无法创建或找到 KV 命名空间"
    echo "请手动在 Cloudflare Dashboard 创建 KV 命名空间 'DOMAINS'"
    exit 1
fi

echo "✅ KV 命名空间 ID: $KV_ID"

# 更新 wrangler.toml
echo "📝 更新 wrangler.toml..."
sed -i.bak "s/YOUR_KV_NAMESPACE_ID/$KV_ID/g" wrangler.toml
rm -f wrangler.toml.bak

# 部署
echo "🚀 部署到 Cloudflare Workers..."
wrangler publish

echo ""
echo "✅ 部署完成！"
echo ""
echo "📝 后续步骤："
echo "1. 在 Cloudflare Dashboard 配置自定义域名"
echo "2. 添加 DNS 记录: verify.kyeo.top -> Worker"
echo "3. 测试访问: https://verify.kyeo.top/admin"
echo ""
echo "🔧 常用命令："
echo "  查看日志: wrangler tail"
echo "  本地开发: wrangler dev"
echo "  重新部署: wrangler publish"
echo "  查看 KV: wrangler kv:namespace list"