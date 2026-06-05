#!/usr/bin/env node
// 架构红线检查（arch-lint）。纯 Node fs/path，无依赖。
// 三个 guard（详见 docs/ai-collab-rules.md 红线 1 / 2 / 5）：
//   P0   server/src       禁止裸 JSON.stringify 喂 hash（白名单 schema-hash.ts）
//   P1-b miniapp/src       业务层禁直连 uni.request（白名单 request.ts）
//   P1-c apply/page-scope  apply 不打 track('view') / 'click_apply'（剥注释后匹配）
// 有违规 → 打印 文件:行 + 命中内容，exit 1；全过 exit 0。

import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

const ROOT = process.cwd()

// 全局排除（任一路径段命中即跳过）：spike/ 整目录排除（自带 node_modules），
// admin/ 暂缓。注意 miniapp/src/page-scope-uniapp 是生产代码、不含 "spike" 段，不会被排。
const EXCLUDED_SEGMENTS = new Set(['node_modules', 'dist', 'build', '.git', 'spike', 'admin'])

function toPosix(p) {
  return p.split(sep).join('/')
}

// 递归收集文件，按扩展名过滤，应用全局排除
function collect(dir, exts) {
  const out = []
  if (!existsSync(dir)) return out
  for (const name of readdirSync(dir)) {
    const full = join(dir, name)
    let st
    try {
      st = statSync(full)
    } catch {
      continue
    }
    if (st.isDirectory()) {
      if (EXCLUDED_SEGMENTS.has(name)) continue
      out.push(...collect(full, exts))
    } else if (exts.some((e) => name.endsWith(e))) {
      out.push(full)
    }
  }
  return out
}

// 字符串感知的注释剥离：保留字符串字面量内容，去掉 // 行注释、/* */ 块注释、
// <!-- --> HTML 注释（vue 模板）。剥除时保留换行，行号不偏移。
function stripComments(src) {
  // HTML 注释：只留换行
  src = src.replace(/<!--[\s\S]*?-->/g, (m) => m.replace(/[^\n]/g, ''))
  let out = ''
  let state = 'code' // code | line | block | sq | dq | tpl
  let i = 0
  const n = src.length
  while (i < n) {
    const c = src[i]
    const c2 = src[i + 1]
    if (state === 'code') {
      if (c === '/' && c2 === '/') { state = 'line'; i += 2; continue }
      if (c === '/' && c2 === '*') { state = 'block'; i += 2; continue }
      if (c === "'") { state = 'sq'; out += c; i++; continue }
      if (c === '"') { state = 'dq'; out += c; i++; continue }
      if (c === '`') { state = 'tpl'; out += c; i++; continue }
      out += c; i++; continue
    }
    if (state === 'line') {
      if (c === '\n') { state = 'code'; out += c }
      i++; continue
    }
    if (state === 'block') {
      if (c === '*' && c2 === '/') { state = 'code'; i += 2; continue }
      if (c === '\n') out += c
      i++; continue
    }
    // string states：原样保留，处理转义，遇到对应引号结束
    const close = state === 'sq' ? "'" : state === 'dq' ? '"' : '`'
    out += c
    if (c === '\\' && i + 1 < n) { out += src[i + 1]; i += 2; continue }
    if (c === close) state = 'code'
    i++
  }
  return out
}

const violations = []

function report(file, lineNo, content) {
  violations.push(`${toPosix(relative(ROOT, file))}:${lineNo}  ${content.trim()}`)
}

// 逐行扫描（不剥注释）
function scanRaw(files, regex, whitelist) {
  const wl = new Set(whitelist.map((w) => toPosix(w)))
  for (const file of files) {
    if (wl.has(toPosix(relative(ROOT, file)))) continue
    const lines = readFileSync(file, 'utf8').split('\n')
    lines.forEach((line, idx) => {
      if (regex.test(line)) report(file, idx + 1, line)
    })
  }
}

// 剥注释后逐行扫描
function scanStripped(files, regexes) {
  for (const file of files) {
    const lines = stripComments(readFileSync(file, 'utf8')).split('\n')
    lines.forEach((line, idx) => {
      for (const regex of regexes) {
        if (regex.test(line)) report(file, idx + 1, line)
      }
    })
  }
}

// ---- P0: server/src 禁裸 JSON.stringify 喂 hash ----
scanRaw(
  collect(join(ROOT, 'server', 'src'), ['.ts']),
  /\.update\(\s*JSON\.stringify/,
  ['server/src/common/schema-hash.ts'],
)

// ---- P1-b: miniapp/src 业务层禁直连 uni.request ----
scanRaw(
  collect(join(ROOT, 'miniapp', 'src'), ['.ts', '.vue']),
  /uni\.request/,
  ['miniapp/src/utils/request.ts'],
)

// ---- P1-c: apply / page-scope 禁打 view / click_apply（剥注释后） ----
scanStripped(
  [
    ...collect(join(ROOT, 'miniapp', 'src', 'pages', 'apply'), ['.ts', '.vue']),
    ...collect(join(ROOT, 'miniapp', 'src', 'page-scope-uniapp'), ['.ts', '.vue']),
  ],
  [/track\(\s*['"]view['"]/, /track\(\s*['"]click_apply['"]/],
)

if (violations.length > 0) {
  console.error('arch-lint: 发现架构红线违规：\n')
  for (const v of violations) console.error('  ' + v)
  console.error(`\n共 ${violations.length} 处。详见 docs/ai-collab-rules.md`)
  process.exit(1)
}

console.log('arch-lint: 全部通过（P0 / P1-b / P1-c）')
process.exit(0)
