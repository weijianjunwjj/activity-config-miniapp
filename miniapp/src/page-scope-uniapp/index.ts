// page-scope-uniapp adapter（workspace 内部包，不发 npm，§2.2）。
// bridge.ts（草稿期 initState 守卫 + routeSignature 工具）是死代码，manual 形态
// 的 adapter 不引用，故不迁移、不在此 re-export（spike Step 5 + G 组已确认）。
export { useApplyScopeInMiniapp } from './lifecycle'
