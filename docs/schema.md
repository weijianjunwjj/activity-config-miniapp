# Activity Schema 契约锚点

本文件是 activity schema 的**项目级契约锚点**——三端（server / miniapp / admin）共享的协议参照点，
**不是凌驾代码的圣经**。

- Derived from: `SPEC.md §3` + 四个 server 实现文件
  - `server/src/common/activity-schema.types.ts`（核心类型）
  - `server/src/common/schema-validator.ts`（字段校验 + reason 码）
  - `server/src/common/schema-hash.ts`（schemaHash 规则）
  - `server/src/application/application.types.ts`（apply 状态准入 reason）
- 类型与 reason 码以 **server 实现为准**抄录（不抄 SPEC 文本，避免文档漂移）。
- **冲突处理**：当本文件、实现、决策三者出现不一致时，**不默认"文档压代码"**。
  停下来，同步契约 / 实现 / 决策三方，再继续——见 `docs/ai-collab-rules.md` 红线 8。

---

## §1 核心类型

抄自 `activity-schema.types.ts`，已核定 ≡ SPEC §3.1（逐字段一致）。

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

---

## §2 存储字段语义

报名链路落库的三个 JSON 字段语义不同，**不可互换**：

| 字段 | 来源 | 语义 |
|---|---|---|
| `fieldsJson` | 活动当前 schema 的 **raw `JSON.stringify`**（不规范化、不排序） | **活的** schema。运营改字段就变。服务端二次校验、计算 schemaHash 时都从它解析当前 fields。 |
| `fieldsSnapshotJson` | 报名那一刻的 `activity.fieldsJson` 逐字冻结 | **冻结快照**。报名记录**永远按它渲染**——历史数据语义不随 schema 变化漂移。 |
| `formDataJson` | `pickSchemaFields(fields, formData)` 后的用户填写值 | 只保留 schema 内字段（丢弃多余 key），phone 去前后空格，按 fields 顺序输出。 |

**field `key` 锚点语义**：

- `key` 是**数据语义锚点**，不是展示文案。`formData` 按 `key` 绑值，历史记录按 `fieldsSnapshotJson` 解释每个 `key` 的含义。
- `label` / `placeholder` 是**展示层**文案，不影响 `formData` 的数据锚点（`key` 才是）；**但它们仍参与 schemaHash，改动会产生新 hash（hard change，见 §5.1）**。
- 因此 `key` 一旦上线不可随意改：改 `key` = 旧数据的值失去锚点（属 §5.1 hard change）。

---

## §3 schemaHash

`computeSchemaHash(fields)` —— schema 的稳定身份指纹，用于报名记录按 schema identity 分组聚合。

**算法**：`sha256(stableStringify(fields))`，取 hex **前 16 位**。

**canonical 四要素**（`stableStringify`，见 schema-hash.ts）：

1. **fields 数组保留原序**（不排序——字段顺序是语义的一部分，见 §5.3）
2. **field 内键字典序**（`Object.keys(field).sort()`，消除书写顺序差异）
3. **options 保留原序**（顺序 = 运营意图，序变即语义变）
4. **undefined / null 省略**（缺省键不参与 hash，`placeholder: undefined` ≡ 不写）

**禁止**直接拿 `JSON.stringify` 喂 hash —— `JSON.stringify` 输出受键顺序影响，
同一份语义 schema 因书写顺序不同会产生不同 hash，导致分组聚合失效。
**必须**经 `stableStringify` 规范化。见 `docs/ai-collab-rules.md` 红线 1（lint guard P0 强制）。

**三组反例**（来自 schema-hash.spec.ts）：

- 同一 schema、field 内键书写顺序不同 → **同 hash**（键字典序消除差异）。
- 两个字段 `[name, phone]` vs `[phone, name]` → **不同 hash**（fields 原序，序即语义）。
- `options: ['北京','上海']` vs `['上海','北京']` → **不同 hash**（options 原序）。

---

## §4 reason 码

reason 出现在三个位置，**带不带 reason、进不进漏斗各不相同**——这是刻意设计，不可统一：

| 位置 | 带 reason | reason 来源 | 进漏斗分组 | 带 fieldKey | 说明 |
|---|---|---|---|---|---|
| **apply 400 body** | 是 | `activity_offline`（状态准入）/ `missing_required`·`invalid_type`·`invalid_option`（字段校验） | 否 | 字段校验类带 | offline 带 `message`；字段校验类带 `fieldKey` 供前端展示 |
| **track `submit_failed` payload** | 是（非空 string，强制） | 调用方上报 | **是** | 否 | 喂 Step 9 漏斗 `failureReasons` 分组源（§4.2），禁止嵌入字段值 |
| **track 400 body** | **否** | —— | —— | —— | **故意不带** reason 字段，避免与漏斗 reason 混淆 |

> reason 是**低基数稳定码**，不是动态文案。新增码值前先确认它是有限枚举的一员，不要塞可变字符串。

**两层 reason**（不可混，见 application.types.ts）：

- **字段校验层** `ValidationFailureReason` = `'missing_required' | 'invalid_type' | 'invalid_option'`
- **状态准入层** `ApplyRejectReason` = `'activity_offline'`
- apply 400 body 携带的是二者并集 `ApplyErrorReason = ValidationFailureReason | ApplyRejectReason`。

---

## §5 schema 变更语义

判别一次 schema 改动是否产生**新 hash**（影响分组），用下面的定性原则，不做穷举表：

### 5.1 hard change（改变数据语义 → 新 hash）

凡触及**数据语义/结构**的改动都是 hard，新 hash 把改动前后的报名记录分到不同组：

- 新增 / 删除字段
- 改 field `key`（数据锚点变）
- 改 `type`（值的解释变）
- 改字段顺序（fields 原序参与 hash）
- 改 `options` 顺序 / option value（见 5.3）
- 改 `required`（准入约束变）
- 改 `label` / 增删改 `placeholder`（**虽属展示文案，但参与 hash**：§3.3 算法纳入除 undefined/null 外的所有字段键）

### 5.2 不改 hash 的情形（仅规范化等价，非真实编辑）

只有被 canonical **归一抹平**的差异不产生新 hash——这些不是"运营的编辑"，而是书写 / 序列化层面的等价：

- field 对象内**键的书写顺序**不同（§3 要素 2：键字典序归一）
- `placeholder: undefined` ↔ 不写该键（§3 要素 4：undefined / null 省略）

> ⚠️ **改 `label` / `placeholder` 文案会产生新 hash（属 §5.1 hard change），不是 soft change。**
> hash 算法（§3.3）纳入除 undefined/null 外的所有字段键，label/placeholder 也在内。
> v0.1 取"语义稳定优先"：宁可文案改动多分一组，也不让历史报名被新文案覆盖解释。
> （注：早期版本曾误将 label/placeholder 列为 soft change，与 `schema-hash.ts` 实现不符，已据实现修正。）

### 5.3 options order semantics

`options` 的**顺序 = 运营意图**（如选项排序代表推荐优先级），因此：

- option 顺序变 → **hard change**（hash 变）。
- 这与"fields 数组原序"同源：凡是顺序承载语义的地方，序变即语义变。
