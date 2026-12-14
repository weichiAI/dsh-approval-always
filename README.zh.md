# dsh-approval-always

中文 | [English](README.md)

一个 [DeepSeek Harness](https://github.com/deepseek-ai/deepseek-harness) 组合包：给工具审批弹窗加一个**只在当前对话内生效**的第三个选项。

原生的审批弹窗只有 `拒绝` 和 `允许一次`。这个包把共享审批卡片本来就支持的第三个位置接上：**始终允许** = 放行当前这次，并在此后自动放行同一对话内的所有审批，直到你手动关闭。

## 安装

```sh
dsh plugin add github:weichiAI/dsh-approval-always
```

或从本地目录安装：

```sh
dsh plugin add /path/to/approval-always
```

桌面端可在插件管理器里用同样的仓库地址安装。装完刷新页面（或重启应用）；客户端模块是页面启动时加载的。

## 使用

1. 触发一个需要审批的工具操作。
2. 弹窗会出现三个按钮：`拒绝` / `允许一次` / `始终允许`。
3. 点 **始终允许**：当前操作放行，本对话后续审批不再弹窗。
4. 输入框里会出现 `自动审批：开` 小胶囊，点它即可恢复逐次询问。

## 行为与安全

- 作用域是**当前对话**（一个 session id），不是整个应用。新开对话照常询问。
- 选择按 session 存在 `localStorage`，刷新页面不丢，也不会串到别的对话。
- 开启期间每个请求仍逐条以 `allowed-once` 作答，宿主审批审计日志照常记录。
- 自动放行只在对话界面挂载时触发；后台对话里到达的审批会等你切回去再处理。
- 关掉插件后第三个按钮消失，恢复原生两按钮；进行中的审批不受影响。

> 这是给可信场景用的便利功能，它确实会在本对话剩余时间里省掉逐次确认，请只在你本来也会点「允许一次」的时候开启。

## 兼容性

DSH `>=0.2.2-rc.5 <0.3.0`（`engines.dsh`），并在 `dsh.compatibility.dshReleases` 里逐版本声明 `0.2.2-rc.5: compatible`，供插件目录读取。基于 `@deepseek-ai/dsh-client-ui-approval` 0.2.2-rc.5 实现。

## 实现要点

共享卡片（`conversation.approval.card`）在调用方传入 `onAlways` 时本就会渲染第三个按钮，只是工具审批从不传。本插件认领与原生完全相同的待审批请求（`conversation.composer` 链式槽位），通过 `renderFactorySlot` 渲染**原生卡片**，并补上：

- `onAlways`：落盘会话级标记，然后按 `allowed-once` 作答；
- 标记开启时对后续请求自动作答的 effect；
- 输入框里用于清除标记的胶囊。

链式槽位的排序方向属于实现细节，所以用了一正一负两个极端优先级注册；只有第一个非空 selector 会被选中，实际只会挂载一个面板。万一共享卡片渲染失败，错误边界会退回本地三按钮行，审批不会被卡死。

## 已知限制

- 按钮文字是核心 `approval` 语言命名空间里写死的 **始终允许**（Always allow）。客户端插件无法覆盖已注册的命名空间/语言对，想换文案需要改核心。
- 会话级标记会留在 `localStorage` 里，很小，但不会自动清理。

## 开发

```sh
npm test      # node test/smoke.cjs —— 用桩替换 React 与客户端 ctx
```

客户端部分是纯 JavaScript，无构建步骤；`index.js` 是空宿主端，只为让组合包能挂载。

## 许可证

MIT
