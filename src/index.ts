import express from 'express';
import cors from 'cors';
import { config } from './config';
import vpnRoutes from './routes/vpn.routes';
import { vpnService } from './services/vpn.service';

const app = express();

// Middlewares
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Simple request logging middleware
app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    const duration = Date.now() - start;
    console.log(`[${req.method}] ${req.originalUrl} - ${res.statusCode} (${duration}ms)`);
  });
  next();
});

// API Routes
app.use('/api', vpnRoutes);

// Premium Dynamic Dashboard for Root Route GET /
app.get('/', async (req, res) => {
  try {
    const countries = await vpnService.getCountries();
    
    // Generate beautiful dashboard HTML
    const html = `
<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Fast VPN API Dashboard</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;600;800&family=JetBrains+Mono:wght@400;700&display=swap" rel="stylesheet">
  <style>
    :root {
      --bg: #090d16;
      --panel: rgba(255, 255, 255, 0.03);
      --border: rgba(255, 255, 255, 0.08);
      --text-main: #f3f4f6;
      --text-muted: #9ca3af;
      --primary: #10b981;
      --primary-glow: rgba(16, 185, 129, 0.15);
      --accent: #3b82f6;
      --accent-glow: rgba(59, 130, 246, 0.15);
    }
    
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    
    body {
      background-color: var(--bg);
      color: var(--text-main);
      font-family: 'Outfit', sans-serif;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 2rem 1rem;
      overflow-x: hidden;
    }
    
    /* Background Glows */
    .glow-top {
      position: absolute;
      top: -10%;
      left: 20%;
      width: 600px;
      height: 600px;
      background: radial-gradient(circle, rgba(16, 185, 129, 0.08) 0%, rgba(0,0,0,0) 70%);
      z-index: -1;
      pointer-events: none;
    }
    
    .glow-bottom {
      position: absolute;
      bottom: -10%;
      right: 10%;
      width: 500px;
      height: 500px;
      background: radial-gradient(circle, rgba(59, 130, 246, 0.08) 0%, rgba(0,0,0,0) 70%);
      z-index: -1;
      pointer-events: none;
    }

    .container {
      max-width: 1000px;
      width: 100%;
      display: flex;
      flex-direction: column;
      gap: 2rem;
    }

    /* Header styling */
    header {
      text-align: center;
      margin-bottom: 1rem;
    }

    header h1 {
      font-size: 2.8rem;
      font-weight: 800;
      background: linear-gradient(135deg, #10B981 0%, #3B82F6 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      letter-spacing: -0.03em;
      margin-bottom: 0.5rem;
    }

    header p {
      color: var(--text-muted);
      font-size: 1.1rem;
      font-weight: 300;
      margin-bottom: 1.5rem;
    }

    .nav-links {
      display: flex;
      justify-content: center;
      gap: 1.5rem;
      margin-bottom: 1rem;
    }

    .nav-btn {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      background: var(--panel);
      border: 1px solid var(--border);
      color: var(--text-main);
      padding: 0.6rem 1.2rem;
      border-radius: 9999px;
      text-decoration: none;
      font-weight: 600;
      font-size: 0.95rem;
      transition: all 0.2s ease;
    }

    .nav-btn:hover {
      background: rgba(16, 185, 129, 0.1);
      border-color: var(--primary);
      transform: translateY(-1px);
    }

    .nav-btn.active {
      background: var(--primary);
      color: #000;
      border-color: var(--primary);
    }

    /* Status Grid */
    .status-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
      gap: 1.5rem;
    }

    .card {
      background: var(--panel);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 1.5rem;
      backdrop-filter: blur(12px);
      box-shadow: 0 4px 30px rgba(0, 0, 0, 0.2);
      transition: all 0.3s cubic-bezier(0.4, 0, 0.2, 1);
    }

    .card:hover {
      border-color: rgba(255, 255, 255, 0.15);
      transform: translateY(-2px);
      box-shadow: 0 8px 35px rgba(0, 0, 0, 0.4);
    }

    .card-title {
      font-size: 0.9rem;
      text-transform: uppercase;
      letter-spacing: 0.05em;
      color: var(--text-muted);
      margin-bottom: 0.5rem;
      font-weight: 600;
    }

    .card-value {
      font-size: 2rem;
      font-weight: 800;
      color: var(--text-main);
    }

    .card-value.success {
      color: var(--primary);
      text-shadow: 0 0 15px var(--primary-glow);
    }

    /* Endpoints section */
    .endpoints h2 {
      font-size: 1.6rem;
      font-weight: 600;
      margin-bottom: 1rem;
      letter-spacing: -0.02em;
    }

    .endpoint-item {
      display: flex;
      flex-direction: column;
      gap: 0.5rem;
      background: var(--panel);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 1.2rem;
      margin-bottom: 1rem;
    }

    .endpoint-header {
      display: flex;
      align-items: center;
      gap: 1rem;
      flex-wrap: wrap;
    }

    .method {
      background: var(--primary);
      color: #000;
      font-family: 'JetBrains Mono', monospace;
      font-weight: 700;
      font-size: 0.85rem;
      padding: 0.25rem 0.6rem;
      border-radius: 6px;
    }

    .path {
      font-family: 'JetBrains Mono', monospace;
      font-size: 1.05rem;
      color: var(--text-main);
      font-weight: 600;
    }

    .desc {
      color: var(--text-muted);
      font-size: 0.95rem;
    }

    .code-block {
      background: rgba(0, 0, 0, 0.25);
      border: 1px solid rgba(255, 255, 255, 0.05);
      border-radius: 8px;
      padding: 1rem;
      font-family: 'JetBrains Mono', monospace;
      font-size: 0.85rem;
      color: #a7f3d0;
      overflow-x: auto;
      margin-top: 0.5rem;
    }

    /* Country badging grid */
    .country-section h2 {
      font-size: 1.6rem;
      font-weight: 600;
      margin-bottom: 0.5rem;
    }
    
    .country-section p {
      color: var(--text-muted);
      margin-bottom: 1.5rem;
      font-size: 0.95rem;
    }

    .badge-grid {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(160px, 1fr));
      gap: 0.75rem;
    }

    .country-badge {
      display: flex;
      justify-content: space-between;
      align-items: center;
      background: var(--panel);
      border: 1px solid var(--border);
      padding: 0.8rem 1rem;
      border-radius: 10px;
      text-decoration: none;
      color: var(--text-main);
      transition: all 0.2s ease-in-out;
      font-weight: 500;
      font-size: 0.95rem;
    }

    .country-badge:hover {
      background: rgba(59, 130, 246, 0.08);
      border-color: var(--accent);
      transform: translateY(-1px);
    }

    .badge-icon {
      font-size: 0.8rem;
      color: var(--text-muted);
      transition: all 0.2s ease;
    }

    .country-badge:hover .badge-icon {
      color: var(--accent);
      transform: translateX(2px);
    }

    footer {
      text-align: center;
      color: var(--text-muted);
      font-size: 0.85rem;
      margin-top: 3rem;
      border-top: 1px solid var(--border);
      padding-top: 1.5rem;
    }
  </style>
</head>
<body>
  <div class="glow-top"></div>
  <div class="glow-bottom"></div>

  <div class="container">
    <header>
      <h1>Fast VPN Scraping Service</h1>
      <p>Hệ thống tự động cào cấu hình OpenVPN sạch, lưu cache 7 giờ.</p>
      
      <div class="nav-links">
        <a href="/" class="nav-btn active">Dashboard</a>
        <a href="/docs" class="nav-btn">Tài liệu API (Docs)</a>
      </div>
    </header>

    <div class="status-grid">
      <div class="card">
        <div class="card-title">Trạng thái API</div>
        <div class="card-value success">ONLINE</div>
      </div>
      <div class="card">
        <div class="card-title">Tổng số Quốc gia</div>
        <div class="card-value">${countries.length}</div>
      </div>
      <div class="card">
        <div class="card-title">Thời gian Cache</div>
        <div class="card-value" style="font-size: 1.2rem; margin-top: 0.6rem; font-weight: 500; font-family: 'JetBrains Mono', monospace;">
          7 giờ tự động gia hạn
        </div>
      </div>
    </div>

    <div class="endpoints">
      <h2>Danh sách API Endpoint</h2>
      
      <div class="endpoint-item">
        <div class="endpoint-header">
          <span class="method">GET</span>
          <span class="path">/api/countries</span>
        </div>
        <div class="desc">Lấy danh sách tất cả các quốc gia hiện có server VPN.</div>
        <div class="code-block">curl http://localhost:${config.port}/api/countries</div>
      </div>

      <div class="endpoint-item">
        <div class="endpoint-header">
          <span class="method" style="background: #eab308; color: #000;">GET</span>
          <span class="path">/api/countries/suggest</span>
        </div>
        <div class="desc">Gợi ý quốc gia VPN tốt nhất dựa trên countryCode (ví dụ: VN).</div>
        <div class="code-block">curl "http://localhost:${config.port}/api/countries/suggest?countryCode=VN"</div>
      </div>

      <div class="endpoint-item">
        <div class="endpoint-header">
          <span class="method" style="background: var(--accent); color: #fff;">GET</span>
          <span class="path">/api/countries/:country/random-cert</span>
        </div>
        <div class="desc">Tải file cấu hình .ovpn ngẫu nhiên của quốc gia được chọn.</div>
        <div class="code-block">curl -OJ http://localhost:${config.port}/api/countries/Japan/random-cert</div>
      </div>
    </div>

    <div class="country-section">
      <h2>Tải nhanh VPN cấu hình ngẫu nhiên</h2>
      <p>Chọn một quốc gia bên dưới để tải trực tiếp cấu hình .ovpn (ngẫu nhiên):</p>
      
      <div class="badge-grid">
        ${countries.map(c => `
          <a class="country-badge" href="/api/countries/${encodeURIComponent(c.name)}/random-cert?download=true">
            <span>${c.name} ${c.code ? `(${c.code})` : ''}</span>
            <span class="badge-icon">➔</span>
          </a>
        `).join('')}
      </div>
    </div>

    <footer>
      <p>© 2026 Fast VPN Scraping Engine. Dữ liệu nguồn từ ipspeed.info.</p>
    </footer>
  </div>
</body>
</html>
    `;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.status(200).send(html);
  } catch (error: any) {
    res.status(500).send(`<h1>Lỗi tải trang Dashboard</h1><p>${error.message}</p>`);
  }
});

// Premium API Documentation Page
app.get('/docs', async (req, res) => {
  try {
    const countries = await vpnService.getCountries();
    const host = req.get('host') || `localhost:${config.port}`;
    const protocol = req.protocol || 'http';
    const baseUrl = `${protocol}://${host}`;

    const html = `
<!DOCTYPE html>
<html lang="vi">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Fast VPN API Reference Docs</title>
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link href="https://fonts.googleapis.com/css2?family=Outfit:wght@300;400;500;600;700;800&family=JetBrains+Mono:wght@400;500;700&display=swap" rel="stylesheet">
  <style>
    :root {
      --bg: #090d16;
      --panel: rgba(255, 255, 255, 0.02);
      --panel-hover: rgba(255, 255, 255, 0.04);
      --border: rgba(255, 255, 255, 0.07);
      --text-main: #f3f4f6;
      --text-muted: #9ca3af;
      --primary: #10b981;
      --primary-glow: rgba(16, 185, 129, 0.15);
      --accent: #3b82f6;
      --accent-glow: rgba(59, 130, 246, 0.15);
      --code-bg: #05070c;
    }
    
    * {
      box-sizing: border-box;
      margin: 0;
      padding: 0;
    }
    
    body {
      background-color: var(--bg);
      color: var(--text-main);
      font-family: 'Outfit', sans-serif;
      min-height: 100vh;
      display: flex;
      flex-direction: column;
      align-items: center;
      padding: 2rem 1rem;
      overflow-x: hidden;
    }
    
    /* Background Glows */
    .glow-top {
      position: absolute;
      top: -10%;
      left: 10%;
      width: 700px;
      height: 700px;
      background: radial-gradient(circle, rgba(59, 130, 246, 0.06) 0%, rgba(0,0,0,0) 70%);
      z-index: -1;
      pointer-events: none;
    }

    .container {
      max-width: 1000px;
      width: 100%;
      display: flex;
      flex-direction: column;
      gap: 2rem;
    }

    header {
      text-align: center;
      margin-bottom: 1rem;
    }

    header h1 {
      font-size: 2.8rem;
      font-weight: 800;
      background: linear-gradient(135deg, #3B82F6 0%, #10B981 100%);
      -webkit-background-clip: text;
      -webkit-text-fill-color: transparent;
      letter-spacing: -0.03em;
      margin-bottom: 0.5rem;
    }

    header p {
      color: var(--text-muted);
      font-size: 1.1rem;
      font-weight: 300;
      margin-bottom: 1.5rem;
    }

    .nav-links {
      display: flex;
      justify-content: center;
      gap: 1.5rem;
      margin-bottom: 1rem;
    }

    .nav-btn {
      display: inline-flex;
      align-items: center;
      gap: 0.5rem;
      background: var(--panel);
      border: 1px solid var(--border);
      color: var(--text-main);
      padding: 0.6rem 1.2rem;
      border-radius: 9999px;
      text-decoration: none;
      font-weight: 600;
      font-size: 0.95rem;
      transition: all 0.2s ease;
    }

    .nav-btn:hover {
      background: rgba(59, 130, 246, 0.1);
      border-color: var(--accent);
      transform: translateY(-1px);
    }

    .nav-btn.active {
      background: var(--accent);
      color: #fff;
      border-color: var(--accent);
    }

    .docs-section {
      background: var(--panel);
      border: 1px solid var(--border);
      border-radius: 16px;
      padding: 2rem;
      backdrop-filter: blur(12px);
      box-shadow: 0 4px 30px rgba(0, 0, 0, 0.2);
    }

    .section-title {
      font-size: 1.8rem;
      font-weight: 700;
      margin-bottom: 1.5rem;
      border-bottom: 1px solid var(--border);
      padding-bottom: 0.5rem;
      color: #fff;
      display: flex;
      align-items: center;
      gap: 0.75rem;
    }

    .endpoint-card {
      background: rgba(255, 255, 255, 0.01);
      border: 1px solid var(--border);
      border-radius: 12px;
      padding: 1.5rem;
      margin-top: 1.5rem;
    }

    .endpoint-card-header {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      margin-bottom: 1rem;
      flex-wrap: wrap;
    }

    .method {
      font-family: 'JetBrains Mono', monospace;
      font-weight: 700;
      font-size: 0.85rem;
      padding: 0.3rem 0.7rem;
      border-radius: 6px;
      color: #000;
    }

    .method.get {
      background: var(--primary);
    }

    .endpoint-path {
      font-family: 'JetBrains Mono', monospace;
      font-size: 1.15rem;
      color: #fff;
      font-weight: 700;
    }

    .param-table {
      width: 100%;
      border-collapse: collapse;
      margin: 1.5rem 0;
      font-size: 0.95rem;
    }

    .param-table th, .param-table td {
      border: 1px solid var(--border);
      padding: 0.75rem 1rem;
      text-align: left;
    }

    .param-table th {
      background: rgba(255, 255, 255, 0.03);
      font-weight: 600;
      color: var(--text-main);
    }

    .param-table td code {
      font-family: 'JetBrains Mono', monospace;
      background: var(--code-bg);
      padding: 0.2rem 0.4rem;
      border-radius: 4px;
      color: #f472b6;
      font-size: 0.85rem;
    }

    /* Tabs Styling */
    .tabs {
      margin-top: 1.5rem;
    }

    .tab-headers {
      display: flex;
      border-bottom: 1px solid var(--border);
      gap: 0.25rem;
      margin-bottom: 0.5rem;
    }

    .tab-btn {
      background: transparent;
      border: none;
      color: var(--text-muted);
      padding: 0.5rem 1rem;
      font-family: 'Outfit', sans-serif;
      font-size: 0.9rem;
      font-weight: 600;
      cursor: pointer;
      position: relative;
      transition: color 0.2s ease;
    }

    .tab-btn:hover {
      color: var(--text-main);
    }

    .tab-btn.active {
      color: var(--accent);
    }

    .tab-btn.active::after {
      content: '';
      position: absolute;
      bottom: -1px;
      left: 0;
      right: 0;
      height: 2px;
      background-color: var(--accent);
    }

    .tab-content {
      display: none;
    }

    .tab-content.active {
      display: block;
    }

    .code-wrapper {
      position: relative;
    }

    .code-block {
      background: var(--code-bg);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 1.25rem;
      font-family: 'JetBrains Mono', monospace;
      font-size: 0.85rem;
      color: #a7f3d0;
      overflow-x: auto;
      line-height: 1.5;
    }

    .copy-btn {
      position: absolute;
      top: 0.75rem;
      right: 0.75rem;
      background: rgba(255, 255, 255, 0.05);
      border: 1px solid var(--border);
      color: var(--text-muted);
      padding: 0.3rem 0.6rem;
      border-radius: 6px;
      font-size: 0.75rem;
      cursor: pointer;
      font-family: 'Outfit', sans-serif;
      font-weight: 500;
      transition: all 0.2s ease;
    }

    .copy-btn:hover {
      background: rgba(255, 255, 255, 0.15);
      color: #fff;
    }

    /* Try it section */
    .try-it-container {
      background: rgba(16, 185, 129, 0.02);
      border: 1px dashed var(--primary);
      border-radius: 12px;
      padding: 1.5rem;
      margin-top: 1.5rem;
    }

    .try-it-title {
      font-size: 1.1rem;
      font-weight: 600;
      color: var(--primary);
      margin-bottom: 1rem;
      display: flex;
      align-items: center;
      gap: 0.5rem;
    }

    .try-it-controls {
      display: flex;
      gap: 1rem;
      margin-bottom: 1rem;
      align-items: center;
      flex-wrap: wrap;
    }

    .try-select, .try-btn {
      font-family: 'Outfit', sans-serif;
      font-size: 0.95rem;
      padding: 0.6rem 1rem;
      border-radius: 8px;
    }

    .try-select {
      background: var(--code-bg);
      border: 1px solid var(--border);
      color: var(--text-main);
      min-width: 200px;
      outline: none;
    }

    .try-btn {
      background: var(--primary);
      border: none;
      color: #000;
      font-weight: 700;
      cursor: pointer;
      transition: opacity 0.2s ease;
    }

    .try-btn:hover {
      opacity: 0.9;
    }

    .try-response {
      background: var(--code-bg);
      border: 1px solid var(--border);
      border-radius: 8px;
      padding: 1rem;
      font-family: 'JetBrains Mono', monospace;
      font-size: 0.85rem;
      color: var(--text-main);
      max-height: 250px;
      overflow-y: auto;
      display: none;
      white-space: pre-wrap;
    }

    footer {
      text-align: center;
      color: var(--text-muted);
      font-size: 0.85rem;
      margin-top: 3rem;
      border-top: 1px solid var(--border);
      padding-top: 1.5rem;
    }
  </style>
</head>
<body>
  <div class="glow-top"></div>

  <div class="container">
    <header>
      <h1>Fast VPN API Reference</h1>
      <p>Tài liệu đặc tả kỹ thuật và cách thức tích hợp API Fast VPN.</p>
      
      <div class="nav-links">
        <a href="/" class="nav-btn">Dashboard</a>
        <a href="/docs" class="nav-btn active">Tài liệu API (Docs)</a>
      </div>
    </header>

    <div class="docs-section">
      <h2 class="section-title">Tổng quan</h2>
      <p style="line-height: 1.6; color: var(--text-muted); margin-bottom: 1rem;">
        API này cung cấp khả năng bóc tách tự động danh sách các máy chủ OpenVPN sạch từ trang nguồn. 
        Dữ liệu được cập nhật tự động và lưu trữ đệm (caching) trong vòng <strong>7 giờ</strong> để giảm thiểu băng thông, tăng tốc độ phản hồi và chống bị chặn bởi hệ thống Cloudflare của nguồn.
      </p>
      <p style="line-height: 1.6; color: var(--text-muted);">
        <strong>Base URL:</strong> <code>${baseUrl}</code>
      </p>
    </div>

    <!-- API 1: List Countries -->
    <div class="docs-section">
      <h2 class="section-title">1. Lấy danh sách quốc gia</h2>
      <p style="color: var(--text-muted);">Trả về một danh sách chứa tên của toàn bộ các quốc gia hiện đang có server VPN hoạt động kèm theo quốc gia gợi ý tốt nhất.</p>
      
      <div class="endpoint-card">
        <div class="endpoint-card-header">
          <span class="method get">GET</span>
          <span class="endpoint-path">/api/countries</span>
        </div>
        
        <p style="font-size: 0.95rem; color: var(--text-muted); margin-bottom: 1rem;">Định dạng phản hồi: <code>application/json</code></p>

        <h3 style="font-size: 1.1rem; margin-top: 1rem;">Tham số truy vấn (Query parameters)</h3>
        <table class="param-table">
          <thead>
            <tr>
              <th>Tham số</th>
              <th>Kiểu</th>
              <th>Mô tả</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><code>countryCode</code></td>
              <td>String</td>
              <td>Mã quốc gia dạng 2 chữ cái (Ví dụ: <code>VN</code>, <code>JP</code>, <code>US</code>). Không bắt buộc. Dùng để gợi ý quốc gia phù hợp nhất tại trường <code>fastestCountry</code>.</td>
            </tr>
          </tbody>
        </table>

        <!-- Dynamic code tabs -->
        <div class="tabs" id="countries-tabs">
          <div class="tab-headers">
            <button class="tab-btn active" onclick="switchTab('countries-tabs', 'curl')">cURL</button>
            <button class="tab-btn" onclick="switchTab('countries-tabs', 'javascript')">JavaScript</button>
            <button class="tab-btn" onclick="switchTab('countries-tabs', 'python')">Python</button>
          </div>
          
          <div class="tab-content active" data-tab="curl">
            <div class="code-wrapper">
              <button class="copy-btn" onclick="copyCode(this)">Copy</button>
              <pre class="code-block">curl -X GET "${baseUrl}/api/countries?countryCode=VN"</pre>
            </div>
          </div>
          
          <div class="tab-content" data-tab="javascript">
            <div class="code-wrapper">
              <button class="copy-btn" onclick="copyCode(this)">Copy</button>
              <pre class="code-block">fetch('${baseUrl}/api/countries?countryCode=VN')
  .then(res => res.json())
  .then(data => console.log(data))
  .catch(err => console.error(err));</pre>
            </div>
          </div>
          
          <div class="tab-content" data-tab="python">
            <div class="code-wrapper">
              <button class="copy-btn" onclick="copyCode(this)">Copy</button>
              <pre class="code-block">import requests
 
response = requests.get("${baseUrl}/api/countries", params={"countryCode": "VN"})
data = response.json()
print(data)</pre>
            </div>
          </div>
        </div>

        <h3 style="font-size: 1.1rem; margin-top: 1.5rem; margin-bottom: 0.5rem;">Cấu trúc JSON Phản hồi (Success Response)</h3>
        <pre class="code-block" style="color: #6ee7b7; background: #05070c;">{
  "success": true,
  "count": 3,
  "fastestCountry": {
    "name": "Vietnam",
    "code": "VN"
  },
  "countries": [
    {
      "name": "Japan",
      "code": "JP"
    },
    {
      "name": "Singapore",
      "code": "SG"
    },
    {
      "name": "Vietnam",
      "code": "VN"
    }
  ]
}</pre>
      </div>
    </div>

    <!-- API 2: Suggest Country -->
    <div class="docs-section">
      <h2 class="section-title">2. Gợi ý quốc gia (Suggest Country)</h2>
      <p style="color: var(--text-muted);">
        Trả về thông tin quốc gia phù hợp nhất dựa trên mã quốc gia được cung cấp bởi client (ví dụ: <code>VN</code>, <code>JP</code>, <code>US</code>) và danh sách cấu hình ưu tiên.
      </p>

      <div class="endpoint-card">
        <div class="endpoint-card-header">
          <span class="method get" style="background: #eab308; color: #000;">GET</span>
          <span class="endpoint-path">/api/countries/suggest</span>
        </div>

        <h3 style="font-size: 1.1rem; margin-top: 1rem;">Tham số truy vấn (Query parameters)</h3>
        <table class="param-table">
          <thead>
            <tr>
              <th>Tham số</th>
              <th>Kiểu</th>
              <th>Mô tả</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><code>countryCode</code></td>
              <td>String</td>
              <td>Mã quốc gia dạng 2 chữ cái (Ví dụ: <code>VN</code>, <code>JP</code>, <code>US</code>). Không bắt buộc. Nếu không truyền sẽ sử dụng cấu hình mặc định (default).</td>
            </tr>
          </tbody>
        </table>

        <!-- Code examples -->
        <div class="tabs" id="suggest-tabs">
          <div class="tab-headers">
            <button class="tab-btn active" onclick="switchTab('suggest-tabs', 'curl')">cURL</button>
            <button class="tab-btn" onclick="switchTab('suggest-tabs', 'javascript')">JavaScript</button>
            <button class="tab-btn" onclick="switchTab('suggest-tabs', 'python')">Python</button>
          </div>
          
          <div class="tab-content active" data-tab="curl">
            <div class="code-wrapper">
              <button class="copy-btn" onclick="copyCode(this)">Copy</button>
              <pre class="code-block">curl "${baseUrl}/api/countries/suggest?countryCode=VN"</pre>
            </div>
          </div>
          
          <div class="tab-content" data-tab="javascript">
            <div class="code-wrapper">
              <button class="copy-btn" onclick="copyCode(this)">Copy</button>
              <pre class="code-block">fetch('${baseUrl}/api/countries/suggest?countryCode=VN')
  .then(res => res.json())
  .then(data => console.log(data));</pre>
            </div>
          </div>
          
          <div class="tab-content" data-tab="python">
            <div class="code-wrapper">
              <button class="copy-btn" onclick="copyCode(this)">Copy</button>
              <pre class="code-block">import requests

url = "${baseUrl}/api/countries/suggest"
params = {"countryCode": "VN"}
response = requests.get(url, params=params)
print(response.json())</pre>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- API 3: Random OVPN Cert -->
    <div class="docs-section">
      <h2 class="section-title">3. Tải file cấu hình .ovpn ngẫu nhiên</h2>
      <p style="color: var(--text-muted);">
        Trả về tệp tin <code>.ovpn</code> ngẫu nhiên của quốc gia được chỉ định dưới dạng tệp tải về (attachment).
      </p>

      <div class="endpoint-card">
        <div class="endpoint-card-header">
          <span class="method get">GET</span>
          <span class="endpoint-path">/api/countries/:country/random-cert</span>
        </div>

        <h3 style="font-size: 1.1rem; margin-top: 1rem;">Tham số đường dẫn (Path parameters)</h3>
        <table class="param-table">
          <thead>
            <tr>
              <th>Tham số</th>
              <th>Kiểu</th>
              <th>Mô tả</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td><code>country</code></td>
              <td>String</td>
              <td>Tên quốc gia (Phân biệt chữ hoa/thường, ví dụ: <code>Japan</code>, <code>South Korea</code>)</td>
            </tr>
          </tbody>
        </table>

        <!-- Code examples -->
        <div class="tabs" id="cert-tabs">
          <div class="tab-headers">
            <button class="tab-btn active" onclick="switchTab('cert-tabs', 'curl')">cURL</button>
            <button class="tab-btn" onclick="switchTab('cert-tabs', 'javascript')">JavaScript</button>
            <button class="tab-btn" onclick="switchTab('cert-tabs', 'python')">Python</button>
          </div>
          
          <div class="tab-content active" data-tab="curl">
            <div class="code-wrapper">
              <button class="copy-btn" onclick="copyCode(this)">Copy</button>
              <pre class="code-block">curl -OJ ${baseUrl}/api/countries/Japan/random-cert</pre>
            </div>
          </div>
          
          <div class="tab-content" data-tab="javascript">
            <div class="code-wrapper">
              <button class="copy-btn" onclick="copyCode(this)">Copy</button>
              <pre class="code-block">// Download OVPN file from browser or Node.js
window.location.href = '${baseUrl}/api/countries/Japan/random-cert';</pre>
            </div>
          </div>
          
          <div class="tab-content" data-tab="python">
            <div class="code-wrapper">
              <button class="copy-btn" onclick="copyCode(this)">Copy</button>
              <pre class="code-block">import requests

country = "Japan"
url = f"${baseUrl}/api/countries/{country}/random-cert"
response = requests.get(url)

if response.status_code == 200:
    # Save the file
    filename = response.headers.get("content-disposition").split("filename=")[1].replace('"', '')
    with open(filename, "wb") as f:
        f.write(response.content)
    print(f"Downloaded: {filename}")
else:
    print("Failed to download cert:", response.json())</pre>
            </div>
          </div>
        </div>

        <!-- Try it Live -->
        <div class="try-it-container">
          <div class="try-it-title">⚡ Thử nghiệm trực tuyến (Try it Out)</div>
          <div class="try-it-controls">
            <label for="country-selector" style="font-size: 0.95rem; color: var(--text-muted);">Quốc gia:</label>
            <select class="try-select" id="country-selector">
              ${countries.map(c => `<option value="${c.name}">${c.name} ${c.code ? `(${c.code})` : ''}</option>`).join('')}
            </select>
            <button class="try-btn" onclick="tryApi()">Gửi yêu cầu API</button>
          </div>
          <div class="try-response" id="response-box"></div>
        </div>
      </div>
    </div>

    <footer>
      <p>© 2026 Fast VPN API Docs. Dữ liệu nguồn từ ipspeed.info.</p>
    </footer>
  </div>

  <script>
    function switchTab(containerId, tabName) {
      const container = document.getElementById(containerId);
      if (!container) return;
      
      // Update buttons
      const buttons = container.querySelectorAll('.tab-btn');
      buttons.forEach(btn => {
        if (btn.getAttribute('onclick').includes(tabName)) {
          btn.classList.add('active');
        } else {
          btn.classList.remove('active');
        }
      });
      
      // Update contents
      const contents = container.querySelectorAll('.tab-content');
      contents.forEach(content => {
        if (content.getAttribute('data-tab') === tabName) {
          content.classList.add('active');
        } else {
          content.classList.remove('active');
        }
      });
    }

    function copyCode(btn) {
      const pre = btn.nextElementSibling;
      navigator.clipboard.writeText(pre.innerText).then(() => {
        const originalText = btn.innerText;
        btn.innerText = 'Copied!';
        setTimeout(() => {
          btn.innerText = originalText;
        }, 1500);
      });
    }

    async function tryApi() {
      const select = document.getElementById('country-selector');
      const responseBox = document.getElementById('response-box');
      if (!select || !responseBox) return;

      const country = select.value;
      responseBox.style.display = 'block';
      responseBox.innerText = 'Đang tải...';

      try {
        const response = await fetch(\`/api/countries/\${encodeURIComponent(country)}/random-cert\`);
        
        if (response.status === 200) {
          const contentDisposition = response.headers.get('content-disposition');
          let filename = 'config.ovpn';
          if (contentDisposition) {
            const matches = /filename="?([^"]+)"?/.exec(contentDisposition);
            if (matches && matches[1]) {
              filename = matches[1];
            }
          }
          
          const text = await response.text();
          responseBox.innerText = \`[HTTP 200 OK]\\nFile tải về: \${filename}\\n\\n\${text.substring(0, 300)}\\n... (và phần còn lại của tệp cấu hình)\`;
        } else {
          const json = await response.json();
          responseBox.innerText = \`[HTTP \${response.status}]\\n\${JSON.stringify(json, null, 2)}\`;
        }
      } catch (err) {
        responseBox.innerText = \`Lỗi kết nối: \${err.message}\`;
      }
    }
  </script>
</body>
</html>
    `;
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.status(200).send(html);
  } catch (error: any) {
    res.status(500).send(`<h1>Lỗi tải trang Tài liệu tham khảo</h1><p>${error.message}</p>`);
  }
});


// Global Error Handler
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('[GlobalErrorHandler]', err);
  res.status(500).json({
    success: false,
    message: 'Internal server error occurred',
    error: err.message || err,
  });
});

// Start Server
app.listen(config.port, () => {
  console.log(`[Server] Fast VPN Service running at http://localhost:${config.port}`);
});
