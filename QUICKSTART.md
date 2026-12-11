# 快速开始指南

## 5 分钟快速部署

### 前置条件

- ✅ Cloudflare 账号（已托管 kyeo.top）
- ✅ Node.js 16+
- ✅ Git

### 一键部署

```bash
# 1. 克隆项目
git clone https://github.com/your-org/cloudflare-wechat-verify.git
cd cloudflare-wechat-verify

# 2. 安装依赖
npm install

# 3. 一键部署
./scripts/deploy.sh
```

### 手动部署（推荐）

```bash
# 1. 安装 wrangler
npm install -g wrangler

# 2. 登录 Cloudflare
wrangler login

# 3. 创建 KV 命名空间
wrangler kv:namespace create DOMAINS
# 复制输出的 ID

# 4. 更新 wrangler.toml
# 将 YOUR_KV_NAMESPACE_ID 替换为实际 ID

# 5. 部署
wrangler publish

# 6. 配置域名
# 在 Cloudflare Dashboard 添加 verify.kyeo.top 路由
```

### 验证部署

```bash
# 测试健康检查
curl https://verify.kyeo.top/health

# 测试 API
curl -X POST https://verify.kyeo.top/api/generate \
  -H "Content-Type: application/json" \
  -d '{"domain":"test.example.com"}'

# 访问管理界面
open https://verify.kyeo.top/admin
```

## 本地开发

```bash
# 启动开发服务器
wrangler dev

# 访问 http://localhost:8787/admin
# 修改代码后自动重载
```

## 常用命令

```bash
# 查看实时日志
wrangler tail

# 查看 KV 数据
wrangler kv:key list --namespace-id YOUR_KV_ID

# 重新部署
wrangler publish

# 查看 Worker 信息
wrangler whoami
```

## 企业微信集成

### 1. 生成验证令牌

访问 https://verify.kyeo.top/admin

1. 输入域名（如 `app.yourcompany.com`）
2. 点击"生成验证令牌"
3. 复制 Token

### 2. 企业微信配置

1. 登录企业微信管理后台
2. 应用管理 → 选择应用
3. 企业微信可信域名 → 配置域名
4. 下载验证文件 `WW_verify_xxxxx.txt`

### 3. 上传验证文件

```bash
# 创建验证文件
echo "你的token" > WW_verify_xxxxx.txt

# 上传到可访问的 URL
```

### 4. 验证域名

在管理界面查看状态，等待变为"已验证"

## 故障排查

### 部署失败

```bash
# 检查 wrangler 版本
wrangler --version

# 重新登录
wrangler login

# 查看详细错误
wrangler publish --log-level debug
```

### KV 存储问题

```bash
# 列出所有 KV 命名空间
wrangler kv:namespace list

# 查看 KV 内容
wrangler kv:key list --namespace-id YOUR_KV_ID
```

### 域名配置问题

1. 检查 Cloudflare Dashboard 中的 DNS 设置
2. 确认 `verify.kyeo.top` 已添加到 Worker 路由
3. 等待 DNS 生效（几分钟到几小时）

### 查看日志

```bash
# 实时日志
wrangler tail

# 查看历史日志
# Cloudflare Dashboard → Workers → wechat-work-verify → Logs
```

## 成本说明

### 免费额度

- **请求数**：10万次/天（完全够用）
- **KV 存储**：1000次读/天，1000次写/天
- **带宽**：无限
- **SSL**：自动免费

### 你的使用场景

- 企业微信验证频率：低（偶尔使用）
- 预计请求数：<100次/天
- 结论：**完全免费**

### 超出免费额度

- 请求数：$0.50/百万请求
- KV 存储：$0.50/百万读，$1.00/百万写

## 下一步

- 阅读完整文档：`README.md`
- 查看详细部署指南：`docs/deployment-guide.md`
- 配置 GitHub Actions 自动部署
- 设置监控和告警

---

**域名**: verify.kyeo.top  
**平台**: Cloudflare Workers  
**版本**: 1.0.0