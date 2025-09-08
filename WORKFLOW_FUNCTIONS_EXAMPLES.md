# AUTO工作流自定义函数库使用示例

## 🎯 功能概述

在"执行JS脚本"步骤中，您可以通过 `workflow` 对象调用预定义的常用函数，大大简化复杂操作的编写。

## 📝 使用方法

在"执行JS脚本"步骤的代码框中，直接使用 `workflow.函数名()` 即可调用自定义函数。

## 🔧 可用函数列表

### 1. 点击操作类

#### `workflow.clickByText(chineseText, options)`
按中文文本点击元素（简单直接版本）

**参数：**
- `chineseText` (string) - 要查找的中文文本
- `options` (object, 可选) - 配置选项
  - `exact` (boolean) - 是否精确匹配，默认true
  - `delay` (number) - 点击延迟，默认100ms
  - `scroll` (boolean) - 是否滚动到元素，默认true

**示例：**
```javascript
// 精确匹配文本点击
workflow.clickByText('登录');

// 模糊匹配文本点击
workflow.clickByText('提交', {exact: false});

// 不滚动直接点击
workflow.clickByText('确认', {scroll: false});

// 自定义延迟
workflow.clickByText('下一步', {delay: 500});

// 常见使用场景
workflow.clickByText('同意');           // 同意按钮
workflow.clickByText('确定');           // 确定按钮
workflow.clickByText('取消');           // 取消按钮
workflow.clickByText('保存');           // 保存按钮
workflow.clickByText('删除');           // 删除按钮
workflow.clickByText('编辑');           // 编辑按钮
workflow.clickByText('查看详情');       // 查看详情链接
workflow.clickByText('立即购买');       // 购买按钮
workflow.clickByText('加入购物车');     // 购物车按钮
workflow.clickByText('下一页');         // 分页按钮
```

#### `workflow.hoverByText(chineseText, options)`
按中文文本触发hover（悬停效果）

**参数：**
- `chineseText` (string) - 要查找的中文文本
- `options` (object, 可选) - 配置选项
  - `exact` (boolean) - 是否精确匹配，默认true
  - `delay` (number) - hover延迟，默认100ms
  - `scroll` (boolean) - 是否滚动到元素，默认true

**示例：**
```javascript
// 触发导航菜单的hover效果
workflow.hoverByText('产品中心');

// 触发下拉菜单
workflow.hoverByText('更多选项');

// 模糊匹配hover
workflow.hoverByText('用户', {exact: false}); // 匹配"用户中心"、"用户设置"等

// 不滚动直接hover
workflow.hoverByText('帮助', {scroll: false});

// 自定义延迟
workflow.hoverByText('设置', {delay: 200});

// 常见使用场景
workflow.hoverByText('导航菜单');       // 导航菜单hover
workflow.hoverByText('用户头像');       // 用户菜单hover
workflow.hoverByText('更多');           // 更多选项hover
workflow.hoverByText('工具');           // 工具菜单hover
workflow.hoverByText('帮助');           // 帮助菜单hover
```

**与其他点击函数的区别：**
- `clickByText()` - 简单直接，只需要文本内容，直接点击
- `hoverByText()` - 只触发hover效果，不点击，适合下拉菜单
- `hoverAndClickByChineseText()` - 先hover再点击，组合操作
- `smartClick()` - 支持选择器和文本两种方式，功能更全面

#### `workflow.smartClick(selector, options)`
智能点击元素（支持多种选择方式）

**示例：**
```javascript
// 按选择器点击
workflow.smartClick('#submit-btn');

// 按文本内容点击
workflow.smartClick('提交', {byText: true});

// 模糊匹配文本
workflow.smartClick('登录', {byText: true, exact: false});
```

#### `workflow.doubleClick(selector)` / `workflow.rightClick(selector)`
双击和右键点击

**示例：**
```javascript
// 双击文件
workflow.doubleClick('.file-item');

// 右键打开菜单
workflow.rightClick('.context-menu-trigger');
```

#### `workflow.forceClick(selector)`
强制点击（即使元素被遮挡）

**示例：**
```javascript
// 强制点击被遮挡的按钮
workflow.forceClick('#hidden-button');
```

### 2. 输入操作类

#### `workflow.smartInput(selector, text, options)`
智能输入文本（触发完整的输入事件链）

**示例：**
```javascript
// 基本输入
workflow.smartInput('#username', '用户名');

// 模拟逐字输入
workflow.smartInput('#search', '搜索内容', {typing: true, delay: 100});

// 追加文本（不清空原内容）
workflow.smartInput('#comment', '补充内容', {clear: false});
```

#### `workflow.clearInput(selector)` / `workflow.appendText(selector, text)`
清空和追加文本

**示例：**
```javascript
// 清空输入框
workflow.clearInput('#search-box');

// 追加文本
workflow.appendText('#notes', '\n新增备注');
```

### 3. 表单操作类

#### `workflow.setCheckbox(selector, checked)` / `workflow.setRadio(selector, value)`
复选框和单选框操作

**示例：**
```javascript
// 选中复选框
workflow.setCheckbox('#agree-terms', true);

// 选择单选框
workflow.setRadio('gender', 'male');
workflow.setRadio('#option-a'); // 直接选择
```

### 5. 页面导航类

#### `workflow.refreshPage(force)` / `workflow.goBack()` / `workflow.goForward()`
页面导航操作

**示例：**
```javascript
// 刷新页面
workflow.refreshPage();
workflow.refreshPage(true); // 强制刷新

// 页面前进后退
workflow.goBack();
workflow.goForward();

// 跳转到新页面
workflow.navigateTo('https://example.com');
workflow.navigateTo('https://example.com', true); // 新标签页打开
```

### 6. 元素状态检查类

#### `workflow.isVisible(selector)` / `workflow.isClickable(selector)` / `workflow.isEmpty(selector)`
元素状态检查

**示例：**
```javascript
// 检查元素状态
if (workflow.isVisible('#modal')) {
  console.log('弹框已显示');
}

if (workflow.isClickable('#submit-btn')) {
  workflow.smartClick('#submit-btn');
}

if (workflow.isEmpty('#required-field')) {
  workflow.smartInput('#required-field', '必填内容');
}
```

#### `workflow.getElementInfo(selector)`
获取元素详细信息

**示例：**
```javascript
const info = workflow.getElementInfo('#target-element');
console.log('元素信息:', info);
// 返回: {tagName, id, className, textContent, value, href, src, disabled, checked, style}
```

### 7. 高级操作类

#### `workflow.waitForCondition(selector, condition, timeout)`
等待元素状态改变

**示例：**
```javascript
(async function() {
  // 等待元素变为可见
  await workflow.waitForCondition('#loading', 'visible', 5000);

  // 等待按钮变为可点击
  await workflow.waitForCondition('#submit', 'clickable', 3000);

  // 等待元素隐藏
  await workflow.waitForCondition('#modal', 'hidden', 2000);
})();
```

#### `workflow.batchOperation(selector, action, delay)`
批量操作元素

**示例：**
```javascript
// 批量点击所有按钮
workflow.batchOperation('.action-btn', 'click', 200);

// 批量隐藏广告
workflow.batchOperation('.ad-banner', 'hide');

// 批量删除元素
workflow.batchOperation('.spam-content', 'remove', 100);
```

#### `workflow.dragAndDrop(sourceSelector, targetSelector)`
拖拽操作

**示例：**
```javascript
// 拖拽文件到上传区域
workflow.dragAndDrop('#file-item', '#upload-zone');
```

### 8. 数据处理类

#### `workflow.extractTableData(tableSelector, includeHeader)`
提取表格数据

**示例：**
```javascript
// 提取表格数据
const tableData = workflow.extractTableData('#data-table');
console.log('表格数据:', tableData);

// 不包含表头
const dataOnly = workflow.extractTableData('#data-table', false);
```

#### `workflow.extractListData(listSelector, itemSelector)`
提取列表数据

**示例：**
```javascript
// 提取列表项
const listItems = workflow.extractListData('#menu', 'li');
console.log('菜单项:', listItems);
```

#### `workflow.extractLinks(containerSelector)` / `workflow.extractImages(containerSelector)`
提取链接和图片信息

**示例：**
```javascript
// 提取所有链接
const links = workflow.extractLinks('#content');
console.log('页面链接:', links);

// 提取图片信息
const images = workflow.extractImages('.gallery');
console.log('图片列表:', images);
```

### 9. 实用工具类

#### `workflow.randomString(length, charset)` / `workflow.randomNumber(min, max)`
生成随机数据

**示例：**
```javascript
// 生成随机字符串
const randomId = workflow.randomString(8);
workflow.smartInput('#user-id', randomId);

// 生成随机数字
const randomAge = workflow.randomNumber(18, 65);
workflow.smartInput('#age', randomAge.toString());
```

#### `workflow.formatDate(date, format)`
格式化日期

**示例：**
```javascript
// 格式化当前日期
const today = workflow.formatDate();
workflow.smartInput('#date-field', today);

// 自定义格式
const customDate = workflow.formatDate(new Date(), 'YYYY年MM月DD日');
```

#### `workflow.copyToClipboard(text)` / `workflow.readFromClipboard()`
剪贴板操作

**示例：**
```javascript
(async function() {
  // 复制文本到剪贴板
  await workflow.copyToClipboard('要复制的内容');

  // 从剪贴板读取
  const clipboardText = await workflow.readFromClipboard();
  workflow.smartInput('#paste-field', clipboardText);
})();
```

#### `workflow.downloadText(content, filename, mimeType)`
下载文本文件

**示例：**
```javascript
// 下载提取的数据
const data = workflow.extractTableData('#report-table');
const csvContent = data.map(row => row.join(',')).join('\n');
workflow.downloadText(csvContent, 'report.csv', 'text/csv');
```

### 10. 原有函数（保持不变）

#### `workflow.hoverAndClickByChineseText(text, delay)`
通过中文文本查找元素，先hover再点击

**参数：**
- `text` (string) - 要查找的中文文本
- `delay` (number, 可选) - hover后延迟时间，默认500ms

**示例：**
```javascript
// 查找并点击"登录"按钮
workflow.hoverAndClickByChineseText('登录', 1000);

// 点击"确认"按钮
workflow.hoverAndClickByChineseText('确认');
```

### 2. 下拉框选择函数

#### `workflow.selectByText(selector, optionText, waitTime)`
按文本选择下拉框选项

**参数：**
- `selector` (string) - 下拉框选择器
- `optionText` (string) - 要选择的选项文本
- `waitTime` (number, 可选) - 选择后等待时间，默认1000ms

**示例：**
```javascript
// 选择省份
workflow.selectByText('#province', '广东省', 1500);

// 选择城市（等待联动加载）
workflow.selectByText('#city', '深圳市', 1000);

// 选择区域
workflow.selectByText('#district', '南山区');
```

#### `workflow.selectByValue(selector, optionValue, waitTime)`
按值选择下拉框选项

**示例：**
```javascript
// 按值选择
workflow.selectByValue('#category', 'electronics', 500);
```

### 3. 等待和查找函数

#### `workflow.waitForElement(selector, timeout, interval)`
等待元素出现

**参数：**
- `selector` (string) - 元素选择器
- `timeout` (number, 可选) - 超时时间，默认10000ms
- `interval` (number, 可选) - 检查间隔，默认100ms

**示例：**
```javascript
// 等待加载完成
await workflow.waitForElement('.loading-complete', 15000);

// 等待弹框出现
await workflow.waitForElement('#modal', 5000);
```

### 4. 表单操作函数

#### `workflow.fillForm(formData, delay)`
批量填写表单

**参数：**
- `formData` (object) - 表单数据对象 {选择器: 值}
- `delay` (number, 可选) - 每个字段间延迟，默认100ms

**示例：**
```javascript
// 批量填写注册表单
await workflow.fillForm({
  '#username': '用户名123',
  '#email': 'user@example.com',
  '#phone': '13800138000',
  '#gender': 'male',
  '#agree': true
}, 200);
```

### 5. 页面操作函数

#### `workflow.scrollToElement(selector, behavior, block)`
滚动到指定元素

**示例：**
```javascript
// 滚动到页面底部
workflow.scrollToElement('#footer');

// 快速滚动到顶部
workflow.scrollToElement('#header', 'auto', 'start');
```

#### `workflow.pressKey(selector, key)`
模拟按键操作

**示例：**
```javascript
// 在搜索框中按回车
workflow.pressKey('#search-input', 'Enter');

// 按Tab键切换焦点
workflow.pressKey('#current-field', 'Tab');

// 按Escape关闭弹框
workflow.pressKey('body', 'Escape');
```

### 6. 数据获取函数

#### `workflow.getElementText(selector, attribute)`
获取元素文本或属性

**示例：**
```javascript
// 获取元素文本
const title = workflow.getElementText('#page-title');

// 获取链接地址
const url = workflow.getElementText('#download-link', 'href');

// 获取输入框的值
const inputValue = workflow.getElementText('#user-input', 'value');
```

#### `workflow.elementExists(selector)`
检查元素是否存在

**示例：**
```javascript
// 检查错误提示是否存在
if (workflow.elementExists('.error-message')) {
  console.log('发现错误提示');
}

// 检查登录状态
const isLoggedIn = workflow.elementExists('.user-avatar');
```

### 7. 工具函数

#### `workflow.delay(ms)`
延迟执行（同步版本）

**示例：**
```javascript
// 等待2秒（会阻塞页面）
workflow.delay(2000);

// 短暂延迟
workflow.delay(500);
```

#### `workflow.delayAsync(ms)`
异步延迟执行（推荐）

**示例：**
```javascript
// 需要将整个脚本包装在async函数中
(async function() {
  // 等待2秒（不阻塞页面）
  await workflow.delayAsync(2000);

  // 继续其他操作
  workflow.hoverAndClickByChineseText('确认');
})();
```

## 🚀 实际应用场景

### 场景1：电商网站自动下单
```javascript
(async function() {
  // 1. 搜索商品
  workflow.smartInput('#search-input', '苹果手机');
  workflow.pressKey('#search-input', 'Enter');

  // 2. 等待搜索结果加载
  await workflow.waitForElement('.product-list');

  // 3. 选择第一个商品
  workflow.smartClick('.product-item:first-child .product-title');

  // 4. 等待商品详情页加载
  await workflow.waitForCondition('#product-detail', 'visible', 5000);

  // 5. 选择商品规格
  workflow.smartClick('.spec-option[data-spec="128GB"]');
  workflow.smartClick('.color-option[data-color="黑色"]');

  // 6. 添加到购物车
  workflow.smartClick('#add-to-cart');

  // 7. 等待添加成功提示
  await workflow.waitForElement('.success-toast');

  // 8. 去购物车结算
  workflow.smartClick('#go-to-cart');

  // 9. 填写收货信息
  await workflow.fillForm({
    '#receiver-name': '张三',
    '#receiver-phone': '13800138000',
    '#receiver-address': '深圳市南山区科技园'
  });

  // 10. 选择支付方式
  workflow.setRadio('payment-method', 'alipay');

  // 11. 提交订单
  workflow.smartClick('#submit-order');

  console.log('订单提交完成');
})();
```

### 场景2：批量数据采集
```javascript
(async function() {
  const allData = [];
  let currentPage = 1;
  const maxPages = 10;

  while (currentPage <= maxPages) {
    console.log(`正在采集第 ${currentPage} 页数据...`);

    // 1. 等待数据表格加载
    await workflow.waitForElement('#data-table');

    // 2. 提取当前页数据
    const pageData = workflow.extractTableData('#data-table', false);
    allData.push(...pageData);

    // 3. 检查是否有下一页
    if (!workflow.isClickable('.next-page')) {
      console.log('已到达最后一页');
      break;
    }

    // 4. 点击下一页
    workflow.smartClick('.next-page');

    // 5. 等待页面加载
    await workflow.delayAsync(2000);

    currentPage++;
  }

  // 6. 下载采集的数据
  const csvContent = allData.map(row => row.join(',')).join('\n');
  workflow.downloadText(csvContent, `data_${workflow.formatDate()}.csv`, 'text/csv');

  console.log(`数据采集完成，共采集 ${allData.length} 条记录`);
})();
```

### 场景3：社交媒体自动化
```javascript
(async function() {
  // 1. 自动登录
  if (workflow.elementExists('#login-form')) {
    await workflow.fillForm({
      '#username': workflow.getVar('socialUsername'),
      '#password': workflow.getVar('socialPassword')
    });
    workflow.smartClick('#login-btn');
    await workflow.waitForElement('#user-dashboard');
  }

  // 2. 发布动态
  workflow.smartClick('#new-post-btn');
  await workflow.waitForElement('#post-editor');

  // 3. 输入内容
  const postContent = `今天是 ${workflow.formatDate()}，分享一些有趣的内容！ #自动化 #效率`;
  workflow.smartInput('#post-content', postContent);

  // 4. 添加话题标签
  workflow.smartClick('#add-hashtag');
  workflow.smartInput('#hashtag-input', '自动化工具');

  // 5. 设置可见性
  workflow.selectByText('#visibility', '公开');

  // 6. 发布
  workflow.smartClick('#publish-btn');

  // 7. 等待发布成功
  await workflow.waitForElement('.success-message');
  console.log('动态发布成功');

  // 8. 自动点赞最新的几条动态
  const posts = document.querySelectorAll('.post-item:not(.liked)');
  for (let i = 0; i < Math.min(5, posts.length); i++) {
    const likeBtn = posts[i].querySelector('.like-btn');
    if (likeBtn && workflow.isClickable(likeBtn)) {
      likeBtn.click();
      await workflow.delayAsync(workflow.randomNumber(1000, 3000)); // 随机延迟
    }
  }

  console.log('自动点赞完成');
})();
```

### 场景4：表单批量填写和验证
```javascript
(async function() {
  // 1. 批量用户注册
  const users = [
    {name: '张三', email: 'zhangsan@example.com', phone: '13800138001'},
    {name: '李四', email: 'lisi@example.com', phone: '13800138002'},
    {name: '王五', email: 'wangwu@example.com', phone: '13800138003'}
  ];

  for (const user of users) {
    console.log(`正在注册用户: ${user.name}`);

    // 2. 填写注册表单
    await workflow.fillForm({
      '#reg-name': user.name,
      '#reg-email': user.email,
      '#reg-phone': user.phone,
      '#reg-password': workflow.randomString(12), // 随机密码
      '#reg-code': workflow.randomNumber(100000, 999999).toString() // 随机验证码
    });

    // 3. 同意条款
    workflow.setCheckbox('#agree-terms', true);

    // 4. 提交注册
    workflow.smartClick('#register-btn');

    // 5. 等待结果
    try {
      await workflow.waitForCondition('.success-msg', 'visible', 5000);
      console.log(`${user.name} 注册成功`);

      // 6. 返回注册页面继续下一个
      workflow.smartClick('#register-another');
      await workflow.waitForElement('#registration-form');

    } catch (error) {
      console.log(`${user.name} 注册失败: ${error.message}`);

      // 7. 处理错误，刷新页面重试
      workflow.refreshPage();
      await workflow.waitForElement('#registration-form');
    }

    // 8. 随机延迟，避免被检测
    await workflow.delayAsync(workflow.randomNumber(2000, 5000));
  }

  console.log('批量注册完成');
})();
```

### 场景5：网页监控和自动响应
```javascript
(async function() {
  console.log('开始监控页面变化...');

  // 1. 监控价格变化
  const priceElement = '#product-price';
  let lastPrice = workflow.getElementText(priceElement);

  // 2. 监控库存状态
  const stockElement = '#stock-status';

  // 3. 设置定时检查
  const checkInterval = setInterval(async () => {
    // 刷新页面获取最新数据
    workflow.refreshPage();
    await workflow.waitForElement(priceElement);

    // 检查价格变化
    const currentPrice = workflow.getElementText(priceElement);
    if (currentPrice !== lastPrice) {
      console.log(`价格变化: ${lastPrice} -> ${currentPrice}`);

      // 价格下降时自动购买
      const oldPriceNum = parseFloat(lastPrice.replace(/[^\d.]/g, ''));
      const newPriceNum = parseFloat(currentPrice.replace(/[^\d.]/g, ''));

      if (newPriceNum < oldPriceNum) {
        console.log('价格下降，自动购买！');
        workflow.smartClick('#buy-now-btn');

        // 发送通知
        await workflow.copyToClipboard(`商品降价了！从 ${lastPrice} 降到 ${currentPrice}`);

        clearInterval(checkInterval); // 停止监控
        return;
      }

      lastPrice = currentPrice;
    }

    // 检查库存状态
    const stockText = workflow.getElementText(stockElement);
    if (stockText.includes('有库存') && !stockText.includes('缺货')) {
      console.log('商品有库存，立即购买！');
      workflow.smartClick('#buy-now-btn');
      clearInterval(checkInterval);
    }

  }, 30000); // 每30秒检查一次

  // 4. 设置最大监控时间（2小时）
  setTimeout(() => {
    clearInterval(checkInterval);
    console.log('监控时间结束');
  }, 2 * 60 * 60 * 1000);
})();
```

## 💡 最佳实践

### 1. 延迟函数的正确使用

#### 简单延迟（同步）
```javascript
// 适用于简单的短时间延迟
workflow.delay(1000); // 延迟1秒，会阻塞页面
workflow.hoverAndClickByChineseText('确认');
```

#### 复杂延迟（异步）
```javascript
// 适用于长时间延迟或复杂流程
(async function() {
  await workflow.delayAsync(5000); // 延迟5秒，不阻塞页面
  await workflow.waitForElement('.loading-complete');
  workflow.hoverAndClickByChineseText('继续');
})();
```

### 2. 其他最佳实践

1. **合理设置等待时间** - 根据页面加载速度调整waitTime参数
2. **错误处理** - 使用elementExists检查元素是否存在，避免操作失败
3. **组合使用** - 将多个函数组合使用，实现复杂的自动化流程
4. **选择合适的延迟方式** - 短延迟用delay，长延迟用delayAsync

## 🔧 扩展自定义函数

您可以编辑 `workflow-functions.js` 文件来添加更多自定义函数，满足特定需求。
