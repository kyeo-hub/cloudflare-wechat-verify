# Cloudflare Workers 部署指南

## 前置要求

1. **Cloudflare 账号**
   - 已托管 kkye.top 域名
   - 有权限管理 Workers 和 KV

2. **本地环境**
   - Node.js 16+
   - npm 8+
   - Git

## 部署步骤

### 1. 准备项目

```bash
# 克隆项目
git clone https://github.com/your-org/cloudflare-wechat-verify.git
cd cloudflare-wechat-verify

# 安装依赖
npm install
```

### 2. 安装 Wrangler CLI

```bash
# 全局安装
npm install -g wrangler

# 验证安装
wrangler --version
```

### 3. 登录 Cloudflare

```bash
# 登录（会打开浏览器）
wrangler login

# 验证登录状态
wrangler whoami
```

### 4. 创建 KV 命名空间

```bash
# 创建 KV 命名空间
wrangler kv:namespace create DOMAINS

# 输出示例：
# 🌀 Creating namespace with title "DOMAINS"
# ✨ Success!
# Add the following to your configuration file in your workers upload:
# kv_namespaces = [
#   { binding = "DOMAINS", id = "abc123def456..." }
# ]

# 复制输出的 ID，稍后使用
```

### 5. 配置 wrangler.toml

编辑 `wrangler.toml`，替换 KV ID：

```toml
kv_namespaces = [
  { binding = "DOMAINS", id = "abc123def456..." }  # 替换为实际 ID
]
```

### 6. 本地测试（可选）

```bash
# 启动本地开发服务器
wrangler dev

# 访问 http://localhost:8787/admin
# 测试 API 功能
```

### 7. 部署到 Cloudflare

```bash
# 部署
wrangler publish

# 输出示例：
# ⬆️  Publishing wechat-work-verify
# ✨ Deployment complete!
# https://dash.cloudflare.com/workers/routes/...
```

### 8. 配置自定义域名

#### 方法 A：通过 wrangler.toml（推荐）

确保 `wrangler.toml` 中已配置路由：

```toml
routes = [
  { pattern = "verify.kkye.top/*", zone_name = "kyeo.top" }
]
```

重新部署：
```bash
wrangler publish
```

#### 方法 B：通过 Cloudflare Dashboard

1. 登录 https://dash.cloudflare.com
2. 进入 Workers & Pages
3. 找到 `wechat-work-verify`
4. 点击 Settings → Triggers
5. 添加自定义域名：
   - Domain: `verify.kkye.top`
   - Zone: `kyeo.top`

### 9. 验证 DNS 配置

```bash
# 检查 DNS 记录
dig verify.kkye.top

# 或使用在线工具
# https://dnschecker.org
```

预期结果：
- 如果配置正确，会返回 Cloudflare 的 IP
- 如果未生效，等待几分钟到几小时

### 10. 测试部署

```bash
# 测试健康检查
curl https://verify.kkye.top/health

# 测试生成令牌
curl -X POST https://verify.kkye.top/api/generate \
  -H "Content-Type: application/json" \
  -d '{"domain":"test.example.com"}'

# 测试列出域名
curl https://verify.kkye.top/api/list

# 访问管理界面
open https://verify.kkye.top/admin
```

## GitHub Actions 自动部署

### 1. 获取 Cloudflare API Token

1. 登录 https://dash.cloudflare.com
2. 点击头像 → My Profile
3. 选择 API Tokens
4. 点击 Create Token
5. 选择 Custom token
6. 配置权限：
   - Workers Scripts: Edit
   - Workers Routes: Edit
   - Zone Workers: Edit
   - KV Store: Edit
7. 选择账户资源：包含 kkye.top
8. 点击 Continue → Create Token
9. **复制 Token（只显示一次）**

### 2. 获取 Account ID

1. 登录 https://dash.cloudflare.com
2. 选择 kkye.top 域名
3. 右侧栏找到 Account ID
4. 复制 Account ID

### 3. 配置 GitHub Secrets

在 GitHub 仓库页面：

1. Settings → Secrets and variables → Actions
2. 点击 New repository secret
3. 添加以下 secrets：

| Secret 名称 | 值 | 说明 |
|------------|---|------|
| `CLOUDFLARE_API_TOKEN` | 刚才复制的 Token | Cloudflare API Token |
| `CLOUDFLARE_ACCOUNT_ID` | 刚才复制的 Account ID | Cloudflare Account ID |

### 4. 创建部署工作流

创建 `.github/workflows/deploy.yml`：

```yaml
name: Deploy to Cloudflare Workers

on:
  push:
    branches: [ main ]
  workflow_dispatch:

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
    - uses: actions/checkout@v4
    
    - name: Setup Node.js
      uses: actions/setup-node@v4
      with:
        node-version: '18'
        cache: 'npm'
    
    - name: Install dependencies
      run: npm ci
    
    - name: Deploy to Cloudflare Workers
      uses: cloudflare/wrangler-action@v3
      with:
        apiToken: ${{ secrets.CLOUDFLARE_API_TOKEN }}
        accountId: ${{ secrets.CLOUDFLARE_ACCOUNT_ID }}
        command: publish
```

### 5. 测试自动部署

```bash
# 推送代码
git add .
git commit -m "test: 测试自动部署"
git push origin main

# 查看 GitHub Actions 日志
# 仓库页面 → Actions → 查看最新 workflow
```

## 监控和维护

### 查看实时日志

```bash
# 实时查看日志
wrangler tail

# 按域名过滤
wrangler tail --filter="verify.kkye.top"
```

### 查看 KV 数据

```bash
# 列出所有 KV 键
wrangler kv:key list --namespace-id YOUR_KV_ID

# 查看特定键的值
wrangler kv:key get --namespace-id YOUR_KV_ID --key "example.com"

# 删除特定键
wrangler kv:key delete --namespace-id YOUR_KV_ID --key "example.com"
```

### 监控使用情况

1. 登录 https://dash.cloudflare.com
2. 进入 Workers & Pages
3. 选择 `wechat-work-verify`
4. 查看 Metrics 标签页
5. 关注：
   - 请求数
   - 错误率
   - CPU 时间
   - KV 操作数

### 设置告警

1. 登录 https://dash.cloudflare.com
2. 进入 Notifications
3. 点击 Add notification
4. 配置告警规则：
   - Worker: wechat-work-verify
   - 触发条件：请求数 > 80000/天
   - 通知方式：邮件、Webhook

## 故障排查

### 部署失败

```bash
# 检查 wrangler 版本
wrangler --version

# 重新登录
wrangler login

# 查看详细错误
wrangler publish --log-level debug

# 检查配置文件
cat wrangler.toml
```

### KV 存储问题

```bash
# 列出所有 KV 命名空间
wrangler kv:namespace list

# 检查 KV 绑定
grep -A5 "kv_namespaces" wrangler.toml

# 重新创建 KV 命名空间
wrangler kv:namespace delete --namespace-id OLD_ID
wrangler kv:namespace create DOMAINS
```

### 域名配置问题

```bash
# 检查 DNS 记录
dig verify.kkye.top

# 检查 Worker 路由
# Cloudflare Dashboard → Workers → wechat-work-verify → Triggers

# 等待 DNS 生效
# 通常几分钟到几小时
```

### API 错误

```bash
# 测试本地 API
wrangler dev

# 查看本地日志
# 终端会显示详细错误

# 检查代码逻辑
# 查看 src/worker.js
```

## 更新部署

### 手动更新

```bash
# 拉取最新代码
git pull origin main

# 重新部署
wrangler publish

# 查看日志确认
wrangler tail
```

### 回滚

```bash
# 查看历史版本
# Cloudflare Dashboard → Workers → wechat-work-verify → Deployments

# 回滚到指定版本
# 点击要回滚的版本 → Rollback
```

## 性能优化

### 启用缓存

在 `wrangler.toml` 中添加：

```toml
# 静态资源缓存
[build]
command = "npm run build"
```

### 优化 KV 读取

```javascript
// 批量读取
async function handleList(env) {
  const list = await env.DOMAINS.list();
  const domains = [];
  
  // 并行读取
  const promises = Array.from(list.keys).map(key => 
    env.DOMAINS.get(key.name)
  );
  
  const results = await Promise.all(promises);
  // 处理结果...
}
```

### 使用 Cache API

```javascript
// 缓存统计信息
async function handleStats(env, ctx) {
  const cache = caches.default;
  const cacheKey = new Request('https://verify.kkye.top/cache/stats');
  
  let response = await cache.match(cacheKey);
  if (response) return response;
  
  // 计算统计...
  response = jsonResponse(stats);
  
  // 缓存 5 分钟
  ctx.waitUntil(cache.put(cacheKey, response.clone()));
  
  return response;
}
```

## 安全加固

### 1. 添加认证

```javascript
// 在 handleGenerate 中添加
async function handleGenerate(request, env) {
  const auth = request.headers.get('Authorization');
  
  if (!auth || auth !== `Bearer ${env.API_KEY}`) {
    return jsonResponse({ error: 'Unauthorized' }, 401);
  }
  
  // 继续处理...
}
```

### 2. 速率限制

```javascript
// 使用 Cloudflare Rate Limiting
// Dashboard → Security → WAF → Rate limiting rules
```

### 3. 输入验证

```javascript
// 已经在代码中实现
function isValidDomain(domain) {
  const regex = /^[a-zA-Z0-9][a-zA-Z0-9-]{0,61}[a-zA-Z0-9]?\.[a-zA-Z0-9][a-zA-Z0-9-]{0,61}[a-zA-Z0-9]?(?:\.[a-zA-Z0-9][a-zA-Z0-9-]{0,61}[a-zA-Z0-9]?)*$/;
  return regex.test(domain);
}
```

## 备份和恢复

### 备份 KV 数据

```bash
# 导出所有键
wrangler kv:key list --namespace-id YOUR_KV_ID > keys.txt

# 导出每个键的值
while read key; do
  wrangler kv:key get --namespace-id YOUR_KV_ID --key "$key" > "backup/$key.json"
done < keys.txt
```

### 恢复 KV 数据

```bash
# 重新创建 KV 命名空间
wrangler kv:namespace create DOMAINS

# 导入键值
while read file; do
  key=$(basename "$file" .json)
  wrangler kv:key put --namespace-id YOUR_KV_ID --key "$key" --path "$file"
done < backup/*.json
```

## 成本监控

### 查看使用情况

1. 登录 https://dash.cloudflare.com
2. 进入 Workers & Pages
3. 选择 `wechat-work-verify`
4. 查看 Metrics 标签页

### 设置预算告警

1. 登录 https://dash.cloudflare.com
2. 进入 Billing
3. 点击 Budget alerts
4. 设置月度预算告警

### 优化成本

- 使用 KV 缓存减少重复计算
- 优化代码减少 CPU 时间
- 监控使用情况，及时调整

## 最佳实践

1. **定期备份**：每周备份 KV 数据
2. **监控日志**：定期检查错误日志
3. **版本控制**：使用 Git 管理代码
4. **测试先行**：在本地充分测试后再部署
5. **文档更新**：及时更新项目文档

---

**部署完成！** 访问 https://verify.kkye.top/admin 开始使用。