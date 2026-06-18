---
name: activity-add-field
description: 当需要新增活动配置字段时使用。约束 AI 按 schema-driven 流程同步修改服务端类型、校验、小程序渲染、测试与文档，避免硬编码和契约漂移。
---

# activity-add-field Skill

> 本文件是**项目级 AI 协作资产**，提交到 GitHub，面试官可直接查看。
> 它既是 Codex 的可执行 Skill，也是这套字段变更流程的公开说明文档。
>
> 正文以中文为主。保留的英文技术词（schema、fieldKey、renderer、validation、test、TODO、reason、schemaHash 等）首次出现均给中文解释。

---

## 1. 用途

约束 AI（以及任何协作者）在**新增一个活动配置字段**时，按固定流程同步修改下面这条链路，
不允许绕过 schema（数据契约 / schema 结构定义），不允许把字段硬编码散落到各处：

```
server schema/types（契约真源）
  → schema validation（服务端字段校验）
  → miniapp renderer（小程序动态渲染映射）
  → tests（核心测试）
  → docs（契约文档 docs/schema.md）
  → admin activity-edit 最小同步（类型选项 / 编辑控件 / 校验展示）
```

这个 Skill 的本质是把"加一个字段"从一次随手改代码，升级成一条**可治理、可审计的生产线**：
字段变更必须一次贯穿全链路，任何一环漏改都视为契约漂移（drift）。

## 2. 适用场景

- 运营 / 产品提出"报名表单要多收集一个信息"，需要给活动 schema 增加一个新字段。
- 已有字段类型不够用，需要新增一种字段 type（如新增 `date`、`number`），这会连带新增一个 renderer。

**不适用**（不要用本 Skill 处理）：

- 改字段的展示文案（`label` / `placeholder`）——当前按 `docs/schema.md` §5.1 / §5.2 口径属于 hard change：虽然是展示文案，但会参与 schemaHash，需按字段变更风险处理。
- 删除字段、改 `key`、改 `type`、调整字段顺序——这些是 hard change（改变数据语义），影响 schemaHash 与历史数据分组，属更高风险动作，需单独评估并按暂停清单请用户确认。

## 3. 输入信息

新增字段前，先把下列输入填全（中文说明在后）。注意：当前 `ActivityField` 接口只落地了
`key / label / type / required / placeholder / options` 六个字段，其余输入项属于
**前置意图**——有的映射到现有 schema，有的暂时只用于文档说明或 admin 同步提示，不得擅自往
`ActivityField` 接口里塞接口外的键。

| 输入 | 中文含义 | 是否落入当前 schema |
|---|---|---|
| `fieldKey` | 字段唯一键，数据语义锚点，上线后不可随意改 | ✅ → `ActivityField.key` |
| `label` | 字段中文名称（展示文案） | ✅ → `ActivityField.label` |
| `type` | 字段类型，当前合法值：`input` / `phone` / `select` / `textarea` | ✅ → `ActivityField.type` |
| `required` | 是否必填 | ✅ → `ActivityField.required` |
| `options` | 可选项数组，仅 `select` 使用，**顺序即语义**（见 schema.md §5.3） | ✅ → `ActivityField.options` |
| `placeholder` | 输入框占位提示（展示文案） | ✅ → `ActivityField.placeholder` |
| `defaultValue` | 默认值 | ⚠️ 当前接口无此键。不要硬塞进 `ActivityField`；如确需，先按"改 schema 契约"暂停请用户确认 |
| `miniappVisible` | 是否在小程序侧展示 | ⚠️ 当前由 schema 是否含该字段隐式决定，无独立开关；如需独立控制，属契约变更，先确认 |
| `trackable` | 是否参与追踪 / 统计（tracking / 漏斗） | ⚠️ 当前 tracking 口径独立于字段定义，不在 `ActivityField` 内；只在文档 / TODO 记录，勿擅改埋点口径 |

> 口径红线：`type` 只能取已登记的四种之一。新增一种 type 是契约扩展，必须同步新增对应 renderer + validation 分支 + 测试，并按暂停清单确认。

## 4. 必须检查的权威来源

动手前**只读**这些文件，确认现状，不要凭记忆改：

| 权威来源 | 角色 |
|---|---|
| `server/src/common/activity-schema.types.ts` | **代码真源**：`ActivityField` / `ActivityFieldType` / `ActivityConfig` 类型定义。一切以它为准 |
| `server/src/common/schema-validator.ts` | 字段校验逻辑 + `ValidationFailureReason` 枚举（`missing_required` / `invalid_type` / `invalid_option`） |
| `server/src/common/schema-hash.ts` | `computeSchemaHash` 规则（stableStringify 四要素）。新增字段会改变 schemaHash，理解其语义 |
| `server/src/application/application.types.ts` | apply 准入 reason（`activity_offline`）与并集类型 |
| `miniapp/src/components/DynamicForm/index.vue` | 动态表单入口，按 `type` 分发到各 renderer |
| `miniapp/src/components/DynamicForm/renderers/*.vue` | 现有四个 renderer：`InputRenderer` / `PhoneRenderer` / `SelectRenderer` / `TextareaRenderer` |
| `miniapp/src/mock/form-schema.ts` | 小程序侧 mock schema，本地联调用 |
| `miniapp/src/types/activity.ts` | 小程序侧活动类型（须与 server 真源保持一致） |
| `docs/schema.md` | 契约锚点文档（§1 类型、§3 schemaHash、§4 reason、§5 变更语义） |
| `docs/decisions.md` | 现有决策，确认本次改动不与既有决策冲突 |

## 5. 修改步骤

按顺序执行，**一步都不能跳**：

1. **server schema/types** — 在 `activity-schema.types.ts` 的 `ActivityField` 语义范围内表达新字段（普通字段即新增一条 field 配置；若是新 type，需扩展 `ActivityFieldType` 联合类型）。
2. **schema validation** — 在 `schema-validator.ts` 确认新字段 / 新 type 的校验路径正确：`required` 走 `missing_required`，类型不符走 `invalid_type`，`select` 选项不符走 `invalid_option`。**不得新增未登记的 reason**（见禁止事项）。
3. **miniapp renderer / mapping** — 若是已有 type，确认 `DynamicForm/index.vue` 能正确渲染；若是新 type，新增一个 `XxxRenderer.vue` 并在 `index.vue` 分发表里登记。**不得在 miniapp 中散落非法 fieldKey**。
4. **mock 数据** — 同步更新 `miniapp/src/mock/form-schema.ts`，让本地联调能渲染到新字段。
5. **tests** — 见第 7 节，补齐对应测试。
6. **docs hook** — 若新增的是字段 type、reason 行为或变更语义层面的事实，同步更新 `docs/schema.md`；若属决策性改动（如扩展 type、改 schemaHash 语义），**同一 commit** 追加 `docs/decisions.md`（项目硬约束：不允许先实现后补文档）。
7. **admin 最小同步** — 见第 8 节。

## 6. 禁止事项

- ❌ 不允许绕过 `server/src/common/activity-schema.types.ts` 直接写死字段（不得在某个组件 / 接口里硬编码一份字段定义）。
- ❌ 不允许在 miniapp 中散落非法 fieldKey（renderer / mapping 里不得出现 schema 之外的 key）。
- ❌ 不允许新增未登记的 reason（reason 是低基数稳定枚举，新增码值前先确认它是有限枚举的一员，并同步 schema.md §4 + decisions.md）。
- ❌ 不允许修改现有 schemaHash 语义（stableStringify 四要素、fields/options 原序、键字典序等不得动）。
- ❌ 不允许顺手重做 admin（本 Skill 只允许同步现有 activity-edit 的类型选项、编辑控件与校验展示；不新建页面、不重构、不做 registry）。
- ❌ 不允许引入 pnpm workspace（本项目不是 monorepo，root 是极简轻根包，server/ 与 miniapp/ 各自独立 npm 包）。
- ❌ 不允许新增云部署内容（云部署后置，见 decisions.md）。

## 7. 测试要求

新增字段后，至少覆盖以下场景（落在 `server/src/common/schema-validator.spec.ts` 等现有 spec 内，
不重构测试体系）：

- 新字段 `required` 缺失 → 校验返回 `missing_required` + 正确 `fieldKey`。
- 新字段类型不符 → 返回 `invalid_type`。
- 若是 `select`：传入不在 `options` 内的值 → 返回 `invalid_option`。
- 新字段加入后 schemaHash 发生变化（新增字段属 hard change，见 schema.md §5.1），且 `schema-hash.spec.ts` 的稳定性断言仍成立。
- 合法填写 → apply 成功路径不被破坏。

跑：`cd server; npm test`。

## 8. admin 最小同步

admin 端已存在 `admin/` 工程，活动编辑页位于 `admin/src/pages/activity-edit/`，状态逻辑位于
`admin/src/scopes/activity-edit.scope.ts`。

因此本 Skill 对 admin 的处理只有一条：**在现有 activity-edit 范围内做最小同步**。

- 不创建任何 admin 新页面，不重构 activity-edit，不引入 editor registry / validator registry。
- 如果新增的是现有 type 的普通字段配置，确认 activity-edit 已能编辑 `key / label / type / required / placeholder / options`，通常无需新增 admin 代码。
- 如果新增的是字段 `type`，只同步现有 activity-edit 的类型选项、必要的编辑控件与保存前校验展示；不得借机做拖拽、预览器、图片上传、复杂图表或权限系统。
- 若 admin 需要超出上述范围，先停下向用户确认。

## 9. 完成标准

全部满足才算完成：

- [ ] server `activity-schema.types.ts` 已表达新字段，类型合法。
- [ ] `schema-validator.ts` 校验路径正确，未新增未登记 reason。
- [ ] miniapp 能渲染新字段（已有 type 复用 renderer / 新 type 已加 renderer 并登记），无散落非法 fieldKey。
- [ ] `mock/form-schema.ts` 已同步。
- [ ] 测试覆盖第 7 节场景，`npm test` 通过。
- [ ] 若属决策性改动，`docs/decisions.md` 同 commit 已更新；契约事实变化已反映到 `docs/schema.md`。
- [ ] admin 已在现有 activity-edit 范围内完成最小同步；未新建页面、未重构、未做 registry。
- [ ] `npm run lint:arch` 通过（架构红线无违规）。
