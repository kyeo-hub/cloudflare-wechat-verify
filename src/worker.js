/**
 * 企业微信可信域名验证服务 - Cloudflare Workers
 * 域名: verify.kyeo.top
 * 
 * 支持企业微信官方验证流程：
 * 1. 上传验证文件到 KV
 * 2. 通过 URL 直接访问验证文件
 */

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    const path = url.pathname;
    const method = request.method;

    // CORS 预检
    if (method === 'OPTIONS') {
      return handleCORS();
    }

    // 路由处理
    try {
      // API 路由
      if (path === '/api/generate' && method === 'POST') {
        return await handleGenerate(request, env);
      }
      
      if (path.startsWith('/api/verify/') && method === 'GET') {
        const domain = path.split('/').pop();
        return await handleVerify(domain, env);
      }
      
      if (path === '/api/list' && method === 'GET') {
        return await handleList(env);
      }
      
      if (path.startsWith('/api/domain/') && method === 'DELETE') {
        const domain = path.split('/').pop();
        return await handleDelete(domain, env);
      }
      
      if (path === '/api/stats' && method === 'GET') {
        return await handleStats(env);
      }
      
      // 企业微信验证文件上传
      if (path === '/api/verify-file' && method === 'POST') {
        return await handleUploadVerifyFile(request, env);
      }
      
      // 健康检查
      if (path === '/health') {
        return jsonResponse({ status: 'ok', timestamp: new Date().toISOString() });
      }
      
      // 管理界面
      if (path === '/admin' || path === '/admin/') {
        return await serveAdminPage();
      }
      
      // 企业微信验证文件访问（如 /WW_verify_xxxxx.txt）
      if (path.startsWith('/WW_verify_') && method === 'GET') {
        return await serveVerifyFile(path, env);
      }
      
      // 404
      return jsonResponse({ error: 'Not Found', path }, 404);
      
    } catch (error) {
      console.error('Worker error:', error);
      return jsonResponse({ error: 'Internal Server Error', message: error.message }, 500);
    }
  },
};

/**
 * 生成验证令牌
 */
async function handleGenerate(request, env) {
  const contentType = request.headers.get('content-type');
  
  if (!contentType || !contentType.includes('application/json')) {
    return jsonResponse({ error: 'Content-Type must be application/json' }, 400);
  }
  
  const body = await request.json();
  const { domain } = body;
  
  if (!domain) {
    return jsonResponse({ 
      error: 'Domain is required',
      usage: 'POST /api/generate with {"domain": "example.com"}'
    }, 400);
  }
  
  // 验证域名格式
  if (!isValidDomain(domain)) {
    return jsonResponse({ 
      error: 'Invalid domain format',
      example: 'verify.kyeo.top'
    }, 400);
  }
  
  // 检查域名是否已存在
  const existing = await env.DOMAINS.get(domain);
  if (existing) {
    return jsonResponse({ 
      error: 'Domain already registered',
      domain 
    }, 409);
  }
  
  // 生成 token
  const timestamp = Date.now();
  const randomBytes = new Uint8Array(16);
  crypto.getRandomValues(randomBytes);
  const random = Array.from(randomBytes).map(b => b.toString(16).padStart(2, '0')).join('');
  const token = `${timestamp}.${random}`;
  
  // 保存到 KV
  const record = {
    domain,
    token,
    created: new Date().toISOString(),
    verified: false,
    verifiedAt: null
  };
  
  await env.DOMAINS.put(domain, JSON.stringify(record));
  
  console.log(`Generated token for ${domain}: ${token}`);
  
  return jsonResponse({
    success: true,
    domain: record.domain,
    token: record.token,
    created: record.created,
    instructions: {
      step1: '在企业微信管理后台添加可信域名',
      step2: '下载验证文件并上传到网站根目录',
      step3: '文件内容应为生成的token',
      step4: '点击验证按钮完成配置'
    }
  });
}

/**
 * 验证域名
 */
async function handleVerify(domain, env) {
  const data = await env.DOMAINS.get(domain);
  
  if (!data) {
    return jsonResponse({ 
      error: 'Domain not registered',
      message: '请先调用 POST /api/generate 生成验证文件'
    }, 404);
  }
  
  const record = JSON.parse(data);
  
  // 标记为已验证
  record.verified = true;
  record.verifiedAt = new Date().toISOString();
  
  await env.DOMAINS.put(domain, JSON.stringify(record));
  
  console.log(`Domain verified: ${domain}`);
  
  return jsonResponse({
    success: true,
    domain: record.domain,
    token: record.token,
    verified: true,
    verifiedAt: record.verifiedAt
  });
}

/**
 * 列出所有域名
 */
async function handleList(env) {
  const list = await env.DOMAINS.list();
  const domains = [];
  
  for (const key of list.keys) {
    const data = await env.DOMAINS.get(key.name);
    if (data) {
      const record = JSON.parse(data);
      domains.push({
        domain: record.domain,
        verified: record.verified,
        created: record.created,
        verifiedAt: record.verifiedAt || null
      });
    }
  }
  
  // 按创建时间倒序排序
  domains.sort((a, b) => new Date(b.created) - new Date(a.created));
  
  return jsonResponse({
    count: domains.length,
    domains
  });
}

/**
 * 删除域名
 */
async function handleDelete(domain, env) {
  const existing = await env.DOMAINS.get(domain);
  
  if (!existing) {
    return jsonResponse({ error: 'Domain not found' }, 404);
  }
  
  await env.DOMAINS.delete(domain);
  
  console.log(`Domain deleted: ${domain}`);
  
  return jsonResponse({
    success: true,
    message: `Domain ${domain} deleted`,
    deleted: domain
  });
}

/**
 * 统计信息
 */
async function handleStats(env) {
  const list = await env.DOMAINS.list();
  const domains = [];
  
  for (const key of list.keys) {
    const data = await env.DOMAINS.get(key.name);
    if (data) {
      domains.push(JSON.parse(data));
    }
  }
  
  const verified = domains.filter(d => d.verified).length;
  const pending = domains.filter(d => !d.verified).length;
  
  const recent = domains
    .sort((a, b) => new Date(b.created) - new Date(a.created))
    .slice(0, 5)
    .map(d => ({
      domain: d.domain,
      verified: d.verified,
      created: d.created
    }));
  
  return jsonResponse({
    total: domains.length,
    verified,
    pending,
    recent
  });
}

/**
 * 上传企业微信验证文件
 * POST /api/verify-file
 * Body: {"filename": "WW_verify_xxxxx.txt", "content": "验证内容"}
 */
async function handleUploadVerifyFile(request, env) {
  const contentType = request.headers.get('content-type');
  
  if (!contentType || !contentType.includes('application/json')) {
    return jsonResponse({ error: 'Content-Type must be application/json' }, 400);
  }
  
  const body = await request.json();
  const { filename, content } = body;
  
  if (!filename || !content) {
    return jsonResponse({ 
      error: 'filename and content are required',
      usage: 'POST /api/verify-file with {"filename": "WW_verify_xxxxx.txt", "content": "验证内容"}'
    }, 400);
  }
  
  // 验证文件名格式（企业微信验证文件通常以 WW_verify_ 开头）
  if (!filename.startsWith('WW_verify_')) {
    return jsonResponse({ 
      error: 'Invalid filename format',
      hint: '企业微信验证文件通常以 WW_verify_ 开头，如 WW_verify_abc123.txt'
    }, 400);
  }
  
  // 保存到 KV（使用 verify: 前缀避免与域名记录冲突）
  const key = `verify:${filename}`;
  await env.DOMAINS.put(key, content);
  
  console.log(`Uploaded verify file: ${filename}`);
  
  return jsonResponse({
    success: true,
    filename,
    url: `https://verify.kyeo.top/${filename}`,
    message: '验证文件已上传，现在可以通过 URL 访问'
  });
}

/**
 * 提供企业微信验证文件
 * GET /WW_verify_xxxxx.txt
 */
async function serveVerifyFile(path, env) {
  const filename = path.slice(1); // 去掉开头的 /
  const key = `verify:${filename}`;
  
  const content = await env.DOMAINS.get(key);
  
  if (!content) {
    return jsonResponse({ 
      error: 'Verify file not found',
      filename,
      hint: '请先通过 POST /api/verify-file 上传验证文件'
    }, 404);
  }
  
  // 返回纯文本内容
  return new Response(content, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Access-Control-Allow-Origin': '*'
    }
  });
}

/**
 * 提供管理界面
 */
async function serveAdminPage() {
  const html = `<!DOCTYPE html>
<html lang="zh-CN">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>企业微信可信域名管理</title>
  <style>
    * { margin: 0; padding: 0; box-sizing: border-box; }
    body {
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
      background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
      min-height: 100vh;
      padding: 20px;
    }
    .container { max-width: 1200px; margin: 0 auto; }
    .header {
      background: white;
      padding: 30px;
      border-radius: 10px;
      box-shadow: 0 4px 6px rgba(0,0,0,0.1);
      margin-bottom: 20px;
    }
    .header h1 { color: #333; font-size: 28px; margin-bottom: 10px; }
    .header p { color: #666; font-size: 14px; }
    .stats {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 20px;
      margin-bottom: 20px;
    }
    .stat-card {
      background: white;
      padding: 20px;
      border-radius: 10px;
      box-shadow: 0 4px 6px rgba(0,0,0,0.1);
      text-align: center;
    }
    .stat-card .number { font-size: 36px; font-weight: bold; color: #667eea; }
    .stat-card .label { color: #666; font-size: 14px; margin-top: 5px; }
    .main-content {
      background: white;
      padding: 30px;
      border-radius: 10px;
      box-shadow: 0 4px 6px rgba(0,0,0,0.1);
    }
    .section { margin-bottom: 30px; }
    .section h2 {
      color: #333;
      font-size: 20px;
      margin-bottom: 15px;
      padding-bottom: 10px;
      border-bottom: 2px solid #667eea;
    }
    .form-group { display: flex; gap: 10px; margin-bottom: 15px; }
    input[type="text"], textarea {
      flex: 1;
      padding: 12px;
      border: 2px solid #e1e4e8;
      border-radius: 6px;
      font-size: 14px;
      transition: border-color 0.3s;
      font-family: inherit;
    }
    input[type="text"]:focus, textarea:focus { outline: none; border-color: #667eea; }
    button {
      padding: 12px 24px;
      background: #667eea;
      color: white;
      border: none;
      border-radius: 6px;
      font-size: 14px;
      cursor: pointer;
      transition: background 0.3s;
    }
    button:hover { background: #5568d3; }
    button:active { transform: scale(0.98); }
    .domain-list { list-style: none; }
    .domain-item {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 15px;
      background: #f7fafc;
      border-radius: 6px;
      margin-bottom: 10px;
      transition: transform 0.2s;
    }
    .domain-item:hover { transform: translateX(5px); }
    .domain-info { flex: 1; }
    .domain-name { font-weight: 600; color: #333; font-size: 16px; }
    .domain-meta { color: #666; font-size: 12px; margin-top: 5px; }
    .badge {
      display: inline-block;
      padding: 4px 12px;
      border-radius: 12px;
      font-size: 12px;
      font-weight: 600;
    }
    .badge.verified { background: #48bb78; color: white; }
    .badge.pending { background: #ed8936; color: white; }
    .actions { display: flex; gap: 10px; }
    .btn-small { padding: 8px 16px; font-size: 12px; }
    .btn-danger { background: #f56565; }
    .btn-danger:hover { background: #e53e3e; }
    .alert {
      padding: 15px;
      border-radius: 6px;
      margin-bottom: 15px;
      display: none;
    }
    .alert.success { background: #c6f6d5; color: #22543d; border: 1px solid #9ae6b4; }
    .alert.error { background: #fed7d7; color: #742a2a; border: 1px solid #fc8181; }
    .empty-state { text-align: center; padding: 40px; color: #999; }
    .file-upload {
      background: #f0f4ff;
      padding: 20px;
      border-radius: 8px;
      margin-top: 15px;
    }
    .file-upload h3 { color: #333; margin-bottom: 15px; font-size: 16px; }
    .file-upload .form-group { margin-bottom: 10px; }
    .file-upload label { display: block; margin-bottom: 5px; color: #666; font-size: 13px; }
  </style>
</head>
<body>
  <div class="container">
    <div class="header">
      <h1>🔐 企业微信可信域名管理</h1>
      <p>域名: verify.kyeo.top | 用于企业微信应用的可信域名验证</p>
    </div>

    <div class="stats" id="stats">
      <div class="stat-card">
        <div class="number" id="stat-total">0</div>
        <div class="label">总域名数</div>
      </div>
      <div class="stat-card">
        <div class="number" id="stat-verified">0</div>
        <div class="label">已验证</div>
      </div>
      <div class="stat-card">
        <div class="number" id="stat-pending">0</div>
        <div class="label">待验证</div>
      </div>
    </div>

    <div class="main-content">
      <div class="alert" id="alert"></div>

      <div class="section">
        <h2>➕ 添加新域名</h2>
        <div class="form-group">
          <input type="text" id="domain-input" placeholder="输入域名，例如: app.example.com">
          <button onclick="generateToken()">生成验证令牌</button>
        </div>
        <div id="token-result"></div>
      </div>

      <div class="section">
        <h2>📄 上传企业微信验证文件</h2>
        <div class="file-upload">
          <h3>企业微信会下载一个 txt 文件（如 WW_verify_xxxxx.txt），上传此文件内容即可</h3>
          <div class="form-group">
            <div style="flex: 1;">
              <label>文件名（从企业微信下载的文件名）</label>
              <input type="text" id="filename-input" placeholder="WW_verify_abc123.txt">
            </div>
          </div>
          <div class="form-group">
            <div style="flex: 1;">
              <label>文件内容（从企业微信下载的文件内容）</label>
              <textarea id="content-input" rows="4" placeholder="粘贴企业微信验证文件的内容..."></textarea>
            </div>
          </div>
          <button onclick="uploadVerifyFile()">上传验证文件</button>
          <div id="upload-result"></div>
        </div>
      </div>

      <div class="section">
        <h2>📋 域名列表</h2>
        <ul class="domain-list" id="domain-list">
          <li class="empty-state">
            <p>暂无域名记录</p>
          </li>
        </ul>
      </div>
    </div>
  </div>

  <script>
    const API_BASE = '/api';

    function showAlert(message, type = 'success') {
      const alert = document.getElementById('alert');
      alert.textContent = message;
      alert.className = \`alert \${type}\`;
      alert.style.display = 'block';
      setTimeout(() => { alert.style.display = 'none'; }, 5000);
    }

    async function loadStats() {
      try {
        const res = await fetch(\`\${API_BASE}/stats\`);
        const stats = await res.json();
        
        document.getElementById('stat-total').textContent = stats.total;
        document.getElementById('stat-verified').textContent = stats.verified;
        document.getElementById('stat-pending').textContent = stats.pending;
      } catch (err) {
        console.error('加载统计失败:', err);
      }
    }

    async function loadDomains() {
      try {
        const res = await fetch(\`\${API_BASE}/list\`);
        const data = await res.json();
        
        const listEl = document.getElementById('domain-list');
        
        if (!data.domains || data.domains.length === 0) {
          listEl.innerHTML = '<li class="empty-state"><p>暂无域名记录</p></li>';
          return;
        }

        listEl.innerHTML = data.domains.map(d => \`
          <li class="domain-item">
            <div class="domain-info">
              <div class="domain-name">\${d.domain}</div>
              <div class="domain-meta">
                创建: \${new Date(d.created).toLocaleString('zh-CN')}
                \${d.verified ? \`<br>验证: \${new Date(d.verifiedAt).toLocaleString('zh-CN')}\` : ''}
              </div>
            </div>
            <div class="actions">
              <span class="badge \${d.verified ? 'verified' : 'pending'}">
                \${d.verified ? '已验证' : '待验证'}
              </span>
              <button class="btn-small btn-danger" onclick="deleteDomain('\${d.domain}')">
                删除
              </button>
            </div>
          </li>
        \`).join('');
      } catch (err) {
        console.error('加载域名失败:', err);
        showAlert('加载域名列表失败', 'error');
      }
    }

    async function generateToken() {
      const domain = document.getElementById('domain-input').value.trim();
      
      if (!domain) {
        showAlert('请输入域名', 'error');
        return;
      }

      try {
        const res = await fetch(\`\${API_BASE}/generate\`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ domain })
        });

        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.error || '生成失败');
        }

        const resultEl = document.getElementById('token-result');
        resultEl.innerHTML = \`
          <div style="background: #f0f4ff; padding: 15px; border-radius: 6px; margin-top: 15px;">
            <strong>✅ 验证令牌已生成</strong>
            <pre style="background: white; padding: 10px; border-radius: 4px; margin-top: 10px; overflow-x: auto;">\${data.token}</pre>
            <p style="margin-top: 10px; color: #666; font-size: 13px;">
              📝 使用说明:<br>
              1. 复制上面的令牌内容<br>
              2. 在企业微信管理后台添加可信域名<br>
              3. 下载验证文件，将令牌内容粘贴进去<br>
              4. 上传验证文件到网站根目录<br>
              5. 点击验证按钮完成配置
            </p>
          </div>
        \`;

        document.getElementById('domain-input').value = '';
        showAlert('验证令牌生成成功！');
        loadStats();
        loadDomains();
      } catch (err) {
        showAlert(err.message, 'error');
      }
    }

    async function uploadVerifyFile() {
      const filename = document.getElementById('filename-input').value.trim();
      const content = document.getElementById('content-input').value.trim();
      
      if (!filename || !content) {
        showAlert('请填写文件名和内容', 'error');
        return;
      }

      try {
        const res = await fetch(\`\${API_BASE}/verify-file\`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ filename, content })
        });

        const data = await res.json();

        if (!res.ok) {
          throw new Error(data.error || '上传失败');
        }

        const resultEl = document.getElementById('upload-result');
        resultEl.innerHTML = \`
          <div style="background: #c6f6d5; padding: 15px; border-radius: 6px; margin-top: 15px;">
            <strong>✅ 验证文件已上传</strong>
            <p style="margin-top: 10px; color: #333; font-size: 13px;">
              文件 URL: <a href="\${data.url}" target="_blank">\${data.url}</a><br>
              现在可以在企业微信后台点击"验证"按钮完成配置
            </p>
          </div>
        \`;

        document.getElementById('filename-input').value = '';
        document.getElementById('content-input').value = '';
        showAlert('验证文件上传成功！');
      } catch (err) {
        showAlert(err.message, 'error');
      }
    }

    async function deleteDomain(domain) {
      if (!confirm(\`确定要删除域名 \${domain} 吗？\`)) {
        return;
      }

      try {
        const res = await fetch(\`\${API_BASE}/domain/\${domain}\`, {
          method: 'DELETE'
        });

        if (!res.ok) {
          throw new Error('删除失败');
        }

        showAlert(\`域名 \${domain} 已删除\`);
        loadStats();
        loadDomains();
      } catch (err) {
        showAlert(err.message, 'error');
      }
    }

    // 初始化
    loadStats();
    loadDomains();

    // 支持回车键提交
    document.getElementById('domain-input').addEventListener('keypress', (e) => {
      if (e.key === 'Enter') {
        generateToken();
      }
    });
  </script>
</body>
</html>`;
  
  return new Response(html, {
    headers: { 'Content-Type': 'text/html; charset=utf-8' }
  });
}

/**
 * CORS 处理
 */
function handleCORS() {
  return new Response(null, {
    headers: {
      'Access-Control-Allow-Origin': '*',
      'Access-Control-Allow-Methods': 'GET, POST, DELETE, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Access-Control-Max-Age': '86400'
    }
  });
}

/**
 * JSON 响应
 */
function jsonResponse(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Access-Control-Allow-Origin': '*'
    }
  });
}

/**
 * 域名格式验证
 */
function isValidDomain(domain) {
  const regex = /^[a-zA-Z0-9][a-zA-Z0-9-]{0,61}[a-zA-Z0-9]?\.[a-zA-Z0-9][a-zA-Z0-9-]{0,61}[a-zA-Z0-9]?(?:\.[a-zA-Z0-9][a-zA-Z0-9-]{0,61}[a-zA-Z0-9]?)*$/;
  return regex.test(domain);
}