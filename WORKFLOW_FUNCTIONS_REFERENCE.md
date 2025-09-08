# AUTO工作流自定义函数库 - 快速参考

## 📋 函数总览表

### 🖱️ 点击操作类
| 函数名 | 功能 | 示例 |
|--------|------|------|
| `clickByText(chineseText, options)` | 按中文文本点击 | `workflow.clickByText('登录')` |
| `hoverByText(chineseText, options)` | 按中文文本hover | `workflow.hoverByText('菜单')` |
| `smartClick(selector, options)` | 智能点击 | `workflow.smartClick('#btn')` |
| `hoverAndClickByChineseText(text, delay)` | 按文本hover点击 | `workflow.hoverAndClickByChineseText('登录')` |
| `doubleClick(selector)` | 双击 | `workflow.doubleClick('#file')` |
| `rightClick(selector)` | 右键点击 | `workflow.rightClick('#menu')` |
| `forceClick(selector)` | 强制点击 | `workflow.forceClick('#hidden')` |

### ⌨️ 输入操作类
| 函数名 | 功能 | 示例 |
|--------|------|------|
| `smartInput(selector, text, options)` | 智能输入 | `workflow.smartInput('#input', '文本')` |
| `clearInput(selector)` | 清空输入框 | `workflow.clearInput('#field')` |
| `appendText(selector, text)` | 追加文本 | `workflow.appendText('#notes', '补充')` |

### 📝 表单操作类
| 函数名 | 功能 | 示例 |
|--------|------|------|
| `fillForm(formData, delay)` | 批量填表 | `workflow.fillForm({选择器: 值})` |
| `setCheckbox(selector, checked)` | 复选框操作 | `workflow.setCheckbox('#agree', true)` |
| `setRadio(selector, value)` | 单选框操作 | `workflow.setRadio('gender', 'male')` |
| `selectByText(selector, text, waitTime)` | 下拉框按文本选择 | `workflow.selectByText('#city', '深圳')` |
| `selectByValue(selector, value, waitTime)` | 下拉框按值选择 | `workflow.selectByValue('#type', 'A')` |
| `uploadFile(selector, filePath)` | 文件上传 | `workflow.uploadFile('#file')` |

### 🧭 页面导航类
| 函数名 | 功能 | 示例 |
|--------|------|------|
| `refreshPage(force)` | 刷新页面 | `workflow.refreshPage()` |
| `goBack()` | 页面后退 | `workflow.goBack()` |
| `goForward()` | 页面前进 | `workflow.goForward()` |
| `navigateTo(url, newTab)` | 跳转页面 | `workflow.navigateTo('https://example.com')` |

### 🔍 状态检查类
| 函数名 | 功能 | 示例 |
|--------|------|------|
| `isVisible(selector)` | 检查可见性 | `workflow.isVisible('#modal')` |
| `isClickable(selector)` | 检查可点击性 | `workflow.isClickable('#btn')` |
| `isEmpty(selector)` | 检查输入框是否为空 | `workflow.isEmpty('#field')` |
| `elementExists(selector)` | 检查元素存在 | `workflow.elementExists('#test')` |
| `getElementInfo(selector)` | 获取元素信息 | `workflow.getElementInfo('#item')` |
| `getElementText(selector, attribute)` | 获取元素文本 | `workflow.getElementText('#title')` |

### ⏱️ 等待控制类
| 函数名 | 功能 | 示例 |
|--------|------|------|
| `waitForElement(selector, timeout, interval)` | 等待元素出现 | `await workflow.waitForElement('#loading')` |
| `waitForCondition(selector, condition, timeout)` | 等待状态改变 | `await workflow.waitForCondition('#btn', 'clickable')` |
| `delay(ms)` | 同步延迟 | `workflow.delay(1000)` |
| `delayAsync(ms)` | 异步延迟 | `await workflow.delayAsync(1000)` |

### 🎯 高级操作类
| 函数名 | 功能 | 示例 |
|--------|------|------|
| `batchOperation(selector, action, delay)` | 批量操作 | `workflow.batchOperation('.btn', 'click')` |
| `dragAndDrop(source, target)` | 拖拽操作 | `workflow.dragAndDrop('#file', '#zone')` |
| `scrollToElement(selector, behavior, block)` | 滚动到元素 | `workflow.scrollToElement('#footer')` |
| `pressKey(selector, key)` | 模拟按键 | `workflow.pressKey('#input', 'Enter')` |
| `captureElement(selector)` | 截图元素 | `workflow.captureElement('#chart')` |

### 📊 数据处理类
| 函数名 | 功能 | 示例 |
|--------|------|------|
| `extractTableData(tableSelector, includeHeader)` | 提取表格数据 | `workflow.extractTableData('#table')` |
| `extractListData(listSelector, itemSelector)` | 提取列表数据 | `workflow.extractListData('#menu', 'li')` |
| `extractLinks(containerSelector)` | 提取链接 | `workflow.extractLinks('#content')` |
| `extractImages(containerSelector)` | 提取图片信息 | `workflow.extractImages('.gallery')` |

### 👁️ 监控类
| 函数名 | 功能 | 示例 |
|--------|------|------|
| `watchElement(selector, callback, options)` | 监控元素变化 | `workflow.watchElement('#status', callback)` |
| `watchTitle(callback)` | 监控标题变化 | `workflow.watchTitle(callback)` |
| `watchURL(callback)` | 监控URL变化 | `workflow.watchURL(callback)` |

### 🛠️ 实用工具类
| 函数名 | 功能 | 示例 |
|--------|------|------|
| `randomString(length, charset)` | 生成随机字符串 | `workflow.randomString(8)` |
| `randomNumber(min, max)` | 生成随机数字 | `workflow.randomNumber(1, 100)` |
| `formatDate(date, format)` | 格式化日期 | `workflow.formatDate()` |
| `copyToClipboard(text)` | 复制到剪贴板 | `await workflow.copyToClipboard('文本')` |
| `readFromClipboard()` | 从剪贴板读取 | `await workflow.readFromClipboard()` |
| `downloadText(content, filename, mimeType)` | 下载文本文件 | `workflow.downloadText(data, 'file.txt')` |
| `captureScreen()` | 全屏截图 | `await workflow.captureScreen()` |

## 🎯 常用组合模式

### 模式1：智能表单填写
```javascript
// 等待 + 填写 + 提交
await workflow.waitForElement('#form');
await workflow.fillForm({选择器: 值});
workflow.smartClick('#submit');
```

### 模式2：条件检查 + 操作
```javascript
// 检查状态后执行操作
if (workflow.isVisible('#modal')) {
  workflow.smartClick('#close-btn');
}
```

### 模式3：循环操作 + 随机延迟
```javascript
// 批量操作避免检测
for (let i = 0; i < items.length; i++) {
  workflow.smartClick(`#item-${i}`);
  await workflow.delayAsync(workflow.randomNumber(1000, 3000));
}
```

### 模式4：数据采集 + 导出
```javascript
// 提取数据并下载
const data = workflow.extractTableData('#table');
const csv = data.map(row => row.join(',')).join('\n');
workflow.downloadText(csv, 'data.csv');
```

## 📝 注意事项

1. **异步函数**：带有 `await` 的函数需要在 `(async function() { ... })();` 中使用
2. **延迟选择**：短延迟用 `delay()`，长延迟用 `delayAsync()`
3. **错误处理**：使用 `try-catch` 包装可能失败的操作
4. **随机化**：使用随机延迟和随机数据避免被检测
5. **状态检查**：操作前先检查元素状态，提高成功率

## 🚀 快速上手

1. **基础操作**：`workflow.smartClick()` + `workflow.smartInput()`
2. **表单处理**：`workflow.fillForm()` + `workflow.setCheckbox()`
3. **等待机制**：`workflow.waitForElement()` + `workflow.delay()`
4. **数据提取**：`workflow.extractTableData()` + `workflow.getElementText()`
5. **状态检查**：`workflow.isVisible()` + `workflow.elementExists()`
