// AUTO工作流 Content Script
// 负责DOM操作：点击、输入、数据提取等

class DOMOperator {
  constructor() {
    this.setupMessageListener();
  }
  
  setupMessageListener() {
    chrome.runtime.onMessage.addListener((request, _sender, sendResponse) => {
      switch (request.action) {
        case 'executeDOMOperation':
          this.executeDOMOperation(request.step, request.context)
            .then(result => sendResponse(result))
            .catch(error => sendResponse({ success: false, error: error.message }));
          return true; // 保持消息通道开放

        case 'ping':
          sendResponse({ success: true, message: 'Content script is ready' });
          return true;

        case 'getPageInfo':
          sendResponse({
            success: true,
            data: {
              url: window.location.href,
              title: document.title,
              readyState: document.readyState
            }
          });
          return true;

        case 'showUserConfirmation':
          console.log('🔍 [DEBUG] 收到用户确认请求:', request.data);
          showUserConfirmationModal(request.data)
            .then(result => {
              console.log('🔍 [DEBUG] 用户确认结果:', result);
              sendResponse(result);
            })
            .catch(error => {
              console.error('🔍 [ERROR] 用户确认异常:', error);
              sendResponse({ success: false, error: error.message });
            });
          return true;

        case 'startElementPicking':
          this.startElementPicking(request.pickerMode)
            .then(result => sendResponse(result))
            .catch(error => sendResponse({ success: false, error: error.message }));
          return true;

        default:
          sendResponse({ success: false, error: '未知操作' });
          return true;
      }
    });
  }
  
  async executeDOMOperation(step, context) {
    try {
      switch (step.type) {
        case 'click':
          return await this.executeClick(step, context);
        case 'input':
          return await this.executeInput(step, context);
        case 'extract':
          return await this.executeExtract(step, context);
        case 'script':
          return await this.executeScript(step, context);
        case 'api':
          return await this.executeApi(step, context);
        case 'enter':
          return await this.executeEnter(step, context);
        default:
          throw new Error(`不支持的操作类型: ${step.type}`);
      }
    } catch (error) {
      return { success: false, error: error.message };
    }
  }
  
  // 执行点击操作
  async executeClick(step, context) {
    const selector = this.resolveVariables(step.config.selector, context);

    // 如果需要hover触发，先执行hover
    if (step.config.needsHover && step.config.hoverTrigger) {
      await this.executeHover(step.config.hoverTrigger, context);
    }

    const element = await this.findElement(selector);

    if (!element) {
      throw new Error(`找不到元素: ${selector}`);
    }

    if (!this.isElementInteractable(element)) {
      throw new Error(`元素不可交互: ${selector}`);
    }

    // 滚动到元素可见
    element.scrollIntoView({ behavior: 'smooth', block: 'center' });

    // 等待一小段时间确保滚动完成
    await this.wait(500);

    // 执行点击
    try {
      if (typeof element.click === 'function') {
        element.click();
      } else {
        // 如果click方法不存在，使用事件模拟
        const clickEvent = new MouseEvent('click', {
          view: window,
          bubbles: true,
          cancelable: true
        });
        element.dispatchEvent(clickEvent);
      }
    } catch (error) {
      throw new Error(`点击元素失败: ${error.message}`);
    }

    return { success: true, message: `成功点击元素: ${selector}` };
  }
  
  // 执行输入操作
  async executeInput(step, context) {
    const selector = this.resolveVariables(step.config.selector, context);
    const text = this.resolveVariables(step.config.text, context);

    // 如果需要hover触发，先执行hover
    if (step.config.needsHover && step.config.hoverTrigger) {
      await this.executeHover(step.config.hoverTrigger, context);
    }

    const element = await this.findElement(selector);

    if (!element) {
      throw new Error(`找不到输入元素: ${selector}`);
    }

    if (!this.isElementInteractable(element)) {
      throw new Error(`输入元素不可交互: ${selector}`);
    }

    // 聚焦元素
    element.focus();

    // 清空现有内容
    element.value = '';
    element.dispatchEvent(new Event('input', { bubbles: true }));

    // 模拟逐字输入
    for (let i = 0; i < text.length; i++) {
      element.value += text[i];

      // 触发输入事件
      element.dispatchEvent(new Event('input', { bubbles: true }));

      // 短暂延迟模拟真实输入
      await this.wait(30);
    }

    // 触发change事件
    element.dispatchEvent(new Event('change', { bubbles: true }));

    return { success: true, message: `成功输入文本: ${text}` };
  }
  
  // 执行数据提取
  async executeExtract(step, context) {
    const selector = this.resolveVariables(step.config.selector, context);
    const attribute = step.config.attribute || 'textContent';

    // 如果需要hover触发，先执行hover
    if (step.config.needsHover && step.config.hoverTrigger) {
      await this.executeHover(step.config.hoverTrigger, context);
    }

    const element = await this.findElement(selector);

    if (!element) {
      throw new Error(`找不到要提取的元素: ${selector}`);
    }

    let extractedData;

    try {
      switch (attribute) {
        case 'textContent':
          extractedData = element.textContent ? element.textContent.trim() : '';
          break;
        case 'innerText':
          extractedData = element.innerText ? element.innerText.trim() : '';
          break;
        case 'innerHTML':
          extractedData = element.innerHTML || '';
          break;
        case 'value':
          extractedData = element.value || '';
          break;
        default:
          extractedData = element.getAttribute(attribute) || '';
      }
    } catch (error) {
      throw new Error(`提取数据失败: ${error.message}`);
    }

    return {
      success: true,
      data: extractedData,
      message: `成功提取数据: ${extractedData}`
    };
  }
  
  // 执行JS脚本
  async executeScript(step, context) {
    const script = this.resolveVariables(step.config.script, context);

    try {
      // 通过background script在页面上下文中执行脚本，传递上下文信息
      const response = await chrome.runtime.sendMessage({
        action: 'executePageScript',
        script: script,
        context: context
      });

      if (response.success) {
        return {
          success: true,
          data: response.result,
          newVars: response.newVars || {},
          newGlobalVars: response.newGlobalVars || {},
          message: '脚本执行成功'
        };
      } else {
        throw new Error(response.error);
      }
    } catch (error) {
      throw new Error(`脚本执行失败: ${error.message}`);
    }
  }

  
  // 执行回车操作
  async executeEnter(step, context) {
    const selector = step.config.selector;
    let element;

    if (selector) {
      const resolvedSelector = this.resolveVariables(selector, context);
      element = await this.findElement(resolvedSelector);
      if (!element) {
        throw new Error(`找不到元素: ${resolvedSelector}`);
      }
    } else {
      // 如果没有指定元素，使用当前焦点元素
      element = document.activeElement;
      if (!element || element === document.body) {
        throw new Error('没有找到焦点元素，请指定选择器');
      }
    }

    // 确保元素可交互
    if (!this.isElementInteractable(element)) {
      throw new Error('目标元素不可交互');
    }

    // 聚焦元素
    element.focus();

    // 创建回车键事件
    const enterEvent = new KeyboardEvent('keydown', {
      key: 'Enter',
      code: 'Enter',
      keyCode: 13,
      which: 13,
      bubbles: true,
      cancelable: true
    });

    element.dispatchEvent(enterEvent);

    // 也触发keyup事件
    const enterUpEvent = new KeyboardEvent('keyup', {
      key: 'Enter',
      code: 'Enter',
      keyCode: 13,
      which: 13,
      bubbles: true,
      cancelable: true
    });

    element.dispatchEvent(enterUpEvent);

    // 如果是表单元素，也触发submit事件
    if (element.form) {
      element.form.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true }));
    }

    return { success: true, message: '成功执行回车操作' };
  }
  
  // 查找元素（带等待机制）
  async findElement(selector, timeout = 10000) {
    const startTime = Date.now();

    while (Date.now() - startTime < timeout) {
      try {
        let element;

        // 支持多种选择器类型
        if (selector.startsWith('//')) {
          // XPath选择器
          const result = document.evaluate(
            selector,
            document,
            null,
            XPathResult.FIRST_ORDERED_NODE_TYPE,
            null
          );
          element = result.singleNodeValue;
        } else {
          // CSS选择器
          element = document.querySelector(selector);
        }

        if (element && this.isValidDOMElement(element)) {
          return element;
        }

        // 等待一小段时间后重试
        await this.wait(100);
      } catch (error) {
        console.error('元素查找失败:', error);
        await this.wait(100);
      }
    }

    return null;
  }

  // 检查是否为有效的DOM元素
  isValidDOMElement(element) {
    return element &&
           element.nodeType === Node.ELEMENT_NODE &&
           typeof element.tagName === 'string' &&
           element.ownerDocument === document;
  }

  // 检查元素是否可见和可交互
  isElementInteractable(element) {
    if (!this.isValidDOMElement(element)) return false;

    try {
      const rect = element.getBoundingClientRect();
      const style = window.getComputedStyle(element);

      return (
        rect.width > 0 &&
        rect.height > 0 &&
        style.visibility !== 'hidden' &&
        style.display !== 'none' &&
        !element.disabled
      );
    } catch (error) {
      console.error('检查元素可交互性失败:', error);
      return false;
    }
  }
  
  // 解析变量引用
  resolveVariables(text, context) {
    if (typeof text !== 'string') return text;
    
    return text.replace(/\{\{(\w+)\}\}/g, (match, varName) => {
      return context.variables[varName] || match;
    });
  }
  
  // 执行hover操作
  async executeHover(hoverTrigger, context) {
    const selector = this.resolveVariables(hoverTrigger, context);
    const element = await this.findElement(selector);

    if (!element) {
      throw new Error(`找不到hover触发元素: ${selector}`);
    }

    // 滚动到元素可见
    element.scrollIntoView({ behavior: 'smooth', block: 'center' });
    await this.wait(200);

    // 模拟鼠标悬停
    try {
      const mouseEnterEvent = new MouseEvent('mouseenter', {
        view: window,
        bubbles: true,
        cancelable: true
      });
      element.dispatchEvent(mouseEnterEvent);

      const mouseOverEvent = new MouseEvent('mouseover', {
        view: window,
        bubbles: true,
        cancelable: true
      });
      element.dispatchEvent(mouseOverEvent);

      // 等待hover效果生效
      await this.wait(500);

      console.log(`🎯 [DEBUG] 已触发hover: ${selector}`);
    } catch (error) {
      throw new Error(`触发hover失败: ${error.message}`);
    }
  }

  // 等待函数
  wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // 开始元素选择
  async startElementPicking(pickerMode = 'normal') {
    return new Promise((resolve, reject) => {
      let isSelecting = true;
      let overlay = null;
      let tooltip = null;
      let selectedElement = null;

      // CSS.escape 兼容性处理
      const cssEscape = window.CSS && window.CSS.escape ? window.CSS.escape : (value) => {
        return value.replace(/[!"#$%&'()*+,.\/:;<=>?@[\\\]^`{|}~]/g, '\\$&');
      };

      // 创建遮罩层
      const createOverlay = () => {
        overlay = document.createElement('div');
        overlay.style.cssText = `
          position: fixed;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          background: rgba(0, 0, 0, 0.1);
          z-index: 999999;
          cursor: default;
          pointer-events: none;
        `;
        overlay.id = 'element-picker-overlay';

        // 添加提示信息
        const hint = document.createElement('div');
        hint.style.cssText = `
          position: fixed;
          top: 50%;
          left: 50%;
          transform: translate(-50%, -50%);
          background: rgba(0, 0, 0, 0.8);
          color: white;
          padding: 20px 30px;
          border-radius: 10px;
          font-size: 16px;
          font-family: Arial, sans-serif;
          text-align: center;
          z-index: 1000000;
          pointer-events: none;
          box-shadow: 0 4px 20px rgba(0,0,0,0.3);
        `;
        const isHoverTriggerMode = pickerMode === 'hover-trigger';
        hint.innerHTML = `
          <div style="font-size: 18px; margin-bottom: 10px;">🎯 ${isHoverTriggerMode ? '选择触发元素' : '元素选择模式'}</div>
          <div>按住 <kbd style="background: #fff; color: #000; padding: 2px 6px; border-radius: 3px; font-weight: bold;">Ctrl</kbd> 键并移动鼠标选择${isHoverTriggerMode ? '触发hover的' : ''}元素</div>
          <div style="margin-top: 10px; font-size: 14px; opacity: 0.8;">${isHoverTriggerMode ? '选择需要鼠标悬停的父元素' : '按 ESC 键退出选择模式'}</div>
        `;

        overlay.appendChild(hint);
        document.body.appendChild(overlay);
      };

      // 创建提示框
      const createTooltip = () => {
        tooltip = document.createElement('div');
        tooltip.style.cssText = `
          position: fixed;
          background: #333;
          color: white;
          padding: 8px 12px;
          border-radius: 4px;
          font-size: 12px;
          font-family: monospace;
          z-index: 1000000;
          pointer-events: none;
          max-width: 300px;
          word-break: break-all;
          box-shadow: 0 2px 8px rgba(0,0,0,0.3);
        `;
        tooltip.id = 'element-picker-tooltip';
        document.body.appendChild(tooltip);
      };

      // 高亮元素
      const highlightElement = (element) => {
        // 移除之前的高亮
        document.querySelectorAll('.element-picker-highlight').forEach(el => {
          el.classList.remove('element-picker-highlight');
        });

        if (element && element !== document.body && element !== document.documentElement) {
          element.classList.add('element-picker-highlight');

          // 添加高亮样式
          if (!document.getElementById('element-picker-styles')) {
            const style = document.createElement('style');
            style.id = 'element-picker-styles';
            style.textContent = `
              .element-picker-highlight {
                outline: 2px solid #ff6b6b !important;
                outline-offset: 1px !important;
                background-color: rgba(255, 107, 107, 0.1) !important;
              }
            `;
            document.head.appendChild(style);
          }
        }
      };

      // 生成选择器
      const generateSelector = (element) => {
        if (!element || element === document.body || element === document.documentElement) {
          return null;
        }

        // 优先使用ID
        if (element.id && element.id.trim()) {
          const idSelector = `#${cssEscape(element.id)}`;
          try {
            if (document.querySelectorAll(idSelector).length === 1) {
              return idSelector;
            }
          } catch (e) {
            // ID包含特殊字符，继续其他方法
          }
        }

        // 使用class组合
        if (element.className && typeof element.className === 'string') {
          const classes = element.className.trim().split(/\s+/).filter(cls =>
            cls && !cls.startsWith('element-picker-') && cls.length > 0
          );
          if (classes.length > 0) {
            try {
              const classSelector = `.${classes.map(cls => cssEscape(cls)).join('.')}`;
              if (document.querySelectorAll(classSelector).length === 1) {
                return classSelector;
              }
            } catch (e) {
              // class包含特殊字符，继续其他方法
            }
          }
        }

        // 使用标签名 + 属性
        let selector = element.tagName.toLowerCase();

        // 添加有用的属性
        const attrs = ['name', 'type', 'placeholder', 'title', 'alt', 'data-testid', 'data-id'];
        for (const attr of attrs) {
          const value = element.getAttribute(attr);
          if (value && value.trim()) {
            try {
              const attrSelector = `${selector}[${attr}="${cssEscape(value)}"]`;
              if (document.querySelectorAll(attrSelector).length === 1) {
                return attrSelector;
              }
            } catch (e) {
              // 属性值包含特殊字符，继续
            }
          }
        }

        // 使用文本内容（对于短文本）
        if (element.textContent && element.textContent.trim().length > 0 && element.textContent.trim().length < 50) {
          const text = element.textContent.trim();
          try {
            const textSelector = `${selector}:contains("${text}")`;
            // 注意：:contains不是标准CSS选择器，但在某些情况下有用
            // 这里我们用XPath代替
            const xpath = `//${selector}[contains(text(), "${text}")]`;
            return xpath;
          } catch (e) {
            // 继续其他方法
          }
        }

        // 使用nth-child
        const parent = element.parentElement;
        if (parent) {
          const siblings = Array.from(parent.children);
          const index = siblings.indexOf(element) + 1;
          selector += `:nth-child(${index})`;

          // 如果父元素有ID或class，添加父元素选择器
          if (parent.id) {
            try {
              const parentSelector = `#${cssEscape(parent.id)}`;
              return `${parentSelector} > ${selector}`;
            } catch (e) {
              // 继续
            }
          }

          if (parent.className && typeof parent.className === 'string') {
            const parentClasses = parent.className.trim().split(/\s+/).filter(cls =>
              cls && !cls.startsWith('element-picker-') && cls.length > 0
            );
            if (parentClasses.length > 0) {
              try {
                const parentSelector = `.${parentClasses.map(cls => cssEscape(cls)).join('.')}`;
                return `${parentSelector} > ${selector}`;
              } catch (e) {
                // 继续
              }
            }
          }
        }

        return selector || element.tagName.toLowerCase();
      };

      // 鼠标移动事件
      const onMouseMove = (e) => {
        if (!isSelecting) return;

        // 只有按住Ctrl键时才激活元素选择
        if (!e.ctrlKey) {
          // 清除高亮
          document.querySelectorAll('.element-picker-highlight').forEach(el => {
            el.classList.remove('element-picker-highlight');
          });
          tooltip.textContent = '按住 Ctrl 键并移动鼠标选择元素';
          tooltip.style.left = (e.clientX + 10) + 'px';
          tooltip.style.top = (e.clientY - 30) + 'px';
          return;
        }

        const element = document.elementFromPoint(e.clientX, e.clientY);
        if (element && element !== overlay && element !== tooltip) {
          highlightElement(element);
          selectedElement = element;

          // 更新提示框
          const selector = generateSelector(element);
          tooltip.textContent = `${selector || element.tagName.toLowerCase()} (Ctrl+点击选择)`;
          tooltip.style.left = (e.clientX + 10) + 'px';
          tooltip.style.top = (e.clientY - 30) + 'px';

          // 调试信息
          console.log('🎯 [DEBUG] 鼠标悬停元素:', {
            tagName: element.tagName,
            id: element.id,
            className: element.className,
            selector: selector
          });
        } else {
          // 如果鼠标在遮罩或提示框上，清除高亮但保持selectedElement
          document.querySelectorAll('.element-picker-highlight').forEach(el => {
            el.classList.remove('element-picker-highlight');
          });
          tooltip.textContent = '按住 Ctrl 键并移动鼠标选择元素';
        }
      };

      // 点击事件
      const onClick = (e) => {
        if (!isSelecting) return;

        // 只有按住Ctrl键时才允许选择
        if (!e.ctrlKey) {
          return; // 不阻止默认行为，让用户正常操作页面
        }

        e.preventDefault();
        e.stopPropagation();

        // 获取当前鼠标位置的元素
        const clickedElement = document.elementFromPoint(e.clientX, e.clientY);

        // 确保我们有一个有效的元素（不是遮罩层或提示框）
        const targetElement = clickedElement && clickedElement !== overlay && clickedElement !== tooltip
          ? clickedElement
          : selectedElement;

        console.log('🎯 [DEBUG] Ctrl+点击事件:', {
          clickedElement: clickedElement?.tagName,
          selectedElement: selectedElement?.tagName,
          targetElement: targetElement?.tagName,
          isOverlay: clickedElement === overlay,
          isTooltip: clickedElement === tooltip
        });

        cleanup();

        if (targetElement) {
          const selector = generateSelector(targetElement);
          console.log('🎯 [DEBUG] 生成的选择器:', selector);
          if (selector) {
            // 选择完成后，切换回配置页面
            chrome.runtime.sendMessage({
              action: 'switchToConfigPage'
            }).catch(error => {
              console.log('切换页面失败，但选择器已生成:', error);
            });

            resolve({ success: true, selector: selector });
          } else {
            reject(new Error('无法生成有效的选择器'));
          }
        } else {
          console.log('🎯 [ERROR] 未选择任何元素');
          reject(new Error('未选择任何元素'));
        }
      };

      // 键盘事件（ESC取消）
      const onKeyDown = (e) => {
        if (e.key === 'Escape') {
          e.preventDefault();
          cleanup();
          reject(new Error('用户取消选择'));
        }
      };

      // 清理函数
      const cleanup = () => {
        isSelecting = false;

        // 移除事件监听器
        document.removeEventListener('mousemove', onMouseMove, true);
        document.removeEventListener('click', onClick, true);
        document.removeEventListener('keydown', onKeyDown, true);

        // 移除高亮
        document.querySelectorAll('.element-picker-highlight').forEach(el => {
          el.classList.remove('element-picker-highlight');
        });

        // 移除样式
        const style = document.getElementById('element-picker-styles');
        if (style) {
          style.remove();
        }

        // 移除遮罩和提示框
        if (overlay) {
          overlay.remove();
          overlay = null;
        }
        if (tooltip) {
          tooltip.remove();
          tooltip = null;
        }
      };

      // 初始化
      createOverlay();
      createTooltip();

      // 添加事件监听器
      document.addEventListener('mousemove', onMouseMove, true);
      document.addEventListener('click', onClick, true);
      document.addEventListener('keydown', onKeyDown, true);

      // 显示初始提示
      const isHoverTriggerMode = pickerMode === 'hover-trigger';
      tooltip.textContent = isHoverTriggerMode
        ? '按住 Ctrl 键选择触发hover的元素，点击确认，按ESC取消'
        : '按住 Ctrl 键并移动鼠标选择元素，点击确认，按ESC取消';
      tooltip.style.left = '20px';
      tooltip.style.top = '20px';

      console.log(`🎯 [DEBUG] 元素选择器已初始化，模式: ${pickerMode}`);
    });
  }

  // 执行域内API调用
  async executeApi(step, context) {
    const config = step.config;

    try {
      // 替换变量
      const url = this.resolveVariables(config.url, context);
      const method = config.method || 'GET';
      const contentType = config.contentType || 'application/json';

      if (!url) {
        return { success: false, error: 'API地址不能为空' };
      }

      // 处理请求头
      let headers = { ...config.headers };

      // 替换请求头中的变量
      for (const [key, value] of Object.entries(headers)) {
        if (typeof value === 'string') {
          headers[key] = this.resolveVariables(value, context);
        }
      }

      // 设置Content-Type（如果没有手动设置）
      if (!headers['Content-Type'] && !headers['content-type']) {
        headers['Content-Type'] = contentType;
      }

      // 处理请求数据
      let requestData = null;
      if (config.data && config.data.trim()) {
        const dataStr = this.resolveVariables(config.data, context);

        if (contentType === 'application/json') {
          try {
            requestData = JSON.parse(dataStr);
          } catch (e) {
            return { success: false, error: `JSON数据格式错误: ${e.message}` };
          }
        } else if (contentType === 'application/x-www-form-urlencoded') {
          // 表单数据保持字符串格式
          requestData = dataStr;
        } else {
          // 其他类型直接使用字符串
          requestData = dataStr;
        }
      }

      // 构建fetch选项
      const fetchOptions = {
        method: method,
        headers: headers,
        credentials: 'include' // 域内调用包含Cookie
      };

      // 添加请求体（GET和HEAD请求不需要body）
      if (requestData && !['GET', 'HEAD'].includes(method.toUpperCase())) {
        if (contentType === 'application/json') {
          fetchOptions.body = JSON.stringify(requestData);
        } else {
          fetchOptions.body = requestData;
        }
      }

      // 发送请求
      const response = await fetch(url, fetchOptions);

      // 获取响应数据
      const responseText = await response.text();
      let responseData;

      try {
        // 尝试解析为JSON
        responseData = JSON.parse(responseText);
      } catch (e) {
        // 如果不是JSON，保持原始文本
        responseData = responseText;
      }

      // 构建结果对象
      const result = {
        status: response.status,
        statusText: response.statusText,
        headers: Object.fromEntries(response.headers.entries()),
        data: responseData,
        url: response.url
      };

      // 保存结果到变量
      if (config.resultVariable) {
        context.variables[config.resultVariable] = result;
      }

      if (response.ok) {
        return {
          success: true,
          message: `域内API调用成功 (${response.status})`,
          data: result
        };
      } else {
        return {
          success: false,
          error: `域内API调用失败: ${response.status} ${response.statusText}`,
          data: result
        };
      }

    } catch (error) {
      return {
        success: false,
        error: `域内API调用异常: ${error.message}`
      };
    }
  }

}

// 显示用户确认模态框（全局函数）
async function showUserConfirmationModal(data) {
  console.log('🔍 [DEBUG] 开始显示用户确认模态框:', data);

  return new Promise((resolve, reject) => {
    try {
      // 创建模态框HTML
      const modalHtml = `
        <div id="userConfirmationModal" style="
          position: fixed;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          background: rgba(0, 0, 0, 0.5);
          z-index: 10000;
          display: flex;
          align-items: center;
          justify-content: center;
          font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
        ">
          <div style="
            background: white;
            border-radius: 8px;
            padding: 24px;
            max-width: 500px;
            width: 90%;
            box-shadow: 0 4px 20px rgba(0, 0, 0, 0.15);
          ">
            <div style="
              display: flex;
              align-items: center;
              margin-bottom: 16px;
            ">
              <div style="
                width: 40px;
                height: 40px;
                background: #f0f9ff;
                border-radius: 50%;
                display: flex;
                align-items: center;
                justify-content: center;
                margin-right: 12px;
              ">
                <span style="font-size: 20px;">🤔</span>
              </div>
              <h3 style="
                margin: 0;
                font-size: 18px;
                font-weight: 600;
                color: #1f2937;
              ">需要人工确认</h3>
            </div>

            <div style="margin-bottom: 20px; color: #4b5563; line-height: 1.5;">
              <p style="margin: 0 0 12px 0;">
                <strong>步骤：</strong>${data.stepName}
              </p>
              <p style="margin: 0 0 12px 0;">
                <strong>条件：</strong>${data.condition}
              </p>
              <p style="margin: 0 0 12px 0;">
                <strong>判断结果：</strong>
                <span style="
                  padding: 2px 8px;
                  border-radius: 4px;
                  font-weight: 500;
                  ${data.result ? 'background: #dcfce7; color: #166534;' : 'background: #fee2e2; color: #dc2626;'}
                ">${data.result ? 'True' : 'False'}</span>
              </p>
              <p style="margin: 0 0 12px 0;">
                <strong>时间：</strong>${data.timestamp}
              </p>
            </div>

            <div style="margin-bottom: 20px; padding: 12px; background: #f9fafb; border-radius: 6px; border-left: 4px solid #3b82f6;">
              <p style="margin: 0; color: #1f2937; font-weight: 500;">
                是否继续执行工作流？
              </p>
            </div>

            <div style="
              display: flex;
              gap: 12px;
              justify-content: flex-end;
            ">
              <button id="confirmContinue" style="
                padding: 8px 16px;
                background: #3b82f6;
                color: white;
                border: none;
                border-radius: 6px;
                font-weight: 500;
                cursor: pointer;
                transition: background 0.2s;
              ">继续执行</button>
              <button id="confirmStop" style="
                padding: 8px 16px;
                background: #ef4444;
                color: white;
                border: none;
                border-radius: 6px;
                font-weight: 500;
                cursor: pointer;
                transition: background 0.2s;
              ">终止流程</button>
              <button id="confirmDetails" style="
                padding: 8px 16px;
                background: #6b7280;
                color: white;
                border: none;
                border-radius: 6px;
                font-weight: 500;
                cursor: pointer;
                transition: background 0.2s;
              ">查看详情</button>
            </div>
          </div>
        </div>
      `;

      // 添加模态框到页面
      const modalElement = document.createElement('div');
      modalElement.innerHTML = modalHtml;
      document.body.appendChild(modalElement);

      console.log('🔍 [DEBUG] 模态框已添加到页面');

      // 添加按钮事件监听器
      const continueBtn = document.getElementById('confirmContinue');
      const stopBtn = document.getElementById('confirmStop');
      const detailsBtn = document.getElementById('confirmDetails');

      if (!continueBtn || !stopBtn || !detailsBtn) {
        const error = new Error('模态框按钮元素未找到');
        console.error('🔍 [ERROR]', error);
        document.body.removeChild(modalElement);
        reject(error);
        return;
      }

      console.log('🔍 [DEBUG] 按钮事件监听器准备绑定');

      // 添加键盘事件监听
      const handleKeyPress = (e) => {
        if (e.key === 'Enter') {
          continueBtn.click();
        } else if (e.key === 'Escape') {
          stopBtn.click();
        }
      };

      document.addEventListener('keydown', handleKeyPress);

      // 清理函数
      let cleanup = () => {
        document.removeEventListener('keydown', handleKeyPress);
        if (modalElement && modalElement.parentNode) {
          document.body.removeChild(modalElement);
        }
      };

      continueBtn.addEventListener('click', () => {
        console.log('🔍 [DEBUG] 用户点击继续执行');
        cleanup();
        resolve({ success: true, userDecision: 'continue' });
      });

      stopBtn.addEventListener('click', () => {
        console.log('🔍 [DEBUG] 用户点击终止流程');
        cleanup();
        resolve({ success: true, userDecision: 'stop' });
      });

      detailsBtn.addEventListener('click', () => {
        // 显示详细信息
        alert(`详细信息：\n\n左值：${data.leftValue}\n操作符：${data.operator}\n右值：${data.rightValue}\n结果：${data.result}\n\n当前页面：${window.location.href}`);
      });

      console.log('🔍 [DEBUG] 用户确认模态框初始化完成，等待用户操作...');

    } catch (error) {
      console.error('🔍 [ERROR] 模态框创建失败:', error);
      reject(error);
    }
  });
}

// 初始化DOM操作器
const domOperator = new DOMOperator();
