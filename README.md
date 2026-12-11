# 企业微信可信域名验证服务 - Cloudflare Workers 版

> 基于 Cloudflare Workers 的企业微信可信域名验证服务，免费、快速、全球加速。

## 🌟 特性

- ✅ **完全免费**：Cloudflare Workers 免费额度 10万次/天
- ✅ **全球加速**：Cloudflare 全球边缘网络
- ✅ **自动 HTTPS**：无需配置 SSL 证书
- ✅ **零维护**：无需管理服务器
- ✅ **快速部署**：一键部署到 Cloudflare
- ✅ **Web 管理界面**：友好的域名管理界面
- ✅ **RESTful API**：完整的 API 接口

## 📋 快速开始

### 前置要求

- Cloudflare 账号（已托管 kyeo.top 域名）
- Node.js 16+ 和 npm
- Wrangler CLI（Cloudflare 官方 CLI）

### 一键部署

```bash
# 克隆项目
git clone https://github.com/your-org/cloudflare-wechat-verify.git
cd cloudflare-wechat-verify

# 安装依赖
npm install

# 一键部署
./scripts/deploy.sh
```

### 手动部署

```bash
# 1. 安装 wrangler
npm install -g wrangler

# 2. 登录 Cloudflare
wrangler login

# 3. 创建 KV 命名空间
wrangler kv:namespace create DOMAINS

# 4. 更新 wrangler.toml 中的 KV_ID
# 将 YOUR_KV_NAMESPACE_ID 替换为实际的 KV ID

# 5. 部署
wrangler publish
```

### 本地开发

```bash
# 启动本地开发服务器
wrangler dev

# 访问 http://localhost:8787/admin
```

## 🔧 配置说明

### wrangler.toml

```toml
name = "wechat-work-verify"
main = "src/worker.js"
compatibility_date = "2023-12-01"

# 自定义域名路由
routes = [
  { pattern = "verify.kyeo.top/*", zone_name = "kyeo.top" }
]

# KV 命名空间绑定
kv_namespaces = [
  { binding = "DOMAINS", id = "YOUR_KV_NAMESPACE_ID" }
]

# 环境变量
[vars]
DOMAIN = "verify.kyeo.top"
ENVIRONMENT = "production"
```

### 环境变量

在 Cloudflare Dashboard 或 wrangler.toml 中配置：

- `DOMAIN`: 服务域名（verify.kyeo.top）
- `ENVIRONMENT`: 环境（production/development）

## 📡 API 文档

### 生成验证令牌

```bash
POST /api/generate
Content-Type: application/json

{
  "domain": "app.example.com"
}
```

响应：
```json
{
  "success": true,
  "domain": "app.example.com",
  "token": "1234567890.abcdef1234567890",
  "created": "2024-01-01T00:00:00.000Z",
  "instructions": {
    "step1": "在企业微信管理后台添加可信域名",
    "step2": "下载验证文件并上传到网站根目录",
    "step3": "文件内容应为生成的token",
    "step4": "点击验证按钮完成配置"
  }
}
```

### 验证域名

```bash
GET /api/verify/:domain
```

响应：
```json
{
  "success": true,
  "domain": "app.example.com",
  "token": "1234567890.abcdef1234567890",
  "verified": true,
  "verifiedAt": "2024-01-01T00:00:00.000Z"
}
```

### 列出所有域名

```bash
GET /api/list
```

### 删除域名

```bash
DELETE /api/domain/:domain
```

### 统计信息

```bash
GET /api/stats
```

### 健康检查

```bash
GET /health
```

## 🚀 企业微信集成流程

### 1. 生成验证令牌

访问管理界面: `https://verify.kyeo.top/admin`

1. 输入企业应用域名（如 `app.yourcompany.com`）
2. 点击"生成验证令牌"
3. 复制生成的 Token

### 2. 配置企业微信

1. 登录企业微信管理后台
2. 进入"应用管理" → 选择应用
3. 点击"可信域名" → "配置域名"
4. 下载验证文件（格式：`WW_verify_xxxxx.txt`）

### 3. 上传验证文件

将生成的 Token 内容粘贴到验证文件中：

```bash
# 创建验证文件
echo "你的token内容" > WW_verify_xxxxx.txt

# 上传到服务器（或配置为可访问的 URL）
```

### 4. 验证域名

在管理界面查看域名状态，等待变为"已验证"

## 📊 管理界面

访问 `https://verify.kyeo.top/admin` 功能：

- 📈 统计面板：总域名数、已验证、待验证
- ➕ 添加域名：输入域名，生成验证令牌
- 📋 域名列表：查看所有域名状态
- 🗑️ 删除域名：移除不需要的域名

## 💰 成本分析

### Cloudflare Workers 免费额度

- **请求数**：10万次/天（完全够用）
- **CPU 时间**：10ms/请求
- **KV 存储**：1000次读/天，1000次写/天
- **带宽**：无限

### 你的使用场景

- 企业微信验证频率：低（偶尔使用）
- 预计请求数：<100次/天
- 结论：**完全免费**

### 超出免费额度

- 请求数：$0.50/百万请求
- KV 存储：$0.50/百万读，$1.00/百万写
- 建议：监控使用情况，设置告警

## 🔒 安全特性

- ✅ CORS 配置
- ✅ 输入验证
- ✅ 域名格式检查
- ✅ 错误处理
- ✅ 日志记录
- ✅ 自动 HTTPS
- ✅ DDoS 防护（Cloudflare 提供）

## 📈 性能优势

### Cloudflare Workers 优势

- **全球边缘网络**：200+ 节点
- **冷启动时间**：~5ms
- **响应时间**：全球 <100ms
- **自动扩展**：无需配置

### 对比传统服务器

| 特性 | 传统服务器 | Cloudflare Workers |
|------|------------|-------------------|
| 成本 | 月费 $5-20 | 免费 |
| 维护 | 需要 | 零维护 |
| 扩展 | 手动 | 自动 |
| SSL | 需配置 | 自动 |
| 全球加速 | 需配置 | 内置 |

## 🐛 故障排查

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

# 删除 KV 命名空间
wrangler kv:namespace delete --namespace-id YOUR_KV_ID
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

## 🔄 更新部署

### 手动更新

```bash
# 拉取最新代码
git pull origin main

# 重新部署
wrangler publish

# 查看日志确认
wrangler tail
```

### 自动部署（GitHub Actions）

配置 GitHub Secrets：

- `CLOUDFLARE_API_TOKEN`: Cloudflare API Token
- `CLOUDFLARE_ACCOUNT_ID`: Cloudflare Account ID

推送到 `main` 分支自动触发部署。

## 📝 开发指南

### 本地开发

```bash
# 启动开发服务器
wrangler dev

# 访问 http://localhost:8787
# 修改代码后自动重载
```

### 测试 API

```bash
# 测试健康检查
curl http://localhost:8787/health

# 测试生成令牌
curl -X POST http://localhost:8787/api/generate \
  -H "Content-Type: application/json" \
  -d '{"domain":"test.example.com"}'

# 测试列出域名
curl http://localhost:8787/api/list
```

### 代码结构

```
src/
└── worker.js          # 主 Worker 文件
    ├── fetch()        # 主路由处理
    ├── handleGenerate() # 生成令牌
    ├── handleVerify()   # 验证域名
    ├── handleList()     # 列出域名
    ├── handleDelete()   # 删除域名
    ├── handleStats()    # 统计信息
    └── serveAdminPage() # 管理界面
```

## 🎯 最佳实践

### 1. 监控使用情况

在 Cloudflare Dashboard 设置告警：
- 请求数接近限制时告警
- 错误率过高时告警

### 2. 定期备份

```bash
# 导出 KV 数据
wrangler kv:key list --namespace-id YOUR_KV_ID > backup.json
```

### 3. 版本控制

使用 Git 管理代码，每次部署前提交：
```bash
git add .
git commit -m "feat: 新功能"
git push origin main
```

### 4. 环境隔离

使用不同的 Worker 名称区分环境：
- 生产：`wechat-work-verify`
- 开发：`wechat-work-verify-dev`

## 📚 参考资源

- **Cloudflare Workers 文档**: https://developers.cloudflare.com/workers/
- **Wrangler CLI 文档**: https://developers.cloudflare.com/workers/wrangler/
- **KV 存储文档**: https://developers.cloudflare.com/workers/runtime-apis/kv/
- **企业微信文档**: https://developer.work.weixin.qq.com/

## 🤝 贡献

欢迎提交 Issue 和 Pull Request！

## 📄 许可证

MIT License

## 📮 支持

- **问题反馈**: [GitHub Issues]
- **文档**: [项目 Wiki]
- **邮箱**: support@kyeo.top

---

**域名**: verify.kyeo.top  
**平台**: Cloudflare Workers  
**维护者**: KKY Team  
**最后更新**: 2026-12-11