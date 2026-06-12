import { useState, useCallback, useEffect, useRef } from 'react';
import { marked } from 'marked';
import './App.css';

// ============================================================
// Toast system
// ============================================================
let toastFn = null;
function showToast(msg) { if (toastFn) toastFn(msg); }

// ============================================================
// Color Palette Generator
// ============================================================
function hslToHex(h, s, l) {
  s /= 100; l /= 100;
  const a = s * Math.min(l, 1 - l);
  const f = n => {
    const k = (n + h / 30) % 12;
    return Math.round(255 * (l - a * Math.max(Math.min(k - 3, 9 - k, 1), -1)));
  };
  return `#${[f(0), f(8), f(4)].map(v => v.toString(16).padStart(2, '0')).join('')}`;
}

function generatePalette() {
  const baseHue = Math.random() * 360;
  const schemes = [
    () => [0, 30, 60, 90, 120].map(d => hslToHex((baseHue + d) % 360, 65, 58)),
    () => [0, 0, 0, 0, 0].map((_, i) => hslToHex(baseHue, 40 + i * 12, 65 - i * 8)),
    () => [0, 180, 30, 210, 60].map(d => hslToHex((baseHue + d) % 360, 60, 55)),
    () => [0, 120, 240, 30, 270].map(d => hslToHex((baseHue + d) % 360, 60, 55)),
    () => [0, 150, 210, 30, 60].map(d => hslToHex((baseHue + d) % 360, 62, 56)),
  ];
  return schemes[Math.floor(Math.random() * schemes.length)]();
}

function ColorPalette() {
  const [locked, setLocked] = useState([false, false, false, false, false]);
  const [colors, setColors] = useState(() => generatePalette());

  function refresh() {
    setLocked(prev => [...prev]);
    setColors(prev => {
      const fresh = generatePalette();
      return prev.map((c, i) => locked[i] ? c : fresh[i]);
    });
  }

  function toggleLock(i) {
    setLocked(prev => { const n = [...prev]; n[i] = !n[i]; return n; });
  }

  function copyAll() {
    navigator.clipboard.writeText(colors.join('\n'));
    showToast('已复制全部色值！');
  }

  return (
    <div className="tool-panel">
      <h3 className="tool-title">🎨 调色板生成器</h3>
      <p className="tool-desc">随机生成和谐配色方案，点击锁定喜欢的颜色再刷新</p>
      <div className="palette-row">
        {colors.map((c, i) => (
          <div key={i} className="palette-swatch"
            style={{ backgroundColor: c }}
            onClick={() => { navigator.clipboard.writeText(c); showToast(`已复制 ${c}`); }}>
            <span className="swatch-hex">{c}</span>
            <button
              className={`lock-btn ${locked[i] ? 'locked' : ''}`}
              onClick={(e) => { e.stopPropagation(); toggleLock(i); }}>
              {locked[i] ? '🔒' : '🔓'}
            </button>
          </div>
        ))}
      </div>
      <div className="tool-actions">
        <button className="btn-primary" onClick={refresh}>🎲 随机生成</button>
        <button className="btn-secondary" onClick={copyAll}>📋 复制全部</button>
      </div>
    </div>
  );
}

// ============================================================
// Password Generator
// ============================================================
function PasswordGenerator() {
  const [length, setLength] = useState(16);
  const [options, setOptions] = useState({
    uppercase: true, lowercase: true, numbers: true, symbols: true,
  });
  const [password, setPassword] = useState('');
  const [strength, setStrength] = useState(0);

  function generate() {
    const chars = {
      uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ',
      lowercase: 'abcdefghijklmnopqrstuvwxyz',
      numbers: '0123456789',
      symbols: '!@#$%^&*()_+-=[]{}|;:,.<>?',
    };
    let pool = Object.entries(options).filter(([, v]) => v).map(([k]) => chars[k]).join('');
    if (!pool) { setPassword('请至少选择一种字符类型'); return; }
    let result = '';
    const rand = new Uint32Array(length);
    crypto.getRandomValues(rand);
    for (let i = 0; i < length; i++) result += pool[rand[i] % pool.length];
    setPassword(result);
    let s = 0;
    if (length >= 12) s++; if (length >= 20) s++;
    if (options.uppercase) s++; if (options.lowercase) s++;
    if (options.numbers) s++; if (options.symbols) s++;
    setStrength(Math.min(4, s));
  }

  function toggle(k) { setOptions(o => ({ ...o, [k]: !o[k] })); }

  const labels = { uppercase: '大写 A-Z', lowercase: '小写 a-z', numbers: '数字 0-9', symbols: '符号 !@#' };

  return (
    <div className="tool-panel">
      <h3 className="tool-title">🔐 密码生成器</h3>
      <p className="tool-desc">使用 crypto.getRandomValues 生成高强度随机密码</p>
      <div className="password-display" onClick={() => {
        if (password) { navigator.clipboard.writeText(password); showToast('密码已复制！'); }
      }}>
        <span className={password ? '' : 'placeholder'}>{password || '点击生成密码'}</span>
        {password && <span className="copy-hint">点击复制</span>}
      </div>
      {password && (
        <div className="strength-bar">
          <div className={`strength-fill s${strength}`} style={{ width: `${(strength / 4) * 100}%` }} />
          <span className="strength-label">{['弱', '一般', '强', '很强', '超强'][strength]}</span>
        </div>
      )}
      <div className="options-row">
        <label>长度: <input type="range" min="6" max="32" value={length}
          onChange={e => setLength(+e.target.value)} /><span className="len-num">{length}</span></label>
      </div>
      <div className="options-row checkboxes">
        {Object.entries(options).map(([k, v]) => (
          <label key={k} className="check-label">
            <input type="checkbox" checked={v} onChange={() => toggle(k)} />
            {labels[k]}
          </label>
        ))}
      </div>
      <div className="tool-actions">
        <button className="btn-primary" onClick={generate}>🎲 生成密码</button>
      </div>
    </div>
  );
}

// ============================================================
// Markdown Previewer
// ============================================================
const DEMO_MD = `# 欢迎使用 Markdown 预览

## 功能演示

**加粗文字** 和 *斜体文字*

- 列表项 1
- 列表项 2
- 列表项 3

\`\`\`javascript
console.log('Hello, World!');
\`\`\`

> 这是一段引用文字

[链接示例](https://github.com)

Enjoy! ✨`;

function MarkdownPreview() {
  const [text, setText] = useState(DEMO_MD);
  const html = marked.parse(text, { breaks: true });

  return (
    <div className="tool-panel">
      <h3 className="tool-title">📝 Markdown 预览器</h3>
      <p className="tool-desc">实时预览 Markdown 渲染效果，支持 GFM 语法</p>
      <div className="md-container">
        <textarea
          className="md-input"
          value={text}
          onChange={e => setText(e.target.value)}
          placeholder="在这里输入 Markdown..."
        />
        <div
          className="md-preview"
          dangerouslySetInnerHTML={{ __html: html }}
        />
      </div>
    </div>
  );
}

// ============================================================
// App
// ============================================================
const TOOLS = [
  { id: 'palette', name: '调色板', icon: '🎨', component: ColorPalette },
  { id: 'password', name: '密码生成', icon: '🔐', component: PasswordGenerator },
  { id: 'markdown', name: 'Markdown', icon: '📝', component: MarkdownPreview },
];

export default function App() {
  const [active, setActive] = useState('palette');
  const [toast, setToast] = useState('');
  const timerRef = useRef(null);

  useEffect(() => {
    toastFn = (msg) => {
      setToast(msg);
      clearTimeout(timerRef.current);
      timerRef.current = setTimeout(() => setToast(''), 1800);
    };
    return () => clearTimeout(timerRef.current);
  }, []);

  const ActiveTool = TOOLS.find(t => t.id === active)?.component;

  return (
    <div className="app">
      <header className="app-header">
        <h1>⚛️ React Artifact</h1>
        <p className="subtitle">交互式 Web 工具集 · AI 辅助开发</p>
      </header>

      <nav className="tool-nav">
        {TOOLS.map(t => (
          <button
            key={t.id}
            className={`nav-btn ${active === t.id ? 'active' : ''}`}
            onClick={() => setActive(t.id)}>
            <span className="nav-icon">{t.icon}</span>
            <span className="nav-label">{t.name}</span>
          </button>
        ))}
      </nav>

      <main className="tool-area">
        {ActiveTool && <ActiveTool />}
      </main>

      <footer className="app-footer">
        Built with React + Vite · <a href="https://github.com/88xwyqb/react-artifact" target="_blank" rel="noopener">GitHub</a>
      </footer>

      {toast && <div className="toast">{toast}</div>}
    </div>
  );
}
