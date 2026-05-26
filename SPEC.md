# Activity Config Miniapp v0.1 Enhanced

> 配置驱动的小程序活动页系统：带 schema 快照与活动漏斗分析的轻量闭环

**文档版本**：v3 final（Claude Code 落地版）
**目标读者**：Claude Code（执行者）
**关联文档**：本文档是单一信源，无外部依赖

---

## 阅读说明（给 Claude Code）

这份文档是项目的完整规格。请按以下方式使用：

1. **首次读取**：完整通读一次，建立全局认知
2. **执行前**：每次开始一个新任务，回到本文档对应章节确认约束
3. **决策冲突**：以本文档为准。如果某条约束与你的"工程直觉"冲突，**停下来询问用户**，不要自行决定
4. **范围扩张诱惑**：本项目有明确的"不做"清单（§19）。遇到"顺手做一下"的想法，**先停下来对照清单，再询问用户**
5. **文档同步义务**：完成任何带决策性质的实现时，**同步更新 `docs/decisions.md` 对应条目**，不允许后补
6. **§20 是硬约束**：所有规则中优先级最高，违反任何一条都视为执行错误

---

## 第一部分：项目定位

### 1.1 是什么

本项目是一个**配置驱动的小程序活动页系统**，验证「**后台配置 → 小程序动态渲染 → 用户报名 → 数据回流 → 行为漏斗**」的完整前端业务闭环。

### 1.2 三个核心论点

v0.1 Enhanced 在基础闭环之上回答三个真实业务问题：

1. **业务层**：活动页为什么适合配置驱动？
2. **数据层**：活动 schema 会变，历史报名数据如何保持可解释？
3. **分析层**：埋点如何从"记录日志"升级为"业务漏斗"？

并在工程实践层面，将自研的 `vue-page-scope` 作为页面级状态容器接入项目，验证其在 Vue3 后台与 uni-app 小程序两个运行时下的适用性。

**项目主叙事是业务闭环，vue-page-scope 是工程实践底层的加分项，不是主菜。**

### 1.3 为什么是配置驱动（README 业务论述）

活动页是典型的「高频变化、低代码复杂度、强运营驱动」场景：

- 每个活动结构相似（标题、说明、报名表单、提交）
- 但每个活动的字段、文案、状态都要改
- 上线节奏是周级甚至天级
- 小程序发版受审核周期影响（1-3 天），不能用代码发版承载活动迭代

配置驱动的本质是把"变化的部分"从代码里抽出来放到配置里，让运营自助、让前端只维护渲染引擎。这是中大厂活动中台、增长团队的标准做法。

---

## 第二部分：技术栈与目录结构

### 2.1 技术栈

**后台 admin**
- Vue3 + Vite + TypeScript
- Element Plus
- `vue-page-scope`（三个核心页面）
- Axios
- **不引入 Pinia**（v0.1 无跨页面共享态）

**小程序 miniapp**
- uni-app + Vue3 + TypeScript（微信小程序端优先）
- `vue-page-scope` + uni-app adapter（apply 页，spike 通过后）

**服务端 server**
- Node.js + NestJS + Prisma + SQLite

### 2.2 项目目录结构

```
activity-config-miniapp/
├── admin/
│   └── src/
│       ├── pages/
│       │   ├── activity-list/
│       │   ├── activity-edit/
│       │   ├── applications/
│       │   └── funnel/
│       ├── scopes/
│       │   ├── activity-edit.scope.ts
│       │   ├── applications.scope.ts
│       │   └── funnel.scope.ts
│       ├── components/
│       ├── api/
│       └── types/
│
├── miniapp/
│   └── src/
│       ├── pages/
│       │   ├── index/           # 活动首页（不用 page-scope）
│       │   └── apply/           # 报名表单（用 page-scope）
│       ├── scopes/
│       │   └── apply.scope.ts
│       ├── page-scope-uniapp/   # adapter，workspace 内部包，不发 npm
│       │   ├── index.ts
│       │   ├── bridge.ts
│       │   └── lifecycle.ts
│       ├── components/
│       │   └── DynamicForm/
│       │       ├── index.vue
│       │       └── renderers/
│       │           ├── InputRenderer.vue
│       │           ├── PhoneRenderer.vue
│       │           ├── SelectRenderer.vue
│       │           └── TextareaRenderer.vue
│       └── utils/
│           ├── request.ts
│           ├── track.ts
│           └── userId.ts
│
├── server/
│   ├── src/
│   │   ├── activity/
│   │   ├── application/
│   │   ├── track/
│   │   └── common/
│   │       └── schema-validator.ts
│   └── prisma/
│       └── schema.prisma
│
├── docs/
│   ├── schema.md            # schema 协议定义
│   ├── decisions.md         # 关键技术决策记录（11 条）
│   └── spike-uniapp.md      # vue-page-scope 在小程序端的 spike 验证记录
│
└── README.md
```

**目录结构硬约束**：
- 不抽 `shared` 目录。三端类型独立维护，schema 协议见 `docs/schema.md`
- `miniapp/src/page-scope-uniapp/` 作为 workspace 内部包，**不发 npm，不独立成包**

---

## 第三部分：核心 Schema 与数据库

### 3.1 核心 Schema（TypeScript 定义）

```typescript
export type ActivityStatus = 'draft' | 'online' | 'offline'

export type ActivityFieldType = 'input' | 'phone' | 'select' | 'textarea'

export interface ActivityField {
  key: string
  label: string
  type: ActivityFieldType
  required: boolean
  placeholder?: string
  options?: string[]  // 仅 select 使用
}

export interface ActivityConfig {
  id: string
  title: string
  subtitle?: string
  coverImage?: string
  status: ActivityStatus
  buttonText: string
  fields: ActivityField[]
  createdAt: string
  updatedAt: string
}
```

### 3.2 数据库设计

**activities 表**
```
id              主键（UUID 或 cuid）
title           string
subtitle        string?
coverImage      string?
status          'draft' | 'online' | 'offline'
buttonText      string
fieldsJson      string（当前 schema 的 JSON）
createdAt       datetime
updatedAt       datetime
```

**不维护 `schemaVersion` 字段**。

**applications 表**
```
id                  主键
activityId          关联活动
mockUserId          string
formDataJson        string（用户提交数据）
fieldsSnapshotJson  string（提交时的 schema 完整快照）
schemaHash          string（快照 hash，16 字符）
createdAt           datetime
```

**核心约束**：报名记录页**永远用 `fieldsSnapshotJson` 渲染**，不查 activity 当前 schema。

**track_events 表**
```
id              主键
activityId      string
mockUserId      string
eventType       'view' | 'click_apply' | 'submit_success' | 'submit_failed'
payloadJson     string?（失败事件记录 reason）
createdAt       datetime
```

### 3.3 schemaHash 计算规则（硬约束）

**严禁直接 `JSON.stringify(fields)` 后 hash**。必须使用 stable stringify：

```typescript
import { createHash } from 'crypto'

function normalizeField(field: ActivityField): object {
  // 1. field 对象内部 key 按字典序排序
  const sortedKeys = Object.keys(field).sort()
  const normalized: Record<string, any> = {}

  for (const key of sortedKeys) {
    const value = (field as any)[key]

    // 2. undefined / null 字段省略
    if (value === undefined || value === null) continue

    // 3. options 数组保留原序（语义重要：下拉选项顺序运营关心）
    if (key === 'options' && Array.isArray(value)) {
      normalized[key] = [...value]
      continue
    }

    normalized[key] = value
  }

  return normalized
}

function stableStringify(fields: ActivityField[]): string {
  return JSON.stringify(
    fields.map(normalizeField)  // fields 数组保留原始配置顺序（不排序）
  )
}

export function computeSchemaHash(fields: ActivityField[]): string {
  return createHash('sha256')
    .update(stableStringify(fields))
    .digest('hex')
    .slice(0, 16)
}
```

**规则四要素**：
| 维度 | 处理方式 | 理由 |
|---|---|---|
| fields 数组顺序 | **保留原序** | 字段渲染顺序是运营配置的一部分，调整顺序应视为 schema 变更 |
| field 对象内键顺序 | 字典序排序 | 同一 field 不应因书写顺序差异产生不同 hash |
| options 数组顺序 | **保留原序** | 下拉选项顺序运营会关心（默认选中、排序意图） |
| 空值字段 | 省略 | `placeholder: undefined` 与不存在 `placeholder` 等价 |

**反例验证**（实现后必须通过）：

```typescript
// 同一 hash ✅
hash([{ key: 'name', label: '姓名', type: 'input', required: true }])
  === hash([{ label: '姓名', required: true, type: 'input', key: 'name' }])

// 不同 hash ✅
hash([nameField, phoneField, cityField])
  !== hash([phoneField, nameField, cityField])

// 不同 hash ✅
hash([{ ...selectField, options: ['北京', '上海'] }])
  !== hash([{ ...selectField, options: ['上海', '北京'] }])
```

---

## 第四部分：接口设计

### 4.1 后台接口

```
GET    /api/admin/activities                       活动列表
POST   /api/admin/activities                       创建活动
PUT    /api/admin/activities/:id                   更新活动
GET    /api/admin/activities/:id/applications      报名记录（分页 limit=50）
GET    /api/admin/activities/:id/tracks            埋点列表（分页 limit=50）
GET    /api/admin/activities/:id/funnel            漏斗聚合数据
```

### 4.2 漏斗接口

**返回结构**：
```typescript
{
  viewUV: number,
  clickApplyUV: number,
  submitSuccessUV: number,
  submitFailedUV: number,
  clickRate: number,        // 0–1
  submitRate: number,       // 0–1
  failRate: number,         // 0–1
  failureReasons: Array<{
    reason: string,
    count: number
  }>
}
```

**UV 去重规则（硬约束）**：

```sql
-- 每个 eventType 单独 COUNT DISTINCT
SELECT COUNT(DISTINCT mockUserId)
FROM track_events
WHERE activityId = ? AND eventType = ?

-- 去重键：activityId + mockUserId + eventType
-- 不允许加入 createdAt / payload 等额外维度参与去重
```

**转化率计算**：
```typescript
clickRate  = clickApplyUV    / Math.max(viewUV, 1)
submitRate = submitSuccessUV / Math.max(clickApplyUV, 1)
failRate   = submitFailedUV  / Math.max(clickApplyUV, 1)
```

**失败原因分布**：从 `track_events.payloadJson` 中解析 `reason` 字段，按 `reason` 分组 count，取 Top 5。

### 4.3 小程序接口

```
GET    /api/activity/:id           获取活动详情
POST   /api/activity/:id/apply     提交报名
POST   /api/track                  上报埋点
```

**`GET /api/activity/:id` 访问控制**：
- `status = online` → 正常返回
- `status = offline` → 返回数据，前端显示"已结束"
- `status = draft` → **直接 404**（避免草稿被外部探测）

**`POST /api/activity/:id/apply` 服务端逻辑**：
1. 读取活动当前 `fieldsJson`
2. 对 `formData` 做 `required` 与 `type` 校验
3. 校验失败返回 400，错误体携带具体 `reason` 字段
4. 校验通过后，将**当前 `fieldsJson` 与其 `schemaHash` 一并写入 applications**

**`POST /api/track` 请求体**：
```typescript
{
  activityId: string
  mockUserId: string
  eventType: 'view' | 'click_apply' | 'submit_success' | 'submit_failed'
  payload?: Record<string, any>  // 失败事件需含 reason 字段
}
```

---

## 第五部分：基础设施

### 5.1 activityId 传参（小程序）

- 小程序通过 query 参数进入：`/pages/index/index?activityId=xxx`
- 模拟扫码场景。README 中说明"真实场景由小程序码携带"

### 5.2 mockUserId 持久化（小程序）

封装 `miniapp/src/utils/userId.ts`：

```typescript
const KEY = 'mock_user_id'

export function getMockUserId(): string {
  let id = uni.getStorageSync(KEY)
  if (!id) {
    id = generateUUID()  // 自实现或用 uuid 库
    uni.setStorageSync(KEY, id)
  }
  return id
}
```

所有埋点与报名请求统一从此处取。

### 5.3 防重复提交（硬约束）

**v0.1 策略**：
- **前端**：报名按钮在请求进行中置 `:disabled="submitting"`，请求结束后恢复
- **服务端**：**不做幂等校验**（不引入 clientSubmitId，不加唯一约束）

理由：v0.1 防重复提交是 UX 问题不是数据完整性问题。服务端幂等是 v0.2 引入支付/审核流后的需求。

### 5.4 分页

`tracks` 与 `applications` 列表接口默认 `limit=50, offset=0`，支持 query 参数覆盖。

### 5.5 服务端 schema 二次校验

`server/src/common/schema-validator.ts` 实现独立的 schema 校验逻辑。`application` 模块在写入前调用。

**这是数据回流闭环的底座，不允许跳过**。

---

## 第六部分：vue-page-scope 接入

### 6.1 接入范围（B-lite 策略，硬约束）

| 模块 | 页面 | 是否用 page-scope |
|---|---|---|
| admin | activity-list | ❌ 普通 composable |
| admin | activity-edit | ✅ useActivityEditScope |
| admin | applications | ✅ useApplicationsScope |
| admin | funnel | ✅ useFunnelScope |
| admin | tracks | ❌ 作为 funnel tab 或复用 useFunnelScope，**不新增独立 scope** |
| miniapp | index | ❌ 普通 composable |
| miniapp | apply | ✅ useApplyScopeInMiniapp（spike 通过后） |

**禁止扩张**：不要为 activity-list / index / tracks 新增 scope，无论代码看起来多重复。

### 6.2 admin scope 设计

**`activity-edit.scope.ts`**
```typescript
{
  source: { activityId, schemaVersion },
  state: { form, fields, loading, saving, dirty, hasApplications },
  getters: { isEdit, canSave, fieldsChanged },
  actions: { loadActivity, addField, removeField, updateField, saveActivity },
  init() { /* loadDictOptions */ },
  enter() { /* this.loadActivity(this.$route.query.id) */ }
}
```

**`applications.scope.ts`**
```typescript
{
  source: { activityId, response },
  state: { loading, schemaGroups },
  getters: { groupedRecords },
  actions: { loadRecords, renderBySnapshot },
  enter() { /* this.loadRecords(this.$route.params.activityId) */ }
}
```

**`funnel.scope.ts`**
```typescript
{
  source: { activityId, response },
  state: { loading, eventList },
  getters: { clickRate, submitRate, failRate, failureReasonsTop },
  actions: { loadFunnel, loadEvents, refresh },
  enter() {
    this.loadFunnel()
    this.loadEvents()
    this.$setInterval(() => this.refresh(), 30000)
  }
}
```

### 6.3 miniapp apply scope 设计

**`apply.scope.ts`**
```typescript
{
  source: { activityId, activityConfig },
  state: { formData, submitting, errors },
  getters: { canSubmit, requiredMissing },
  actions: { loadActivity, validateField, submit },
  init() { /* register $on for child field events */ },
  enter() {
    this.loadActivity()
    track('view', { activityId: this.$source.activityId })
  }
}
```

### 6.4 page-scope-uniapp adapter

**职责（仅四件事）**：
1. 把 uni-app 页面参数包装成 `$route` 形态做 explicit injection
2. 把 `onLoad / onPageShow / onPageHide / onUnload` 映射到 scope 的 init/enter/leave/destroy
3. 守卫 `window` / `document` / `localStorage` 等浏览器 API
4. scope id 冲突检测

**生命周期映射约定**：
```
onLoad(query)   → init(routeParams)      一次性，注入路由
onPageShow      → enter()                每次可见
onPageHide      → leave() (暂停)          每次离开
onUnload        → destroy + scope.stop() 销毁
```

**enter 排队语义（硬约束）**：

```typescript
// adapter 内部维护 initState
type InitState = 'pending' | 'done'

// 实现要求：
// 1. scope 创建时 initState = 'pending'
// 2. onLoad 拿到 routeParams 后调用 scope.$initWithRoute(query)，完成后 initState = 'done'
// 3. onPageShow 触发时：
//    - initState === 'done' → 立即执行 scope.enter()
//    - initState === 'pending' → enter 排入等待队列，待 init 完成后 flush
// 4. 同一次可见周期内 enter 只触发一次
```

**adapter API 形态（硬约束）**：

```typescript
// ❌ 错误：setup 阶段 pageQuery 还拿不到
const scope = useApplyScopeInMiniapp({ query: pageQuery })

// ✅ 正确：adapter 内部托管 onLoad
const scope = useApplyScopeInMiniapp()
// adapter 内部已经做了：
//   onLoad((query) => scope.$initWithRoute(query))
//   onPageShow(() => scope.$enter())
//   onPageHide(() => scope.$leave())
//   onUnload(() => scope.$destroy())
```

外部代码**不得手动注册** `onLoad` / `onPageShow` / `onPageHide` / `onUnload`。

### 6.5 Scope 复用策略（硬约束）

**复用键**：`scopeId + routeSignature`

```typescript
function makeRouteSignature(query: Record<string, string>): string {
  // query 按 key 字典序拼接
  return Object.keys(query)
    .sort()
    .map(k => `${k}=${query[k]}`)
    .join('&')
}
```

**判定表**：

| 场景 | scopeId | routeSignature | 行为 |
|---|---|---|---|
| 首次创建 | apply | activityId=abc | 创建新 scope |
| 同页面同活动 push（未销毁） | apply | activityId=abc | **静默复用** |
| 同页面不同活动 push（未销毁） | apply | activityId=xyz | **销毁旧 scope，创建新 scope，dev 环境打印 error** |
| 同页面同活动 push（旧实例已销毁） | apply | activityId=abc | 创建新 scope |

**dev error 文案**：
```
[page-scope-uniapp] scope "apply" reuse conflict: route signature changed
from "activityId=abc" to "activityId=xyz". v0.1 singleton model cannot host
multiple route instances. Roadmap: keyed instance.
```

库层 `keyed instance` 列入 roadmap，v0.1 不实现。

---

## 第七部分：Spike 验证（第 0 步，必做闸门）

**所有 miniapp 端 page-scope 接入工作以此 spike 为前置闸门。Spike 不通过则启用回退方案，admin 端不受影响。**

### 7.1 Spike 检查清单（9 组 A–I）

#### A. 编译与加载
- [ ] miniapp 能 `import` vue-page-scope
- [ ] TypeScript 类型定义在 uni-app 项目中正常解析
- [ ] 包内 ESM/CJS exports 字段被正确选择
- [ ] dev 调试代码（如 `window.__VUE_PAGE_SCOPE__`）不触发小程序端报错
- [ ] **微信开发者工具预览 + 真机预览均不报编译错误**

#### B. 响应式核心
- [ ] `effectScope`、`reactive`、`computed`、`watch` 在小程序端正常运行
- [ ] state 顶层代理读写正常
- [ ] getter 通过 computed 实现，无需 `.value`
- [ ] watch 声明的 handler 能触发

#### C. Owner 模型与依赖注入
- [ ] setup 内 `useApplyScopeInMiniapp()` 能创建 scope 并 provide
- [ ] 子组件 `injectPageScope()` 能拿到 scope
- [ ] 同一 scope id 重复调用复用实例（不重复触发 init）

#### D. 生命周期映射（最关键）
- [ ] **`onLoad` 与 setup 的执行时序确认**（spike 第一优先级）
- [ ] `onLoad` 能拿到路由参数并喂给 `scope.$initWithRoute`
- [ ] `onPageShow` 能触发 `scope.enter`
- [ ] **`onPageShow` 早于 `onLoad` 触发的情况下，enter 能正确排队等待 init 完成**
- [ ] `onPageHide` 能触发 `scope.leave`（暂停语义，不销毁）
- [ ] `onUnload` 能触发 `scope.destroy + effectScope.stop`
- [ ] `onPageHide` 后 `$setInterval` 已清理或暂停
- [ ] hide 后再 show 时 scope 状态保持，enter 重新执行

#### E. 异步与销毁
- [ ] scope 销毁后异步回写不崩溃
- [ ] `effectScope.stop()` 实际触发，响应式订阅被释放
- [ ] 异步 action 返回的 `$loading` 自动归位

#### F. 浏览器 API 守卫
- [ ] 库内任何 `window` / `document` / `localStorage` 访问都有 `typeof xxx !== 'undefined'` 守卫
- [ ] devtools 挂载点在小程序端不触发

#### G. Scope ID 冲突
- [ ] 同一页面被 push 两次（如 `apply?id=1` → `apply?id=2`）的行为已知
- [ ] 不同 routeSignature 触发销毁旧 scope 重建新 scope 的逻辑生效
- [ ] dev 环境 error 文案正确打印

#### H. 页面跳转场景
- [ ] `navigateTo` 进入 apply 页时生命周期顺序符合预期
- [ ] `navigateBack` 离开 apply 页时触发 `onUnload`
- [ ] `redirectTo` / `reLaunch` 场景下 `onHide` / `onUnload` 行为已知

#### I. 请求中断与重复提交
- [ ] `onPageHide` 时正在进行的请求不会产生脏回写
- [ ] `onUnload` 后异步请求返回不会修改已销毁 scope
- [ ] submit 请求中重复点击不会产生重复报名（前端 disabled 验证）

### 7.2 Spike 产出物

**`docs/spike-uniapp.md` 必须包含**：

- spike 日期
- vue-page-scope 版本
- uni-app 版本
- 微信小程序基础库版本
- A–I 共 9 组检查清单逐项 ✅/⚠️/❌ 结果
- 每个 ⚠️/❌ 项的具体表现与处理方式
- 最终结论：**Pass** / **Level 1 Fallback** / **Level 2 Fallback**
- 发现的 vue-page-scope 库自身可改进点（可反哺到库的下个版本）

### 7.3 两级回退方案

**Level 1：库可用但适配不充分**
- adapter 仍接入，但仅覆盖跑通的能力子集
- 未通过项在 validation report 与 README 中如实标注
- apply 页正常使用 page-scope

**Level 2：库在小程序端不可用**
- miniapp 完全不引入 vue-page-scope
- 在 apply 页**手写一个微缩版"页面作用域 composable"**，用 `onLoad/onPageShow/onPageHide/onUnload` 实现 source/state/actions 归集
- admin 端不受影响

**回退表达模板**（写进 spike-uniapp.md 和 README）：
> "小程序端运行时存在生命周期与编译差异，v0.1 先将页面作用域模型以轻量 composable 方式落地，完整库适配进入后续版本。"

**禁止表达**："vue-page-scope 小程序端失败了"、"库不可用所以手写替代"等负面措辞。

---

## 第八部分：页面需求

### 8.1 后台页面

| 路径 | scope 使用 | 主要职责 |
|---|---|---|
| `/admin/activity-list` | 普通 composable | 活动列表、新建、编辑入口、报名/漏斗跳转 |
| `/admin/activity-edit/:id?` | useActivityEditScope | 基础信息 + 状态 + 按钮文案 + 字段配置（简单表单，不做拖拽） |
| `/admin/applications/:activityId` | useApplicationsScope | **表头按每行 fieldsSnapshotJson 渲染**；多 schemaHash 时分组展示，标注"当前 schema / 历史 schema #2" |
| `/admin/funnel/:activityId` | useFunnelScope | 四个数字 + 两个转化率 + 失败原因 Top 5 + 引导文案 |
| `/admin/tracks/:activityId` | 普通 composable 或 funnel tab | 事件流水（漏斗页之外的细节回答），**不新增 scope** |

### 8.2 小程序页面

| 路径 | scope 使用 | 主要职责 |
|---|---|---|
| `/pages/index/index` | 普通 composable | 从 query 取 activityId；按 status 渲染；上报 view 与 click_apply |
| `/pages/apply/apply` | useApplyScopeInMiniapp（spike 通过后） | DynamicForm 渲染；前端 required 校验；提交成功/失败上报埋点 |

### 8.3 DynamicForm 组件

**接口**：
```vue
<DynamicForm :schema="fields" v-model="formData" />
```

**内部 rendererMap**：
```typescript
const rendererMap = {
  input: InputRenderer,
  phone: PhoneRenderer,
  select: SelectRenderer,
  textarea: TextareaRenderer
}
```

**v0.1 范围**：
- 仅做 renderer 注册
- **不做完整的 editor registry / validator registry / 插件系统**
- README 中说明 v0.2 可扩展为三端 schema contract

---

## 第九部分：开发顺序

```
0. vue-page-scope uni-app spike 验证
   按 7.1 清单（A–I 九组）逐项验证
   产出 docs/spike-uniapp.md
   决定走 Pass / Level 1 / Level 2 哪条路径
   ⚠️ 闸门：未产出 spike-uniapp.md 之前，不允许在 miniapp 端引入 vue-page-scope

1. server schema
   - activities / applications / track_events
   - 含 fieldsSnapshotJson + schemaHash
   - schemaHash 使用 §3.3 的 stableStringify 规则

2. 活动 CRUD 接口
   - GET/POST/PUT /api/admin/activities
   - GET /api/activity/:id（含 status 访问控制）

3. 报名提交接口
   - POST /api/activity/:id/apply
   - 服务端基于当前 fieldsJson 二次校验
   - 写入时计算 schemaHash 并保存 fieldsSnapshotJson

4. 埋点上报接口
   - POST /api/track
   - 按 activityId + mockUserId + eventType 落表

5. miniapp 链路（拆分为 5.1–5.4，严格顺序执行）
   5.1 miniapp 首页读取活动配置
       - query 取 activityId
       - GET /api/activity/:id
       - 渲染标题、状态、按钮
       - view 埋点上报
   5.2 DynamicForm 组件
       - 用本地 mock schema 先跑通 rendererMap
       - input / phone / select / textarea 四个 renderer
   5.3 apply 页提交报名
       - 接真实接口
       - 前端 required 校验
       - submit_success / submit_failed 埋点上报
   5.4 根据 spike 结果接入 page-scope
       - Pass: useApplyScopeInMiniapp
       - Level 1: 部分接入
       - Level 2: 微缩 composable

6. admin 活动编辑页（useActivityEditScope）

7. admin 活动列表页（普通 composable）

8. admin 报名记录页（useApplicationsScope，按 snapshot 渲染）

9. 漏斗聚合接口
   - GET /api/admin/activities/:id/funnel
   - UV 按 activityId + mockUserId + eventType 去重
   - 失败原因 Top N

10. admin 漏斗页 + 埋点流水
    - useFunnelScope
    - 流水作为 tab 或独立页（不新增 scope）

11. 基础设施补丁
    - userId.ts / 防重复提交 / 分页

12. 文档
    - docs/schema.md
    - docs/decisions.md（11 条，每条三句话以内）
    - docs/spike-uniapp.md（已在第 0 步产出，此步完善）

13. README + 截图 + 架构图
```

---

## 第十部分：文档要求

### 10.1 docs/decisions.md（11 条，每条三句话以内）

每条结构：**是什么 / 为什么这么选 / 牺牲了什么**

1. **为什么报名数据绑定 schema 快照** — schema 会变，历史数据语义必须冻结。直接引用当前 schema 会让字段被改/删后失去解释能力。牺牲存储换取语义稳定。

2. **为什么用 schemaHash 而不是 schemaVersion** — 版本号需要维护"何时自增"规则，hash 天然是 schema identity。零维护成本。需要回滚再升级到版本号。

3. **为什么 draft 活动返回 404 而 offline 返回数据** — draft 是未发布草稿，外部不应感知存在；offline 是已结束活动，C 端需要展示"已结束"状态。语义不同，处理不同。

4. **为什么 phone 是独立 type 而不是 input + validation** — v0.1 字段类型少，扁平 type 更直观。v0.2 新增 email/idcard 时再演进为 type + validation 组合。当前不付预言税。

5. **为什么 v0.1 零 Pinia** — 当前无跨页面共享态，核心复杂度集中在页面级编排。引入 Pinia 是为不存在的需求买单。后续若出现真实全局态再引入，不预设反对立场。

6. **为什么埋点页拆成漏斗 + 流水两个视图** — 漏斗回答"哪里掉人"，流水回答"具体怎么掉"。一个视图无法同时承担两种问题。配合使用，分析效率更高。

7. **为什么服务端要做 schema 二次校验** — 不能只信任前端。"数据回流闭环"的可信度取决于服务端是否独立把关。前端校验是 UX，服务端校验是数据完整性。

8. **为什么 scope 复用键是 scopeId + routeSignature** — 路由参数变了等价于业务上下文变了，静默复用旧 scope 会让 source 错位。v0.1 在 adapter 层做销毁重建。库层 keyed instance 列入 roadmap。

9. **为什么小程序端 leave 是暂停不是销毁** — uni-app 的 `onPageHide` 是隐藏，`onUnload` 才是卸载。page-scope 原本的 leave/destroy 二分设计正好对齐这两个语义。库设计与运行时语义天然契合。

10. **为什么 schemaHash 需要 canonical stringify** — `JSON.stringify` 输出受键顺序影响。同一份语义 schema 因书写顺序不同会产生不同 hash，导致分组聚合失效。stable stringify 是 hash 稳定性的底线。

11. **为什么 v0.1 防重复提交只做前端禁用不做服务端幂等** — 这是 UX 问题不是数据完整性问题。前端按钮 disabled 覆盖 99% 用户场景。服务端幂等是 v0.2 引入支付/审核流后的需求。当下做幂等是过度设计。

### 10.2 docs/schema.md

包含：
- 核心类型定义（ActivityField / ActivityConfig 等）
- schema 协议版本约定
- 字段类型扩展规范
- 向后兼容规则（哪些变更产生新 hash，哪些是软变更）
- options 数组顺序的语义说明

### 10.3 docs/spike-uniapp.md

按 §7.2 要求产出，作为第 0 步的硬性交付物。

### 10.4 README 结构

```markdown
# Activity Config Miniapp
   一行业务定位

## 为什么做这个项目
   活动页业务场景的本质矛盾 + 配置驱动 + 小程序审核周期

## 三个核心论点
   1. 活动页为什么适合配置驱动
   2. 历史报名数据如何保持可解释（schema snapshot）
   3. 埋点如何升级为业务漏斗

## 技术栈
## 架构图
## 数据流说明
## 核心 schema
## 页面截图

## 本地启动方式

## v0.1 Enhanced 功能范围
## 不做什么
## v0.2 Roadmap

## 工程实践
   - 状态管理：vue-page-scope（admin 三个核心页面 + miniapp apply 页）
   - 为什么用页面级 scope 而非全局 store
   - uni-app adapter 设计与 spike 验证（链接到 docs/spike-uniapp.md）

## 关键决策
   链接到 docs/decisions.md

## 面试可讲点
```

**README 写作规则**：
- **不出现** "vue-page-scope 首次实战验证" / "跨运行时基建" 等过度包装字眼
- 工程实践章节如实陈述，业务标题保持原样
- 简历版描述压缩到 4 段以内（见 §11.2）

---

## 第十一部分：验收与简历

### 11.1 验收标准

**基础链路**
1. 启动 server / admin / miniapp
2. 创建活动，配置姓名、手机号、城市
3. 设置 online
4. 小程序通过 query 参数进入，渲染活动首页
5. 点击报名进入动态表单
6. 提交报名（含一次故意失败，验证 submit_failed）
7. 后台报名记录页能看到数据

**亮点链路（区别于普通 demo 的核心证据）**
8. 修改活动字段（删"城市"加"邮箱"），再提交一次报名
9. 后台报名记录页能看到两组数据，分别按各自 snapshot 渲染，互不串味
10. 后台漏斗页展示完整数据，含失败原因分布
11. docs/decisions.md 中能找到每一个设计选择的"为什么"

**工程实践链路**
12. admin 三个核心页面的 scope 在 Vue Devtools / `__VUE_PAGE_SCOPE__` 中可见
13. miniapp apply 页按 spike 结果接入（Pass → page-scope；L1 → 部分接入；L2 → 微缩 composable）
14. docs/spike-uniapp.md 完整记录验证过程与结论

**hash 稳定性验证**
15. 实现 schemaHash 计算后，§3.3 的三组反例验证必须全部通过

### 11.2 简历项目描述

```
Activity Config Miniapp｜配置驱动的小程序活动页系统

基于 Vue3 + uni-app + NestJS 实现后台配置驱动的小程序活动页系统，
支持活动 schema 配置、小程序动态表单渲染、报名提交与数据回流。

核心设计包括：报名数据绑定提交时的 fieldsSnapshotJson + schemaHash，
解决活动字段变更后的历史数据解释问题；行为埋点聚合为浏览、点击、
提交、失败漏斗，支持转化率与失败原因分析。

工程上使用自研 vue-page-scope 管理活动编辑、报名记录、漏斗分析等
复杂页面状态，并在 uni-app apply 页验证页面级 scope 与小程序生命
周期的适配方案。
```

四段，每段 1-3 句。

---

## 第十二部分：边界与硬约束

### 12.1 不做清单（§19，硬边界）

不做：
- 权限系统
- 真实登录（微信、手机号）
- 支付、优惠券、核销
- 拖拽装修器
- 复杂图表（漏斗用数字 + 百分比足够）
- 多租户
- 图片上传
- 预览模式
- "我的报名记录"页
- schema editor registry / validator registry / 插件系统
- 接口幂等（服务端 clientSubmitId）
- page-scope 库层 keyed instance
- page-scope-uniapp adapter 独立发包

**遇到"顺手做一下"的诱惑，停下来对照本清单，再询问用户**。

### 12.2 Claude Code 执行硬约束（§20，最高优先级）

```
1. 不允许扩大 v0.1 范围。
   见 §12.1 不做清单。遇到诱惑停下来询问，不要自行决定。

2. 第 0 步 spike 必须先做。
   未产出 docs/spike-uniapp.md 之前，不允许在 miniapp 端引入 vue-page-scope。

3. schemaHash 必须使用 stable stringify，规则如下：
   - fields 数组保留原始配置顺序（不排序）
   - field 对象内部 key 按字典序排序
   - options 数组保留原序
   - undefined / null 字段省略
   然后 sha256(stableStringify(fields)).slice(0, 16) 作为 hash。
   禁止直接 JSON.stringify(fields) 后 hash。
   实现完成后必须通过 §3.3 的三组反例验证。

4. 漏斗 UV 去重键固定为 activityId + mockUserId + eventType。
   不允许加入 createdAt / payload 等额外维度参与去重。

5. apply 页 scope 复用策略：
   复用键 = scopeId + routeSignature。
   - 完全相同 → 静默复用
   - scopeId 相同但 routeSignature 不同 → dev 打印 error，
     销毁旧 scope，创建新 scope（不允许静默复用）
   routeSignature = query 按 key 字典序拼接的字符串。

6. miniapp adapter 必须托管 onLoad / onPageShow / onPageHide / onUnload。
   外部代码不得手动注册这些生命周期 hook。
   useApplyScopeInMiniapp() 不接收 query 参数。
   adapter 必须保证 scope.enter() 不早于 scope.init(routeParams) 执行：
   - 维护 initState = 'pending' | 'done'
   - onPageShow 触发时若 initState === 'pending'，将 enter 排队
   - init 完成后 flush 等待队列
   - 同一次可见周期内 enter 只触发一次

7. tracks 页不新增 scope，作为 funnel 的 tab 或复用 useFunnelScope。

8. 第 5 步严格按 5.1 → 5.2 → 5.3 → 5.4 顺序执行，
   每步独立可验收，不打包。

9. README 不出现"vue-page-scope 首次实战验证""跨运行时基建"等
   过度包装字眼。工程实践章节如实陈述，业务标题保持原样。

10. decisions.md 11 条必须每条压缩到三句话以内（是什么 / 为什么 / 牺牲了什么）。
    不允许写成长段落分析。

11. v0.1 防重复提交只做前端 :disabled="submitting" 一件事。
    不做服务端 clientSubmitId 校验，不加唯一约束，不实现重试退避。
    这是 v0.1 明确边界，不是遗漏。

12. 所有带决策性质的实现，必须在同一 commit 内同步更新 docs/decisions.md
    对应条目。不允许"先实现，后补文档"。

13. 范围内的所有修改必须保持三端类型一致：
    - 修改 ActivityField / ActivityConfig 类型时，admin / miniapp / server 三处同步
    - 修改接口契约时，admin api 调用 / miniapp api 调用 / server controller 同步
    类型不一致视为执行错误。
```

---

## 第十三部分：v0.2 Roadmap（README 引用）

仅作记录，**v0.1 不实现**：

- 后台预览模式（实时预览 C 端渲染效果）
- schema editor registry 扩展（admin editor + miniapp renderer + server validator 三端 contract）
- 字段编辑拖拽排序
- 活动模板复用
- 真实微信登录
- 报名审核流
- 服务端幂等（clientSubmitId）
- "我的报名记录"页
- page-scope 库层 keyed instance
- page-scope-uniapp adapter 独立发包

---

## 文档结束

**v0.1 Enhanced 的唯一目标**：

跑通后台配置驱动小程序活动页的完整闭环，通过 schema snapshot 与活动漏斗证明业务理解，通过 vue-page-scope 的克制接入证明工程判断。

**给 Claude Code 的最后一句话**：

刀不加长，只把刀锋磨亮。范围之外的所有"好想法"，都先停下来询问，不要自行扩张。