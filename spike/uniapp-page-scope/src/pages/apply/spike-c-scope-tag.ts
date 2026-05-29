// A–I 真机清单 C 组专用:给 scope 对象分配稳定可读 tag,供真机 Console 比对 identity。
//
// JS 对象引用在 Console 日志里不可直接比对,这里用模块级 WeakMap 给每个见过的 scope
// 对象映射一个短 tag(c-scope-1 / -2 …)。同一对象多处取得同一 tag,真机里比对 tag
// 字符串即可判断「页面 provide 的 scope」与「子组件 inject 的 scope」是否同一实例。
//
// 仅服务 C 组验证工装,不进正式 miniapp/。

const scopeTags = new WeakMap<object, string>()
let tagSeq = 0

export function tagOfScope(scope: any): string {
  if (!scope) return '<null>'
  let tag = scopeTags.get(scope)
  if (!tag) {
    tagSeq += 1
    tag = 'c-scope-' + tagSeq
    scopeTags.set(scope, tag)
  }
  return tag
}
