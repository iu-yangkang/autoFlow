/**
 * AUTO工作流自定义函数库
 * 用户可以在这里定义常用的JavaScript函数
 * 在执行JS脚本步骤中，可以通过 workflow.函数名() 来调用这些函数
 */

const WorkflowFunctions = {
  
  /**
   * 通过中文文本查找元素，触发hover并点击
   * @param {string} chineseText 要查找的中文文本
   * @param {number} [hoverDelay=500] hover后延迟多少毫秒点击（默认500ms）
   */
  hoverAndClickByChineseText(chineseText, hoverDelay = 500) {
    // 1. 查找所有包含指定中文文本的元素
    const elements = Array.from(document.querySelectorAll('*')).filter(el => {
      return el.textContent.trim() === chineseText;
    });

    if (elements.length === 0) {
      console.warn(`未找到文本为"${chineseText}"的元素`);
      return false;
    }

    // 2. 遍历所有匹配的元素
    elements.forEach(el => {
      // 3. 触发 hover（mouseenter + mouseover）
      const mouseEnterEvent = new MouseEvent('mouseenter', {
        bubbles: true,
        cancelable: true,
        view: window,
      });
      const mouseOverEvent = new MouseEvent('mouseover', {
        bubbles: true,
        cancelable: true,
        view: window,
      });

      el.dispatchEvent(mouseEnterEvent);
      el.dispatchEvent(mouseOverEvent);

      // 4. 延迟后触发点击（模拟用户操作）
      setTimeout(() => {
        const clickEvent = new MouseEvent('click', {
          bubbles: true,
          cancelable: true,
          view: window,
        });
        el.dispatchEvent(clickEvent);
      }, hoverDelay);
    });

    return true;
  },

  /**
   * 智能下拉框选择 - 按文本选择
   * @param {string} selector 下拉框选择器
   * @param {string} optionText 要选择的选项文本
   * @param {number} [waitTime=1000] 选择后等待时间（用于联动）
   */
  selectByText(selector, optionText, waitTime = 1000) {
    const selectElement = document.querySelector(selector);
    if (!selectElement) {
      console.warn(`未找到下拉框: ${selector}`);
      return false;
    }

    // 查找匹配的选项
    const options = Array.from(selectElement.options);
    const targetOption = options.find(option => 
      option.text.trim() === optionText.trim()
    );

    if (!targetOption) {
      console.warn(`在下拉框 ${selector} 中未找到选项: ${optionText}`);
      return false;
    }

    // 选择选项
    selectElement.value = targetOption.value;
    
    // 触发事件
    selectElement.dispatchEvent(new Event('change', { bubbles: true }));
    selectElement.dispatchEvent(new Event('blur', { bubbles: true }));

    // 等待联动加载
    if (waitTime > 0) {
      return new Promise(resolve => {
        setTimeout(() => resolve(true), waitTime);
      });
    }

    return true;
  },

  /**
   * 智能下拉框选择 - 按值选择
   * @param {string} selector 下拉框选择器
   * @param {string} optionValue 要选择的选项值
   * @param {number} [waitTime=1000] 选择后等待时间
   */
  selectByValue(selector, optionValue, waitTime = 1000) {
    const selectElement = document.querySelector(selector);
    if (!selectElement) {
      console.warn(`未找到下拉框: ${selector}`);
      return false;
    }

    selectElement.value = optionValue;
    selectElement.dispatchEvent(new Event('change', { bubbles: true }));
    selectElement.dispatchEvent(new Event('blur', { bubbles: true }));

    if (waitTime > 0) {
      return new Promise(resolve => {
        setTimeout(() => resolve(true), waitTime);
      });
    }

    return true;
  },

  /**
   * 等待元素出现
   * @param {string} selector 元素选择器
   * @param {number} [timeout=10000] 超时时间（毫秒）
   * @param {number} [interval=100] 检查间隔（毫秒）
   */
  waitForElement(selector, timeout = 10000, interval = 100) {
    return new Promise((resolve, reject) => {
      const startTime = Date.now();
      
      const checkElement = () => {
        const element = document.querySelector(selector);
        if (element) {
          resolve(element);
          return;
        }
        
        if (Date.now() - startTime > timeout) {
          reject(new Error(`等待元素超时: ${selector}`));
          return;
        }
        
        setTimeout(checkElement, interval);
      };
      
      checkElement();
    });
  },

  /**
   * 批量填写表单
   * @param {Object} formData 表单数据对象 {选择器: 值}
   * @param {number} [delay=100] 每个字段间的延迟
   */
  async fillForm(formData, delay = 100) {
    for (const [selector, value] of Object.entries(formData)) {
      const element = document.querySelector(selector);
      if (element) {
        if (element.tagName === 'SELECT') {
          // 下拉框
          element.value = value;
          element.dispatchEvent(new Event('change', { bubbles: true }));
        } else if (element.type === 'checkbox' || element.type === 'radio') {
          // 复选框或单选框
          element.checked = Boolean(value);
          element.dispatchEvent(new Event('change', { bubbles: true }));
        } else {
          // 普通输入框
          element.value = value;
          element.dispatchEvent(new Event('input', { bubbles: true }));
          element.dispatchEvent(new Event('change', { bubbles: true }));
        }
        
        if (delay > 0) {
          await new Promise(resolve => setTimeout(resolve, delay));
        }
      } else {
        console.warn(`未找到表单元素: ${selector}`);
      }
    }
    return true;
  },

  /**
   * 滚动到元素位置
   * @param {string} selector 元素选择器
   * @param {string} [behavior='smooth'] 滚动行为
   * @param {string} [block='center'] 垂直对齐方式
   */
  scrollToElement(selector, behavior = 'smooth', block = 'center') {
    const element = document.querySelector(selector);
    if (element) {
      element.scrollIntoView({ behavior, block });
      return true;
    }
    console.warn(`未找到元素: ${selector}`);
    return false;
  },

  /**
   * 模拟键盘按键
   * @param {string} selector 目标元素选择器
   * @param {string} key 按键名称（如 'Enter', 'Tab', 'Escape'）
   */
  pressKey(selector, key) {
    const element = document.querySelector(selector);
    if (element) {
      const keyEvent = new KeyboardEvent('keydown', {
        key: key,
        bubbles: true,
        cancelable: true
      });
      element.dispatchEvent(keyEvent);
      return true;
    }
    console.warn(`未找到元素: ${selector}`);
    return false;
  },

  /**
   * 获取元素文本内容
   * @param {string} selector 元素选择器
   * @param {string} [attribute='textContent'] 获取的属性
   */
  getElementText(selector, attribute = 'textContent') {
    const element = document.querySelector(selector);
    if (element) {
      return element[attribute] || element.getAttribute(attribute) || '';
    }
    console.warn(`未找到元素: ${selector}`);
    return '';
  },

  /**
   * 检查元素是否存在
   * @param {string} selector 元素选择器
   */
  elementExists(selector) {
    return document.querySelector(selector) !== null;
  },

  /**
   * 延迟执行（同步版本，会阻塞页面）
   * @param {number} ms 延迟毫秒数
   * 注意：这会阻塞页面UI，仅用于简单的延迟需求
   */
  delay(ms) {
    const start = Date.now();
    while (Date.now() - start < ms) {
      // 同步等待
    }
    return true;
  },

  /**
   * 异步延迟执行（推荐用于复杂场景）
   * @param {number} ms 延迟毫秒数
   * @returns {Promise} 返回Promise
   * 使用方法：在脚本开头添加 (async function() { ... })(); 包装
   */
  delayAsync(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  },

  // ==================== 点击操作类 ====================

  /**
   * 按中文文本点击元素（简单直接版本）
   * @param {string} chineseText 要查找的中文文本
   * @param {Object} options 选项 {exact: boolean, delay: number, scroll: boolean}
   */
  clickByText(chineseText, options = {}) {
    const { exact = true, delay = 100, scroll = true } = options;

    // 查找包含指定中文文本的元素
    const elements = Array.from(document.querySelectorAll('*')).filter(el => {
      const text = el.textContent.trim();
      if (exact) {
        return text === chineseText;
      } else {
        return text.includes(chineseText);
      }
    });

    if (elements.length === 0) {
      console.warn(`未找到包含文本"${chineseText}"的元素`);
      return false;
    }

    // 选择最合适的元素（优先选择可点击的元素）
    let targetElement = elements.find(el => {
      const tagName = el.tagName.toLowerCase();
      return ['button', 'a', 'input', 'select'].includes(tagName) ||
             el.onclick ||
             el.getAttribute('role') === 'button' ||
             window.getComputedStyle(el).cursor === 'pointer';
    });

    // 如果没有明显的可点击元素，选择第一个
    if (!targetElement) {
      targetElement = elements[0];
    }

    // 滚动到元素位置
    if (scroll) {
      targetElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    // 延迟后点击
    setTimeout(() => {
      targetElement.click();
      console.log(`已点击包含文本"${chineseText}"的元素:`, targetElement.tagName);
    }, delay);

    return true;
  },

  /**
   * 按中文文本触发hover（悬停效果）
   * @param {string} chineseText 要查找的中文文本
   * @param {Object} options 选项 {exact: boolean, delay: number, scroll: boolean}
   */
  hoverByText(chineseText, options = {}) {
    const { exact = true, delay = 100, scroll = true } = options;

    // 查找包含指定中文文本的元素
    const elements = Array.from(document.querySelectorAll('*')).filter(el => {
      const text = el.textContent.trim();
      if (exact) {
        return text === chineseText;
      } else {
        return text.includes(chineseText);
      }
    });

    if (elements.length === 0) {
      console.warn(`未找到包含文本"${chineseText}"的元素`);
      return false;
    }

    // 选择最合适的元素（优先选择有hover效果的元素）
    let targetElement = elements.find(el => {
      const tagName = el.tagName.toLowerCase();
      const style = window.getComputedStyle(el);
      return ['a', 'button', 'div', 'span', 'li'].includes(tagName) ||
             el.onmouseenter ||
             el.onmouseover ||
             style.cursor === 'pointer' ||
             el.getAttribute('role') === 'button' ||
             el.classList.contains('hover') ||
             el.classList.contains('dropdown') ||
             el.classList.contains('menu');
    });

    // 如果没有明显的hover元素，选择第一个
    if (!targetElement) {
      targetElement = elements[0];
    }

    // 滚动到元素位置
    if (scroll) {
      targetElement.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }

    // 延迟后触发hover事件
    setTimeout(() => {
      // 触发完整的hover事件链
      const mouseEnterEvent = new MouseEvent('mouseenter', {
        bubbles: true,
        cancelable: true,
        view: window,
      });

      const mouseOverEvent = new MouseEvent('mouseover', {
        bubbles: true,
        cancelable: true,
        view: window,
      });

      const mouseMoveEvent = new MouseEvent('mousemove', {
        bubbles: true,
        cancelable: true,
        view: window,
      });

      // 按顺序触发事件
      targetElement.dispatchEvent(mouseEnterEvent);
      targetElement.dispatchEvent(mouseOverEvent);
      targetElement.dispatchEvent(mouseMoveEvent);

      console.log(`已触发包含文本"${chineseText}"的元素hover:`, targetElement.tagName);
    }, delay);

    return true;
  },

  /**
   * 智能点击元素（支持多种选择方式）
   * @param {string} selector 选择器或文本内容
   * @param {Object} options 选项 {byText: boolean, exact: boolean, delay: number}
   */
  smartClick(selector, options = {}) {
    const { byText = false, exact = true, delay = 100 } = options;

    let element;
    if (byText) {
      // 按文本查找
      const elements = Array.from(document.querySelectorAll('*')).filter(el => {
        const text = el.textContent.trim();
        return exact ? text === selector : text.includes(selector);
      });
      element = elements[0];
    } else {
      // 按选择器查找
      element = document.querySelector(selector);
    }

    if (element) {
      // 滚动到元素位置
      element.scrollIntoView({ behavior: 'smooth', block: 'center' });

      setTimeout(() => {
        element.click();
      }, delay);
      return true;
    }

    console.warn(`未找到元素: ${selector}`);
    return false;
  },

  /**
   * 双击元素
   * @param {string} selector 元素选择器
   */
  doubleClick(selector) {
    const element = document.querySelector(selector);
    if (element) {
      const event = new MouseEvent('dblclick', {
        bubbles: true,
        cancelable: true,
        view: window
      });
      element.dispatchEvent(event);
      return true;
    }
    console.warn(`未找到元素: ${selector}`);
    return false;
  },

  /**
   * 右键点击元素
   * @param {string} selector 元素选择器
   */
  rightClick(selector) {
    const element = document.querySelector(selector);
    if (element) {
      const event = new MouseEvent('contextmenu', {
        bubbles: true,
        cancelable: true,
        view: window
      });
      element.dispatchEvent(event);
      return true;
    }
    console.warn(`未找到元素: ${selector}`);
    return false;
  },

  /**
   * 强制点击（即使元素被遮挡）
   * @param {string} selector 元素选择器
   */
  forceClick(selector) {
    const element = document.querySelector(selector);
    if (element) {
      // 移除可能的遮挡
      element.style.pointerEvents = 'auto';
      element.style.zIndex = '9999';

      // 触发多种点击事件
      ['mousedown', 'mouseup', 'click'].forEach(eventType => {
        const event = new MouseEvent(eventType, {
          bubbles: true,
          cancelable: true,
          view: window
        });
        element.dispatchEvent(event);
      });
      return true;
    }
    console.warn(`未找到元素: ${selector}`);
    return false;
  },

  // ==================== 输入操作类 ====================

  /**
   * 智能输入文本（触发完整的输入事件链）
   * @param {string} selector 输入框选择器
   * @param {string} text 要输入的文本
   * @param {Object} options 选项 {clear: boolean, delay: number, typing: boolean}
   */
  smartInput(selector, text, options = {}) {
    const { clear = true, delay = 50, typing = false } = options;
    const element = document.querySelector(selector);

    if (!element) {
      console.warn(`未找到输入框: ${selector}`);
      return false;
    }

    // 聚焦元素
    element.focus();

    // 清空现有内容
    if (clear) {
      element.value = '';
      element.dispatchEvent(new Event('input', { bubbles: true }));
    }

    if (typing) {
      // 模拟逐字输入
      let currentText = element.value;
      for (let i = 0; i < text.length; i++) {
        setTimeout(() => {
          currentText += text[i];
          element.value = currentText;
          element.dispatchEvent(new Event('input', { bubbles: true }));

          if (i === text.length - 1) {
            // 输入完成后触发change事件
            element.dispatchEvent(new Event('change', { bubbles: true }));
            element.dispatchEvent(new Event('blur', { bubbles: true }));
          }
        }, i * delay);
      }
    } else {
      // 直接设置值
      element.value = text;

      // 触发完整的事件链
      element.dispatchEvent(new Event('input', { bubbles: true }));
      element.dispatchEvent(new Event('change', { bubbles: true }));
      element.dispatchEvent(new Event('blur', { bubbles: true }));
    }

    return true;
  },

  /**
   * 清空输入框
   * @param {string} selector 输入框选择器
   */
  clearInput(selector) {
    const element = document.querySelector(selector);
    if (element) {
      element.focus();
      element.select();
      element.value = '';
      element.dispatchEvent(new Event('input', { bubbles: true }));
      element.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    }
    console.warn(`未找到输入框: ${selector}`);
    return false;
  },

  /**
   * 追加文本到输入框
   * @param {string} selector 输入框选择器
   * @param {string} text 要追加的文本
   */
  appendText(selector, text) {
    const element = document.querySelector(selector);
    if (element) {
      element.focus();
      element.value += text;
      element.dispatchEvent(new Event('input', { bubbles: true }));
      element.dispatchEvent(new Event('change', { bubbles: true }));
      return true;
    }
    console.warn(`未找到输入框: ${selector}`);
    return false;
  },

  // ==================== 表单操作类 ====================

  /**
   * 智能复选框操作
   * @param {string} selector 复选框选择器
   * @param {boolean} checked 是否选中
   */
  setCheckbox(selector, checked) {
    const element = document.querySelector(selector);
    if (element && element.type === 'checkbox') {
      if (element.checked !== checked) {
        element.click();
      }
      return true;
    }
    console.warn(`未找到复选框: ${selector}`);
    return false;
  },

  /**
   * 智能单选框操作
   * @param {string} selector 单选框选择器或值
   * @param {string} value 要选择的值（可选）
   */
  setRadio(selector, value = null) {
    let element;
    if (value) {
      // 按name和value查找
      element = document.querySelector(`input[name="${selector}"][value="${value}"]`);
    } else {
      // 直接按选择器查找
      element = document.querySelector(selector);
    }

    if (element && element.type === 'radio') {
      element.click();
      return true;
    }
    console.warn(`未找到单选框: ${selector}`);
    return false;
  },

  /**
   * 文件上传
   * @param {string} selector 文件输入框选择器
   * @param {string} filePath 文件路径（注意：浏览器安全限制）
   */
  uploadFile(selector, filePath) {
    const element = document.querySelector(selector);
    if (element && element.type === 'file') {
      // 注意：由于浏览器安全限制，无法直接设置文件路径
      // 这个函数主要用于触发文件选择对话框
      element.click();
      console.log(`触发文件选择: ${selector}`);
      return true;
    }
    console.warn(`未找到文件输入框: ${selector}`);
    return false;
  },

  // ==================== 页面导航类 ====================

  /**
   * 刷新页面
   * @param {boolean} force 是否强制刷新
   */
  refreshPage(force = false) {
    if (force) {
      window.location.reload(true);
    } else {
      window.location.reload();
    }
    return true;
  },

  /**
   * 页面后退
   */
  goBack() {
    window.history.back();
    return true;
  },

  /**
   * 页面前进
   */
  goForward() {
    window.history.forward();
    return true;
  },

  /**
   * 跳转到指定URL
   * @param {string} url 目标URL
   * @param {boolean} newTab 是否在新标签页打开
   */
  navigateTo(url, newTab = false) {
    if (newTab) {
      window.open(url, '_blank');
    } else {
      window.location.href = url;
    }
    return true;
  },

  // ==================== 元素状态检查类 ====================

  /**
   * 检查元素是否可见
   * @param {string} selector 元素选择器
   */
  isVisible(selector) {
    const element = document.querySelector(selector);
    if (!element) return false;

    const style = window.getComputedStyle(element);
    return style.display !== 'none' &&
           style.visibility !== 'hidden' &&
           style.opacity !== '0' &&
           element.offsetWidth > 0 &&
           element.offsetHeight > 0;
  },

  /**
   * 检查元素是否可点击
   * @param {string} selector 元素选择器
   */
  isClickable(selector) {
    const element = document.querySelector(selector);
    if (!element) return false;

    return !element.disabled &&
           this.isVisible(selector) &&
           window.getComputedStyle(element).pointerEvents !== 'none';
  },

  /**
   * 检查输入框是否为空
   * @param {string} selector 输入框选择器
   */
  isEmpty(selector) {
    const element = document.querySelector(selector);
    return !element || !element.value || element.value.trim() === '';
  },

  /**
   * 获取元素的所有属性
   * @param {string} selector 元素选择器
   */
  getElementInfo(selector) {
    const element = document.querySelector(selector);
    if (!element) return null;

    return {
      tagName: element.tagName,
      id: element.id,
      className: element.className,
      textContent: element.textContent.trim(),
      value: element.value || '',
      href: element.href || '',
      src: element.src || '',
      disabled: element.disabled,
      checked: element.checked,
      selected: element.selected,
      style: {
        display: window.getComputedStyle(element).display,
        visibility: window.getComputedStyle(element).visibility,
        opacity: window.getComputedStyle(element).opacity
      }
    };
  },

  // ==================== 高级操作类 ====================

  /**
   * 等待元素状态改变
   * @param {string} selector 元素选择器
   * @param {string} condition 等待条件：'visible', 'hidden', 'enabled', 'disabled'
   * @param {number} timeout 超时时间
   */
  waitForCondition(selector, condition, timeout = 10000) {
    return new Promise((resolve, reject) => {
      const startTime = Date.now();

      const checkCondition = () => {
        const element = document.querySelector(selector);
        let conditionMet = false;

        switch (condition) {
          case 'visible':
            conditionMet = element && this.isVisible(selector);
            break;
          case 'hidden':
            conditionMet = !element || !this.isVisible(selector);
            break;
          case 'enabled':
            conditionMet = element && !element.disabled;
            break;
          case 'disabled':
            conditionMet = element && element.disabled;
            break;
          case 'clickable':
            conditionMet = this.isClickable(selector);
            break;
        }

        if (conditionMet) {
          resolve(element);
        } else if (Date.now() - startTime > timeout) {
          reject(new Error(`等待条件超时: ${selector} ${condition}`));
        } else {
          setTimeout(checkCondition, 100);
        }
      };

      checkCondition();
    });
  },

  /**
   * 批量操作元素
   * @param {string} selector 元素选择器（会选择所有匹配的元素）
   * @param {string} action 操作类型：'click', 'hide', 'show', 'remove'
   * @param {number} delay 每个操作间的延迟
   */
  batchOperation(selector, action, delay = 100) {
    const elements = document.querySelectorAll(selector);
    if (elements.length === 0) {
      console.warn(`未找到元素: ${selector}`);
      return false;
    }

    elements.forEach((element, index) => {
      setTimeout(() => {
        switch (action) {
          case 'click':
            element.click();
            break;
          case 'hide':
            element.style.display = 'none';
            break;
          case 'show':
            element.style.display = '';
            break;
          case 'remove':
            element.remove();
            break;
        }
      }, index * delay);
    });

    return elements.length;
  },

  /**
   * 模拟拖拽操作
   * @param {string} sourceSelector 源元素选择器
   * @param {string} targetSelector 目标元素选择器
   */
  dragAndDrop(sourceSelector, targetSelector) {
    const source = document.querySelector(sourceSelector);
    const target = document.querySelector(targetSelector);

    if (!source || !target) {
      console.warn('拖拽元素未找到');
      return false;
    }

    // 创建拖拽事件
    const dragStartEvent = new DragEvent('dragstart', { bubbles: true });
    const dragOverEvent = new DragEvent('dragover', { bubbles: true });
    const dropEvent = new DragEvent('drop', { bubbles: true });
    const dragEndEvent = new DragEvent('dragend', { bubbles: true });

    source.dispatchEvent(dragStartEvent);
    target.dispatchEvent(dragOverEvent);
    target.dispatchEvent(dropEvent);
    source.dispatchEvent(dragEndEvent);

    return true;
  },

  /**
   * 截图元素（返回base64）
   * @param {string} selector 元素选择器
   */
  captureElement(selector) {
    const element = document.querySelector(selector);
    if (!element) {
      console.warn(`未找到元素: ${selector}`);
      return null;
    }

    // 使用html2canvas库（如果可用）
    if (typeof html2canvas !== 'undefined') {
      return html2canvas(element).then(canvas => {
        return canvas.toDataURL();
      });
    } else {
      console.warn('html2canvas库未加载，无法截图');
      return null;
    }
  },

  // ==================== 数据处理类 ====================

  /**
   * 提取表格数据
   * @param {string} tableSelector 表格选择器
   * @param {boolean} includeHeader 是否包含表头
   */
  extractTableData(tableSelector, includeHeader = true) {
    const table = document.querySelector(tableSelector);
    if (!table) {
      console.warn(`未找到表格: ${tableSelector}`);
      return null;
    }

    const data = [];
    const rows = table.querySelectorAll('tr');

    rows.forEach((row, index) => {
      if (!includeHeader && index === 0) return;

      const cells = row.querySelectorAll('td, th');
      const rowData = Array.from(cells).map(cell => cell.textContent.trim());
      data.push(rowData);
    });

    return data;
  },

  /**
   * 提取列表数据
   * @param {string} listSelector 列表选择器
   * @param {string} itemSelector 列表项选择器
   */
  extractListData(listSelector, itemSelector = 'li') {
    const list = document.querySelector(listSelector);
    if (!list) {
      console.warn(`未找到列表: ${listSelector}`);
      return null;
    }

    const items = list.querySelectorAll(itemSelector);
    return Array.from(items).map(item => item.textContent.trim());
  },

  /**
   * 提取所有链接
   * @param {string} containerSelector 容器选择器
   */
  extractLinks(containerSelector = 'body') {
    const container = document.querySelector(containerSelector);
    if (!container) return [];

    const links = container.querySelectorAll('a[href]');
    return Array.from(links).map(link => ({
      text: link.textContent.trim(),
      href: link.href,
      target: link.target || '_self'
    }));
  },

  /**
   * 提取所有图片信息
   * @param {string} containerSelector 容器选择器
   */
  extractImages(containerSelector = 'body') {
    const container = document.querySelector(containerSelector);
    if (!container) return [];

    const images = container.querySelectorAll('img');
    return Array.from(images).map(img => ({
      src: img.src,
      alt: img.alt || '',
      width: img.width,
      height: img.height,
      title: img.title || ''
    }));
  },

  // ==================== 页面监控类 ====================

  /**
   * 监控元素变化
   * @param {string} selector 元素选择器
   * @param {Function} callback 回调函数
   * @param {Object} options 监控选项
   */
  watchElement(selector, callback, options = {}) {
    const {
      childList = true,
      attributes = true,
      subtree = true,
      attributeOldValue = true,
      characterData = true
    } = options;

    const element = document.querySelector(selector);
    if (!element) {
      console.warn(`未找到元素: ${selector}`);
      return null;
    }

    const observer = new MutationObserver(callback);
    observer.observe(element, {
      childList,
      attributes,
      subtree,
      attributeOldValue,
      characterData
    });

    return observer;
  },

  /**
   * 监控页面标题变化
   * @param {Function} callback 回调函数
   */
  watchTitle(callback) {
    const observer = new MutationObserver(() => {
      callback(document.title);
    });

    observer.observe(document.querySelector('title'), {
      childList: true,
      characterData: true
    });

    return observer;
  },

  /**
   * 监控URL变化
   * @param {Function} callback 回调函数
   */
  watchURL(callback) {
    let currentURL = window.location.href;

    const checkURL = () => {
      if (window.location.href !== currentURL) {
        const oldURL = currentURL;
        currentURL = window.location.href;
        callback(currentURL, oldURL);
      }
    };

    const interval = setInterval(checkURL, 1000);
    return interval;
  },

  // ==================== 实用工具类 ====================

  /**
   * 生成随机字符串
   * @param {number} length 字符串长度
   * @param {string} charset 字符集
   */
  randomString(length = 8, charset = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789') {
    let result = '';
    for (let i = 0; i < length; i++) {
      result += charset.charAt(Math.floor(Math.random() * charset.length));
    }
    return result;
  },

  /**
   * 生成随机数字
   * @param {number} min 最小值
   * @param {number} max 最大值
   */
  randomNumber(min = 0, max = 100) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  },

  /**
   * 格式化日期
   * @param {Date} date 日期对象
   * @param {string} format 格式字符串
   */
  formatDate(date = new Date(), format = 'YYYY-MM-DD HH:mm:ss') {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    const hours = String(date.getHours()).padStart(2, '0');
    const minutes = String(date.getMinutes()).padStart(2, '0');
    const seconds = String(date.getSeconds()).padStart(2, '0');

    return format
      .replace('YYYY', year)
      .replace('MM', month)
      .replace('DD', day)
      .replace('HH', hours)
      .replace('mm', minutes)
      .replace('ss', seconds);
  },

  /**
   * 复制文本到剪贴板
   * @param {string} text 要复制的文本
   */
  copyToClipboard(text) {
    if (navigator.clipboard) {
      return navigator.clipboard.writeText(text);
    } else {
      // 降级方案
      const textArea = document.createElement('textarea');
      textArea.value = text;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand('copy');
      document.body.removeChild(textArea);
      return Promise.resolve();
    }
  },

  /**
   * 从剪贴板读取文本
   */
  readFromClipboard() {
    if (navigator.clipboard) {
      return navigator.clipboard.readText();
    } else {
      console.warn('浏览器不支持剪贴板读取');
      return Promise.resolve('');
    }
  },

  /**
   * 下载文本为文件
   * @param {string} content 文件内容
   * @param {string} filename 文件名
   * @param {string} mimeType MIME类型
   */
  downloadText(content, filename = 'download.txt', mimeType = 'text/plain') {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    return true;
  },

  /**
   * 全屏截图（需要权限）
   */
  captureScreen() {
    if (navigator.mediaDevices && navigator.mediaDevices.getDisplayMedia) {
      return navigator.mediaDevices.getDisplayMedia({ video: true })
        .then(stream => {
          const video = document.createElement('video');
          video.srcObject = stream;
          video.play();

          return new Promise(resolve => {
            video.addEventListener('loadedmetadata', () => {
              const canvas = document.createElement('canvas');
              canvas.width = video.videoWidth;
              canvas.height = video.videoHeight;
              const ctx = canvas.getContext('2d');
              ctx.drawImage(video, 0, 0);

              stream.getTracks().forEach(track => track.stop());
              resolve(canvas.toDataURL());
            });
          });
        });
    } else {
      console.warn('浏览器不支持屏幕捕获');
      return Promise.resolve(null);
    }
  }
};

// 导出函数库
if (typeof module !== 'undefined' && module.exports) {
  module.exports = WorkflowFunctions;
} else if (typeof window !== 'undefined') {
  window.WorkflowFunctions = WorkflowFunctions;
}
