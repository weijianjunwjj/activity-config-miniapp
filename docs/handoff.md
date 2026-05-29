# Handoff — vue-page-scope v0.2-alpha uni-app spike

## 现在在哪
v0.2-alpha 库改造已封版(tag v0.2.0-alpha.1)。
A–I 真机检查清单进行中:A 组 Pass、B 组 Pass,C–I 待开。
- A 组结论:adapter 四钩子映射(onLoad→$init / onShow→$enter / onHide→$leave /
  onUnload→$destroy)在真机微信小程序运行时完全对得上 mock 假设;库内 isEntered
  guard 在裸销毁场景下工作正常。
- B 组结论:生产构建下 setup 闭包变量隔离、scope identity、disposed-reuse fix
  全部真机闭环。

## 锁死的决策(别重开)
- SPEC 不重设计,Step 1-5 不重开。
- D-4 keyed instance / 并发多实例:继续 deferred,别偷偷做。
- 不引入 initWithRoute,不加新抽象层,不重命名核心概念。
- 架构性改动(动公共 API/状态机/registry 契约/新抽象)= 决策点,停下问人,不自己拍。
- 当前真机环境前提:LazyCodeLoading: false、微信基础库 3.16.1、iOS 17.2.1、
  微信客户端 8.0.73。LazyCodeLoading 改 true 时 B 组需重验。
- $destroy 链路必须保持完全同步,真机上 destroy → 下次 setup 无运行时缓冲(B 组附带发现)。

## 分工
- claude.ai:架构主导、评审、决策。
- Claude Code:主线施工(改代码/build/commit/docs)。
- Codex/GPT:二审 + 小补丁,不接管主线。

## 先读这几个
- SPEC.md
- docs/spike-uniapp.md(spike 全程记录 + 封版收口)
- 项目总览(跨会话上下文)

## 下一步
开 C 组真机验证。C 组具体范围由新会话开组时由 claude.ai 指定。