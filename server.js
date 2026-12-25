#!/usr/bin/env node
'use strict';

/*
 * 简历编辑器本地服务
 * - 提供页面：http://127.0.0.1:8765/
 * - 提供 OCR：POST /api/ocr，调用 Windows 自带离线 OCR（PowerShell 脚本）
 * - 不依赖任何 npm 包；图片只写入系统临时目录，识别完立即删除。
 */

const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawn } = require('child_process');

const ROOT = __dirname;
const HOST = '127.0.0.1';
const PORT = Number(process.env.PORT) || 8765;
const HTML_FILE = path.join(ROOT, '简历模板.html');
const OCR_SCRIPT = path.join(ROOT, 'ocr-windows.ps1');
const MAX_BODY = 30 * 1024 * 1024;
const OPEN_BROWSER = process.argv.includes('--open');

function corsHeaders() {
  return {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET,POST,OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Max-Age': '86400'
  };
}

function sendJson(res, status, payload) {
  const body = Buffer.from(JSON.stringify(payload), 'utf8');
  res.writeHead(status, {
    ...corsHeaders(),
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': body.length,
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function readJsonBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let size = 0;
    req.on('data', chunk => {
      size += chunk.length;
      if (size > MAX_BODY) {
        reject(Object.assign(new Error('图片太大，请裁剪到 A4 页面后再试。'), { status: 413 }));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        parseJson(Buffer.concat(chunks).toString('utf8'), resolve, reject);
      } catch (e) {
        reject(Object.assign(new Error('请求格式不正确。'), { status: 400 }));
      }
    });
    req.on('error', reject);
  });
}

function parseJson(text, resolve, reject) {
  try {
    resolve(JSON.parse(text));
  } catch (e) {
    reject(Object.assign(new Error('请求格式不正确。'), { status: 400 }));
  }
}

function runPowerShellOcr(inputPath, outputPath) {
  return new Promise((resolve, reject) => {
    if (process.platform !== 'win32') {
      reject(new Error('截图文字识别目前使用 Windows 自带 OCR，请在 Windows 上运行。图片仍然可以仅用于版式分析。'));
      return;
    }
    const psExe = path.join(process.env.SystemRoot || 'C:\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');
    if (!fs.existsSync(psExe)) {
      reject(new Error('找不到 Windows PowerShell，无法调用系统 OCR。'));
      return;
    }
    // 用 stdio:'ignore' 而不是管道：脚本把结果写入文件，避免任何编码/管道问题。
    // （在受限的沙箱里，通过管道捕获子进程输出会被禁止。）
    let child;
    try {
      child = spawn(
        psExe,
        ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-File', OCR_SCRIPT, '-Path', inputPath, '-Out', outputPath],
        { timeout: 60000, windowsHide: true, stdio: 'ignore' }
      );
    } catch (e) {
      reject(new Error(`无法启动系统 OCR：${e.message}`));
      return;
    }
    child.on('error', err => {
      reject(new Error(err.code === 'ENOENT' ? '找不到 Windows PowerShell，无法调用系统 OCR。' : `无法启动系统 OCR：${err.message}`));
    });
    // 脚本会把可读的错误信息写进 outputPath；退出码非零时由调用方读取。
    child.on('exit', () => resolve(null));
  });
}

async function handleOcr(req, res) {
  let body;
  try {
    body = await readJsonBody(req);
  } catch (e) {
    sendJson(res, e.status || 400, { ok: false, error: e.message });
    return;
  }

  const raw = typeof body.image === 'string' ? body.image : '';
  const match = raw.match(/^data:image\/(png|jpeg|jpg);base64,(.+)$/s);
  if (!match) {
    sendJson(res, 400, {
      ok: false,
      error: '请提交 PNG 或 JPEG 图片。'
    });
    return;
  }

  const ext = match[1] === 'png' ? 'png' : 'jpg';
  const id = crypto.randomUUID();
  const inputPath = path.join(os.tmpdir(), `resume-shot-${id}.${ext}`);
  const outputPath = path.join(os.tmpdir(), `resume-shot-${id}.json`);

  try {
    fs.writeFileSync(inputPath, Buffer.from(match[2], 'base64'));
    if (!fs.existsSync(OCR_SCRIPT)) {
      throw new Error('找不到 ocr-windows.ps1，请确认文件完整性。');
    }

    const psError = await runPowerShellOcr(inputPath, outputPath);
    if (!fs.existsSync(outputPath)) {
      throw new Error(psError ? `OCR 调用失败：${psError.message}` : 'OCR 没有返回结果。');
    }

    const text = fs.readFileSync(outputPath, 'utf8').replace(/^\uFEFF/, '').trim();
    let result;
    try {
      result = JSON.parse(text);
    } catch (e) {
      throw new Error('OCR 返回的结果无法解析。');
    }

    if (!result.ok) {
      throw new Error(result.error || 'OCR 识别失败。');
    }

    const picW = result.width || 1;
    const picH = result.height || 1;
    const lines = (result.lines || [])
      .map(line => ({
        text: String(line.text || '').trim(),
        x: line.x / picW,
        y: line.y / picH,
        w: line.w / picW,
        h: line.h / picH
      }))
      .filter(line => line.text && line.w > 0 && line.h > 0);

    sendJson(res, 200, {
      ok: true,
      engine: result.engine || 'windows-ocr',
      language: result.language || '',
      width: picW,
      height: picH,
      lines
    });
  } catch (e) {
    sendJson(res, 500, { ok: false, error: e.message || 'OCR 识别失败。' });
  } finally {
    // 临时图片与识别结果不保留。
    setTimeout(() => {
      fs.rm(inputPath, { force: true }, () => {});
      fs.rm(outputPath, { force: true }, () => {});
    }, 1000);
  }
}

function servePage(res) {
  fs.readFile(HTML_FILE, (err, buffer) => {
    if (err) {
      res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('找不到 简历模板.html，请确认文件完整性。');
      return;
    }
    res.writeHead(200, {
      ...corsHeaders(),
      'Content-Type': 'text/html; charset=utf-8',
      'Content-Length': buffer.length,
      'Cache-Control': 'no-store'
    });
    res.end(buffer);
  });
}

const server = http.createServer((req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || HOST}`);
  const pathname = url.pathname;

  if (req.method === 'OPTIONS') {
    res.writeHead(204, corsHeaders());
    res.end();
    return;
  }

  if (req.method === 'GET' && (pathname === '/' || pathname === '/index.html' || decodeURIComponent(pathname) === '/简历模板.html')) {
    servePage(res);
    return;
  }

  if (req.method === 'GET' && pathname === '/api/health') {
    sendJson(res, 200, {
      ok: true,
      platform: process.platform,
      ocr: process.platform === 'win32',
      engine: process.platform === 'win32' ? 'windows-ocr' : 'none'
    });
    return;
  }

  if (req.method === 'POST' && pathname === '/api/ocr') {
    handleOcr(req, res);
    return;
  }

  sendJson(res, 404, { ok: false, error: 'Not found' });
});

server.on('error', err => {
  if (err.code === 'EADDRINUSE') {
    console.error(`端口 ${PORT} 已被占用：可能已有一个简历编辑器服务在运行。`);
    console.error(`请直接打开 http://${HOST}:${PORT}/ ，或关闭占用该端口的程序后重试。`);
  } else {
    console.error('服务启动失败：', err.message);
  }
  process.exit(1);
});

server.listen(PORT, HOST, () => {
  const url = `http://${HOST}:${PORT}/`;
  console.log('');
  console.log('  简历编辑器已启动');
  console.log(`  打开：${url}`);
  console.log('  截图识别：Windows 本地 OCR（图片不会上传）');
  console.log('  关闭此窗口或按 Ctrl+C 可停止服务。');
  console.log('');
  if (OPEN_BROWSER) {
    const platform = process.platform;
    try {
      if (platform === 'win32') {
        spawn('cmd', ['/c', 'start', '', url], { windowsHide: true, stdio: 'ignore' });
      } else if (platform === 'darwin') {
        spawn('open', [url], { stdio: 'ignore' });
      } else {
        spawn('xdg-open', [url], { stdio: 'ignore' });
      }
    } catch (e) {
      // 浏览器无法自动打开时，用户仍可手动复制地址。
    }
  }
});
