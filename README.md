# 微信小程序简易计算器

已上线的单页 TypeScript 小程序，面向日常四则运算。输入 `18 + 3 × 4.5 =` 得到 `31.5`，从历史中选回这条结果，再按 `÷ 3 =` 得到 `10.5`。

## 打开项目

用微信开发者工具导入仓库根目录。项目配置指向 `miniprogram/`，启用 TypeScript 编译。仓库保留项目附带的微信 API 类型声明，本机偏好文件 `project.private.config.json` 不随仓库上传。

若只需要在浏览器演示，使用 Node.js 24.24.0 运行以下命令，再打开生成的 `preview.html`。页面可离线使用，支持点击按钮与键盘输入。演示环境的历史记录只保存在当前页面，刷新即清空。

```sh
node tools/preview.cjs
```

## 代码和数据流

- [计算核心](miniprogram/utils/calculator.ts) 用 `pressKey` 处理按键，返回新状态与可选历史记录。求值时先合并乘除，再从左到右执行加减。
- [页面组件](miniprogram/pages/index/index.ts) 负责渲染和调用微信本地缓存。每次成功提交算式后，最多保留最近 20 条记录。
- [页面结构](miniprogram/pages/index/index.wxml) 和 [样式](miniprogram/pages/index/index.wxss) 定义按键、算式、结果与历史面板。
- [测试及复现实验](docs/verification.md) 包含输入边界、页面联调、性能数据与运行环境。

## 运行测试

在仓库根目录使用 Node.js 24.24.0 执行。回归测试、演示生成器和性能脚本均使用 Node 内置模块，不需要安装 npm 依赖。

```sh
node --test tests/*.test.cjs
node --test --test-reporter=spec --experimental-test-coverage --test-coverage-include="**/utils/calculator.ts" tests/*.test.cjs
node tools/benchmark.cjs
node tools/precision.cjs
```

页面适配与演示工具使用 Node 的实验性 `stripTypeScriptTypes`，部分版本会输出提示。覆盖率只统计计算核心。

## 使用边界

- `%` 将当前操作数除以 100，故 `200 + 10 % =` 得到 `200.1`。
- 采用 JavaScript Number，单个数最多输入 15 位数字。按等号后取 15 位有效数字，分步计算与一次性求值可能相差末位。请勿作为高精度结算工具。
- `C` 只清除当前输入。若需删除历史，打开“历史”并确认“清空历史”。

## 版本与归属

本仓库从已上线版本的归档开始记录，后续按分支增加测试、性能测量、浏览器仿真和说明文档。仓库时间反映归档及补充工作的实际时间。第三方微信类型声明位于 `typings/types/wx/`，保留 Tencent 的原有版权与许可说明。
