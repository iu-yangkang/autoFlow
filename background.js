// AUTO工作流 Background Script
// 负责工作流调度、变量管理、网页对象管理、API调用处理

class WorkflowManager {
  constructor() {
    console.log('🔍 [DEBUG] WorkflowManager构造函数被调用 - 时间:', new Date().toISOString());
    console.log('🔍 [DEBUG] 调用栈:', new Error().stack);

    this.workflows = new Map();
    this.globalVars = new Map();
    this.pageObjects = new Map();
    this.executionContext = new Map();
    this.isExecuting = false;

    // 优化：添加缓存减少频繁转换（保持原始逻辑不变）
    this.globalVarsCache = null;
    this.cacheInvalid = true;

    // 添加初始化状态标记
    this.isInitialized = false;
    this.initializationPromise = this.initializeStorage();
  }

  async initializeStorage() {
    try {
      console.log('🔍 [DEBUG] 开始初始化存储...');
      const result = await chrome.storage.local.get(['globalVars']);
      console.log('🔍 [DEBUG] 从storage读取的原始数据:', result);

      if (result.globalVars) {
        this.globalVars = new Map(Object.entries(result.globalVars));
        console.log('🔍 [DEBUG] 初始化后的globalVars Map:', this.globalVars);
        console.log('🔍 [DEBUG] Map大小:', this.globalVars.size);
      } else {
        console.log('🔍 [DEBUG] storage中没有globalVars数据，使用空Map');
      }

      // 标记初始化完成
      this.isInitialized = true;
      this.cacheInvalid = true; // 确保缓存重新生成
      console.log('🔍 [DEBUG] 存储初始化完成');
    } catch (error) {
      console.error('初始化存储失败:', error);
      this.isInitialized = true; // 即使失败也标记为完成，避免永久等待
    }
  }

  async saveGlobalVars() {
    try {
      const varsObj = Object.fromEntries(this.globalVars);
      console.log('🔍 [DEBUG] 保存全局变量到storage:', varsObj);
      console.log('🔍 [DEBUG] 当前Map大小:', this.globalVars.size);
      console.log('🔍 [DEBUG] 调用栈:', new Error().stack);
      await chrome.storage.local.set({ globalVars: varsObj });
      console.log('🔍 [DEBUG] 保存完成');
    } catch (error) {
      console.error('保存全局变量失败:', error);
    }
  }

  // 设置全局变量
  setGlobalVar(name, value) {
    const oldValue = this.globalVars.get(name);
    this.globalVars.set(name, value);

    // 优化：使缓存失效（保持原始逻辑不变）
    this.cacheInvalid = true;

    this.saveGlobalVars();

    // 优化：通知相关页面变量已更新（保持原始逻辑不变）
    this.notifyGlobalVarChange('set', name, value, oldValue);
  }

  // 删除全局变量
  removeGlobalVar(name) {
    const oldValue = this.globalVars.get(name);
    const deleted = this.globalVars.delete(name);
    if (deleted) {
      // 优化：使缓存失效（保持原始逻辑不变）
      this.cacheInvalid = true;

      this.saveGlobalVars();

      // 优化：通知相关页面变量已删除（保持原始逻辑不变）
      this.notifyGlobalVarChange('remove', name, undefined, oldValue);
    }
  }

  // 获取全局变量
  getGlobalVar(name) {
    return this.globalVars.get(name);
  }

  // 获取所有全局变量
  async getAllGlobalVars() {
    console.log('🔍 [DEBUG] getAllGlobalVars被调用');
    console.log('🔍 [DEBUG] 初始化状态:', this.isInitialized);

    // 如果还没初始化完成，等待初始化
    if (!this.isInitialized) {
      console.log('🔍 [DEBUG] 等待初始化完成...');
      await this.initializationPromise;
    }

    console.log('🔍 [DEBUG] 当前globalVars Map:', this.globalVars);
    console.log('🔍 [DEBUG] Map大小:', this.globalVars.size);
    console.log('🔍 [DEBUG] 缓存状态 - cacheInvalid:', this.cacheInvalid, 'globalVarsCache:', this.globalVarsCache);

    // 优化：使用缓存减少频繁的Map到Object转换（保持原始逻辑不变）
    if (this.cacheInvalid || !this.globalVarsCache) {
      this.globalVarsCache = Object.fromEntries(this.globalVars);
      this.cacheInvalid = false;
      console.log('🔍 [DEBUG] 重新生成缓存:', this.globalVarsCache);
    }

    console.log('🔍 [DEBUG] 返回的全局变量:', this.globalVarsCache);
    return this.globalVarsCache;
  }

  // 优化：通知全局变量变化（不改变原始逻辑）
  notifyGlobalVarChange(action, name, newValue, oldValue) {
    // 获取所有扩展页面（config页面、popup等）
    chrome.runtime.sendMessage({
      action: 'globalVarChanged',
      data: {
        action: action, // 'set' 或 'remove'
        name: name,
        newValue: newValue,
        oldValue: oldValue,
        allVars: this.getAllGlobalVars()
      }
    }).catch(error => {
      // 忽略没有监听器的错误，这是正常的
      if (!error.message.includes('Could not establish connection')) {
        console.warn('通知全局变量变化失败:', error);
      }
    });
  }

  // 创建执行上下文
  createExecutionContext(workflowId) {
    this.executionContext.set(workflowId, {
      variables: new Map(this.globalVars),
      pageObjects: new Map(),
      currentStep: 0,
      startTime: Date.now()
    });
  }

  // 获取执行上下文
  getExecutionContext(workflowId) {
    return this.executionContext.get(workflowId);
  }

  // 清理执行上下文
  clearExecutionContext(workflowId, autoClosePages = false) {
    const context = this.executionContext.get(workflowId);
    if (context && context.pageObjects && autoClosePages) {
      // 只有在设置了自动关闭时才清理页面对象
      for (const [pageId, tabId] of context.pageObjects) {
        try {
          chrome.tabs.remove(tabId);
        } catch (error) {
          console.warn(`清理页面对象失败: ${pageId}`, error);
        }
      }
    }
    this.executionContext.delete(workflowId);
  }

  // 获取页面对象（用于元素选择器）
  getPageObject(pageVariable) {
    // 从当前执行上下文中查找页面对象
    for (const [workflowId, context] of this.executionContext) {
      if (context.pageObjects && context.pageObjects.has(pageVariable)) {
        const tabId = context.pageObjects.get(pageVariable);
        return {
          tabId: tabId,
          url: null // 可以后续扩展获取URL
        };
      }
    }

    // 如果没有找到，返回null
    return null;
  }
}

// 全局工作流管理器实例
console.log('🔍 [DEBUG] 创建WorkflowManager实例 - 时间:', new Date().toISOString());
const workflowManager = new WorkflowManager();

// 监听来自popup和config页面的消息
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  // 异步处理消息
  handleMessage(request, sender, sendResponse).catch(error => {
    console.error('消息处理失败:', error);
    sendResponse({ success: false, error: error.message });
  });
  return true; // 保持消息通道开放
});

// 存储确认监听器
const confirmationListeners = new Map();

async function handleMessage(request, sender, sendResponse) {
  try {
    switch (request.action) {
      case 'setGlobalVar':
        workflowManager.setGlobalVar(request.name, request.value);
        sendResponse({ success: true });
        break;

      case 'removeGlobalVar':
        workflowManager.removeGlobalVar(request.name);
        sendResponse({ success: true });
        break;

      case 'getGlobalVars':
        const vars = await workflowManager.getAllGlobalVars();
        sendResponse({ success: true, data: vars });
        break;

      case 'executeWorkflow':
        const result = await executeWorkflow(request.workflow);
        sendResponse(result);
        break;

      case 'stopWorkflow':
        stopWorkflow(request.workflowId);
        sendResponse({ success: true });
        break;

      case 'getExecutionLogs':
        const logs = executionLogger.getLogs();
        sendResponse({ success: true, data: logs });
        break;

      case 'executePageScript':
        // 如果有上下文信息，需要重新构建上下文对象
        let scriptContext = null;
        if (request.context) {
          scriptContext = {
            variables: new Map(Object.entries(request.context.variables || {}))
          };
        }

        executePageScript(request.script, request.tabId, sender.tab?.id, scriptContext)
          .then(result => sendResponse(result))
          .catch(error => sendResponse({ success: false, error: error.message }));
        return true; // 保持消息通道开放

      case 'setupConfirmationListener':
        setupConfirmationListener(request.confirmationId);
        sendResponse({ success: true });
        break;

      case 'confirmationResult':
        handleConfirmationResult(request.confirmationId, request.confirmed, sender);
        sendResponse({ success: true });
        break;

      case 'getPageObject':
        const pageObj = workflowManager.getPageObject(request.pageVariable);
        if (pageObj) {
          sendResponse({ success: true, tabId: pageObj.tabId, url: pageObj.url });
        } else {
          sendResponse({ success: false, error: `页面对象 "${request.pageVariable}" 不存在` });
        }
        break;

      case 'openPageForPicker':
        openPageForPicker(request.url, request.pageVariable)
          .then(result => sendResponse(result))
          .catch(error => sendResponse({ success: false, error: error.message }));
        return true; // 保持消息通道开放

      case 'switchToConfigPage':
        switchToConfigPage()
          .then(result => sendResponse(result))
          .catch(error => sendResponse({ success: false, error: error.message }));
        return true; // 保持消息通道开放

      default:
        sendResponse({ success: false, error: '未知操作' });
    }
  } catch (error) {
    console.error('处理消息失败:', error);
    sendResponse({ success: false, error: error.message });
  }
}

// 设置确认监听器
function setupConfirmationListener(confirmationId) {
  console.log('设置确认监听器:', confirmationId);

  // 设置超时清理（5分钟）
  const timeoutId = setTimeout(() => {
    confirmationListeners.delete(confirmationId);
    // 清理存储
    chrome.storage.local.remove([
      `confirmation_${confirmationId}`,
      `execution_request_${confirmationId}`
    ]);
    console.log('确认监听器超时清理:', confirmationId);
  }, 5 * 60 * 1000);

  confirmationListeners.set(confirmationId, { timeoutId });
}

// 处理确认结果
async function handleConfirmationResult(confirmationId, confirmed, sender) {
  console.log('收到确认结果:', confirmationId, confirmed);

  // 清理监听器
  const listener = confirmationListeners.get(confirmationId);
  if (listener) {
    clearTimeout(listener.timeoutId);
    confirmationListeners.delete(confirmationId);
  }

  // 关闭确认标签页
  if (sender.tab && sender.tab.id) {
    try {
      await chrome.tabs.remove(sender.tab.id);
    } catch (error) {
      console.warn('关闭确认标签页失败:', error);
    }
  }

  if (confirmed) {
    // 用户确认执行，从存储中获取工作流数据并执行
    try {
      const result = await chrome.storage.local.get(`execution_request_${confirmationId}`);
      const executionData = result[`execution_request_${confirmationId}`];

      if (executionData && executionData.workflow) {
        // 重新加载最新的全局变量
        const globalVars = workflowManager.getAllGlobalVars();
        executionData.workflow.globalVars = globalVars;

        // 执行工作流
        console.log('开始执行工作流:', executionData.workflow.name);
        const executionResult = await executeWorkflow(executionData.workflow);
        console.log('工作流执行结果:', executionResult);

        // 可以在这里添加通知或其他后续处理
        if (executionResult.success) {
          // 显示成功通知
          chrome.notifications?.create({
            type: 'basic',
            iconUrl: 'icons/icon48.png',
            title: 'AUTO工作流',
            message: `工作流 "${executionData.workflow.name}" 执行完成`
          });
        } else {
          // 显示失败通知
          chrome.notifications?.create({
            type: 'basic',
            iconUrl: 'icons/icon48.png',
            title: 'AUTO工作流',
            message: `工作流执行失败: ${executionResult.error}`
          });
        }
      }
    } catch (error) {
      console.error('执行工作流失败:', error);
    }
  }

  // 清理存储
  chrome.storage.local.remove([
    `confirmation_${confirmationId}`,
    `execution_request_${confirmationId}`
  ]);
}

// 执行工作流
async function executeWorkflow(workflow) {
  if (workflowManager.isExecuting) {
    return { success: false, error: '已有工作流正在执行' };
  }

  // 立即设置执行状态，防止并发执行
  workflowManager.isExecuting = true;

  // 验证工作流
  const validationErrors = validateWorkflow(workflow);
  if (validationErrors.length > 0) {
    return {
      success: false,
      error: '工作流验证失败:\n' + validationErrors.join('\n')
    };
  }

  const workflowId = Date.now().toString();
  // 执行状态已在前面设置，这里不需要重复设置
  executionLogger.clear();
  executionLogger.enableRealtime(); // 启用实时日志

  try {
    executionLogger.info('Workflow execution started', { workflowId, stepCount: workflow.steps.length });
    workflowManager.createExecutionContext(workflowId);

    for (let i = 0; i < workflow.steps.length; i++) {
      const step = workflow.steps[i];
      const context = workflowManager.getExecutionContext(workflowId);
      context.currentStep = i;

      // 清理步骤名称，移除HTML标签、换行符、问号和多余空白
      const cleanStepName = step.name ?
        step.name
          .replace(/<[^>]*>/g, '')           // 移除HTML标签
          .replace(/&[^;]+;/g, '')           // 移除HTML实体
          .replace(/[\r\n\t]/g, ' ')         // 将换行符和制表符替换为空格
          .replace(/\?+/g, '')               // 移除问号
          .replace(/\s+/g, ' ')              // 将多个空格合并为一个
          .trim()                            // 移除首尾空白
          .substring(0, 50)                  // 限制长度为50字符
        : `步骤${i + 1}`;
      const stepDescription = step.description ? ` - ${step.description}` : '';
      executionLogger.info(`Executing step ${i + 1}: ${cleanStepName}${stepDescription}`, step.config);

      const result = await executeStep(step, workflowId);
      if (!result.success) {
        executionLogger.error(`Step ${i + 1} failed`, result.error);
        throw new Error(`步骤 ${i + 1} 执行失败: ${result.error}`);
      }

      executionLogger.info(`Step ${i + 1} completed successfully`, result.data);

      // 检查是否需要停止工作流
      if (result.stopWorkflow || result.terminateWorkflow) {
        const actionType = result.terminateWorkflow ? '终止' : '停止';
        executionLogger.info(`Workflow ${actionType} by step ${i + 1}: ${result.message}`);
        return {
          success: true,
          message: `工作流在步骤 ${i + 1} 处${actionType}: ${result.message}`,
          stoppedAt: i + 1,
          totalSteps: workflow.steps.length,
          terminated: result.terminateWorkflow || false
        };
      }
    }

    executionLogger.info('Workflow execution completed');

    // 检查是否有需要自动关闭的页面
    const hasAutoClosePages = workflow.steps.some(step =>
      step.type === 'closePage' && step.config.autoClose
    );

    return { success: true, message: '工作流执行完成', logs: executionLogger.getLogs() };

  } catch (error) {
    executionLogger.error('Workflow execution failed', error.message);
    console.error('工作流执行失败:', error);
    return { success: false, error: error.message, logs: executionLogger.getLogs() };
  } finally {
    // 检查是否需要自动关闭页面
    const hasAutoClosePages = workflow.steps.some(step =>
      step.type === 'closePage' && step.config.autoClose
    );
    workflowManager.clearExecutionContext(workflowId, hasAutoClosePages);
    workflowManager.isExecuting = false;
    executionLogger.disableRealtime(); // 禁用实时日志
  }
}

// 执行单个步骤
async function executeStep(step, workflowId) {
  const context = workflowManager.getExecutionContext(workflowId);

  try {
    switch (step.type) {
      case 'openPage':
        return await executeOpenPage(step, context);
      case 'wait':
        return await executeWait(step, context);
      case 'api':
        return await executeApiCall(step, context);
      case 'closePage':
        return await executeClosePage(step, context);
      case 'log':
        return await executeLog(step, context);
      case 'condition':
        return await executeCondition(step, context);

      case 'dingding':
        return await executeDingDingNotification(step, context);
      case 'externalApi':
        return await executeExternalApi(step, context);
      case 'condition':
        return await executeCondition(step, context);
      case 'returnToPage':
        return await executeReturnToPage(step, context);
      case 'terminateWorkflow':
        return await executeTerminateWorkflow(step, context);
      default:
        // DOM操作类型，发送到content script执行
        return await executeDOMOperation(step, context);
    }
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// 执行打开页面
async function executeOpenPage(step, context) {
  try {
    const url = resolveVariables(step.config.url, context);
    let tab;

    // 检查是否已经有工作流窗口
    if (!context.workflowWindowId) {
      // 第一次打开页面，创建新窗口
      const window = await chrome.windows.create({
        url,
        type: 'normal',
        focused: true
      });
      tab = window.tabs[0];
      context.workflowWindowId = window.id;
    } else {
      // 后续页面在同一窗口中打开新标签页
      tab = await chrome.tabs.create({
        windowId: context.workflowWindowId,
        url,
        active: true
      });
    }

    // 等待页面加载
    await new Promise((resolve) => {
      const listener = (tabId, changeInfo) => {
        if (tabId === tab.id && changeInfo.status === 'complete') {
          chrome.tabs.onUpdated.removeListener(listener);
          resolve();
        }
      };
      chrome.tabs.onUpdated.addListener(listener);
    });

    // 保存页面对象
    const pageVarName = step.config.pageVariable || `page_${Date.now()}`;
    context.pageObjects.set(pageVarName, tab.id);
    context.variables.set(pageVarName, tab.id);

    // 更新当前活动标签页ID到上下文
    context.currentTabId = tab.id;

    return { success: true, data: { tabId: tab.id, pageVariable: pageVarName, windowId: context.workflowWindowId } };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// 执行等待
async function executeWait(step, context) {
  const waitTime = parseInt(resolveVariables(step.config.time, context));
  await new Promise(resolve => setTimeout(resolve, waitTime));
  return { success: true };
}

// 执行API调用
async function executeApiCall(step, context) {
  try {
    const pageVariable = step.config.pageVariable || 'current';
    let tabId;

    if (pageVariable === 'current') {
      // 使用当前活动标签页
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tabs.length === 0) {
        throw new Error('没有找到当前活动的标签页');
      }
      tabId = tabs[0].id;
    } else {
      // 使用指定的页面对象
      tabId = context.pageObjects.get(pageVariable);
      if (!tabId) {
        throw new Error(`页面对象 ${pageVariable} 不存在`);
      }
    }

    // 在指定页面的上下文中执行API调用
    const result = await chrome.scripting.executeScript({
      target: { tabId },
      func: performApiCall,
      args: [step.config]
    });

    // 保存返回数据到变量
    if (step.config.resultVariable && result[0].result) {
      context.variables.set(step.config.resultVariable, result[0].result);
    }

    return { success: true, data: result[0].result };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// 在页面上下文中执行的API调用函数
function performApiCall(config) {
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(config.method || 'GET', config.url);

    // 设置请求头
    if (config.headers) {
      Object.entries(config.headers).forEach(([key, value]) => {
        xhr.setRequestHeader(key, value);
      });
    }

    xhr.onload = function() {
      if (xhr.status >= 200 && xhr.status < 300) {
        try {
          const response = JSON.parse(xhr.responseText);
          resolve(response);
        } catch (e) {
          resolve(xhr.responseText);
        }
      } else {
        reject(new Error(`API调用失败: ${xhr.status} ${xhr.statusText}`));
      }
    };

    xhr.onerror = function() {
      reject(new Error('网络错误'));
    };

    // 发送请求
    if (config.data) {
      xhr.setRequestHeader('Content-Type', 'application/json');
      xhr.send(JSON.stringify(config.data));
    } else {
      xhr.send();
    }
  });
}

// 执行关闭页面
async function executeClosePage(step, context) {
  try {
    const pageVariable = step.config.pageVariable || 'current';
    let tabId;

    if (pageVariable === 'current') {
      // 使用当前活动标签页
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tabs.length === 0) {
        throw new Error('没有找到当前活动的标签页');
      }
      tabId = tabs[0].id;
    } else {
      // 使用指定的页面对象
      tabId = context.pageObjects.get(pageVariable);
      if (!tabId) {
        throw new Error(`页面对象 ${pageVariable} 不存在`);
      }
    }

    await chrome.tabs.remove(tabId);
    context.pageObjects.delete(pageVariable);

    return { success: true };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// 执行日志打印
async function executeLog(step, context) {
  try {
    const config = step.config;
    const level = config.level || 'info';

    // 解析日志消息中的变量
    let message = resolveVariables(config.message || '', context);

    // 构建日志内容
    let logContent = message;

    // 如果选择了要打印的变量，添加变量信息
    if (config.variables && config.variables.length > 0) {
      const variableInfo = [];

      for (const varName of config.variables) {
        let value;

        // 先检查步骤变量
        if (context.variables.has(varName)) {
          value = context.variables.get(varName);
        }
        // 再检查全局变量
        else if (workflowManager.getGlobalVar(varName) !== undefined) {
          value = workflowManager.getGlobalVar(varName);
        }
        // 变量不存在
        else {
          value = '<未定义>';
        }

        // 格式化变量值
        let formattedValue;
        if (typeof value === 'object') {
          formattedValue = JSON.stringify(value, null, 2);
        } else {
          formattedValue = String(value);
        }

        variableInfo.push(`${varName}: ${formattedValue}`);
      }

      if (variableInfo.length > 0) {
        logContent += '\n变量信息:\n' + variableInfo.join('\n');
      }
    }

    // 记录到执行日志
    switch (level) {
      case 'error':
        executionLogger.error(logContent);
        break;
      case 'warn':
        executionLogger.warn(logContent);
        break;
      case 'debug':
        executionLogger.debug(logContent);
        break;
      case 'info':
      default:
        executionLogger.info(logContent);
        break;
    }

    return {
      success: true,
      data: { message: logContent, level },
      message: `日志已记录: ${message}`
    };
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// 执行DOM操作
async function executeDOMOperation(step, context) {
  try {
    const pageVariable = step.config.pageVariable || 'current';
    let tabId;

    if (pageVariable === 'current') {
      // 使用当前活动标签页
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tabs.length === 0) {
        throw new Error('没有找到当前活动的标签页');
      }
      tabId = tabs[0].id;
    } else {
      // 使用指定的页面对象
      tabId = context.pageObjects.get(pageVariable);
      if (!tabId) {
        throw new Error(`页面对象 ${pageVariable} 不存在`);
      }
    }

    // 发送消息到content script执行DOM操作
    const result = await chrome.tabs.sendMessage(tabId, {
      action: 'executeDOMOperation',
      step: step,
      context: {
        variables: Object.fromEntries(context.variables)
      }
    });

    // 保存返回数据到变量
    if (step.config.resultVariable && result.data) {
      context.variables.set(step.config.resultVariable, result.data);
    }

    // 处理script类型操作返回的新变量
    if (step.type === 'script' && result.success) {
      // 处理新的步骤变量
      if (result.newVars) {
        for (const [name, value] of Object.entries(result.newVars)) {
          context.variables.set(name, value);
        }
      }

      // 处理新的全局变量
      if (result.newGlobalVars) {
        for (const [name, value] of Object.entries(result.newGlobalVars)) {
          workflowManager.setGlobalVar(name, value);
        }
      }
    }

    return result;
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// 在页面上下文中执行脚本（支持变量的版本）
async function executePageScript(script, targetTabId, senderTabId, context = null) {
  try {
    // 确定要执行脚本的标签页ID
    const tabId = targetTabId || senderTabId;

    if (!tabId) {
      throw new Error('无法确定目标标签页');
    }

    // 如果有上下文，使用带变量支持的版本
    if (context) {
      return await executePageScriptWithVariables(script, tabId, context);
    }

    // 否则使用原始版本（保持向后兼容）
    const results = await chrome.scripting.executeScript({
      target: { tabId: tabId },
      func: executeScriptInPage,
      args: [script],
      world: 'MAIN' // 在页面的主世界中执行，可以访问页面的全局变量
    });

    if (results && results[0]) {
      return { success: true, result: results[0].result };
    } else {
      return { success: false, error: '脚本执行无返回结果' };
    }
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// 获取自定义函数库
async function getWorkflowFunctions() {
  try {
    // 读取自定义函数库文件
    const response = await fetch(chrome.runtime.getURL('workflow-functions.js'));
    const functionsCode = await response.text();

    // 查找WorkflowFunctions对象的开始和结束位置
    const startIndex = functionsCode.indexOf('const WorkflowFunctions = {');
    if (startIndex === -1) {
      console.warn('未找到WorkflowFunctions对象定义');
      return '';
    }

    // 从开始位置查找对象的内容
    const objectStart = functionsCode.indexOf('{', startIndex) + 1;
    let braceCount = 1;
    let endIndex = objectStart;

    // 找到匹配的闭合大括号
    for (let i = objectStart; i < functionsCode.length && braceCount > 0; i++) {
      if (functionsCode[i] === '{') {
        braceCount++;
      } else if (functionsCode[i] === '}') {
        braceCount--;
      }
      endIndex = i;
    }

    if (braceCount === 0) {
      // 提取函数体内容
      const functionsBody = functionsCode.substring(objectStart, endIndex);
      console.log('🔧 [DEBUG] 自定义函数库加载成功，长度:', functionsBody.length);
      return functionsBody.trim();
    }

    console.warn('无法正确解析WorkflowFunctions对象');
    return '';
  } catch (error) {
    console.warn('加载自定义函数库失败:', error);
    return '';
  }
}

// 带变量支持的脚本执行函数
async function executePageScriptWithVariables(script, tabId, context) {
  try {
    // 准备变量数据
    const variables = Object.fromEntries(context.variables || new Map());
    const globalVars = Object.fromEntries(workflowManager.globalVars || new Map());

    // 获取自定义函数库
    const customFunctions = await getWorkflowFunctions();

    // 使用带变量支持的执行函数
    const results = await chrome.scripting.executeScript({
      target: { tabId: tabId },
      func: executeScriptInPageWithVariables,
      args: [script, variables, globalVars, customFunctions],
      world: 'MAIN'
    });

    if (results && results[0]) {
      const scriptResult = results[0].result;

      // 处理脚本返回的新变量
      if (scriptResult && typeof scriptResult === 'object' && scriptResult.hasVariables) {
        // 更新步骤变量
        if (scriptResult.newVars) {
          for (const [name, value] of Object.entries(scriptResult.newVars)) {
            context.variables.set(name, value);
          }
        }

        // 更新全局变量
        if (scriptResult.newGlobalVars) {
          for (const [name, value] of Object.entries(scriptResult.newGlobalVars)) {
            workflowManager.setGlobalVar(name, value);
          }
        }

        return {
          success: true,
          result: scriptResult.result,
          newVars: scriptResult.newVars || {},
          newGlobalVars: scriptResult.newGlobalVars || {}
        };
      } else {
        // 普通脚本结果
        return { success: true, result: scriptResult };
      }
    } else {
      return { success: false, error: '脚本执行无返回结果' };
    }
  } catch (error) {
    return { success: false, error: error.message };
  }
}

// 在页面上下文中执行的函数（原始版本，保持兼容性）
function executeScriptInPage(script) {
  try {
    // 在页面的全局上下文中执行脚本
    // 使用Function构造函数来避免直接使用eval
    const func = new Function(`
      return (function() {
        ${script}
      })();
    `);

    return func.call(window);
  } catch (error) {
    throw new Error(`脚本执行错误: ${error.message}`);
  }
}

// 在页面上下文中执行的函数（带变量支持版本）
function executeScriptInPageWithVariables(script, variables, globalVars, customFunctions) {
  try {
    // 初始化变量存储
    window.__workflowNewVars = {};
    window.__workflowNewGlobalVars = {};

    // 检查变量名是否有效
    function isValidVariableName(name) {
      return /^[a-zA-Z_$][a-zA-Z0-9_$]*$/.test(name);
    }

    // 将变量直接注入到脚本执行环境中
    const varDeclarations = [];

    // 注入全局变量
    for (const [name, value] of Object.entries(globalVars || {})) {
      if (isValidVariableName(name)) {
        varDeclarations.push(`var ${name} = ${JSON.stringify(value)};`);
      }
    }

    // 注入步骤变量（步骤变量优先级更高）
    for (const [name, value] of Object.entries(variables || {})) {
      if (isValidVariableName(name)) {
        varDeclarations.push(`var ${name} = ${JSON.stringify(value)};`);
      }
    }
    // 构建工作流API
    const workflowAPI = `
      var workflow = {
        getVar: function(name) {
          var allVars = Object.assign({}, ${JSON.stringify(globalVars || {})}, ${JSON.stringify(variables || {})});
          return allVars[name];
        },

        setVar: function(name, value) {
          window.__workflowNewVars = window.__workflowNewVars || {};
          window.__workflowNewVars[name] = value;
          return value;
        },

        setGlobalVar: function(name, value) {
          window.__workflowNewGlobalVars = window.__workflowNewGlobalVars || {};
          window.__workflowNewGlobalVars[name] = value;
          return value;
        },

        getAllVars: function() {
          return Object.assign({}, ${JSON.stringify(globalVars || {})}, ${JSON.stringify(variables || {})});
        },

        hasVar: function(name) {
          var allVars = Object.assign({}, ${JSON.stringify(globalVars || {})}, ${JSON.stringify(variables || {})});
          return allVars.hasOwnProperty(name);
        },

        // 注入自定义函数库
        ${customFunctions ? customFunctions : '// 自定义函数库为空'}
      };
    `;

    // 构建完整的脚本
    const fullScript = `
      ${varDeclarations.join('\n')}
      ${workflowAPI}

      // 执行用户脚本
      var __result = (function() {
        ${script}
      })();

      // 检查是否有新变量被设置
      var hasNewVars = (window.__workflowNewVars && Object.keys(window.__workflowNewVars).length > 0) ||
                       (window.__workflowNewGlobalVars && Object.keys(window.__workflowNewGlobalVars).length > 0);

      // 返回结果和新设置的变量
      if (hasNewVars) {
        return {
          hasVariables: true,
          result: __result,
          newVars: window.__workflowNewVars || {},
          newGlobalVars: window.__workflowNewGlobalVars || {}
        };
      } else {
        return __result;
      }
    `;

    // 调试：输出生成的脚本（仅在开发模式下）
    console.log('🔧 [DEBUG] 生成的完整脚本:', fullScript.substring(0, 500) + '...');

    const func = new Function(fullScript);
    return func.call(window);
  } catch (error) {
    throw new Error(`脚本执行错误: ${error.message}`);
  }
}





// 执行条件判断
async function executeCondition(step, context) {
  try {
    const leftValue = resolveVariables(step.config.leftValue, context);
    const rightValue = resolveVariables(step.config.rightValue, context);
    const operator = step.config.operator;

    let result = false;

    switch (operator) {
      case '==':
        result = leftValue == rightValue;
        break;
      case '!=':
        result = leftValue != rightValue;
        break;
      case '>':
        result = parseFloat(leftValue) > parseFloat(rightValue);
        break;
      case '<':
        result = parseFloat(leftValue) < parseFloat(rightValue);
        break;
      case '>=':
        result = parseFloat(leftValue) >= parseFloat(rightValue);
        break;
      case '<=':
        result = parseFloat(leftValue) <= parseFloat(rightValue);
        break;
      case 'contains':
        result = String(leftValue).includes(String(rightValue));
        break;
      case 'exists':
        result = leftValue !== undefined && leftValue !== null && leftValue !== '';
        break;
      default:
        throw new Error(`不支持的比较操作符: ${operator}`);
    }

    // 保存条件结果到上下文
    context.variables.set('_conditionResult', result);

    return {
      success: true,
      data: { result, leftValue, rightValue, operator },
      message: `条件判断: ${leftValue} ${operator} ${rightValue} = ${result}`
    };
  } catch (error) {
    return { success: false, error: error.message };
  }
}




















// 评估条件表达式
function evaluateCondition(condition, context) {
  try {
    // 替换变量
    const resolvedCondition = replaceVariables(condition, context);

    // 简单的条件评估（可以扩展为更复杂的表达式解析器）
    // 支持基本的比较操作符
    const operators = ['>=', '<=', '==', '!=', '>', '<'];

    for (const op of operators) {
      if (resolvedCondition.includes(op)) {
        const parts = resolvedCondition.split(op).map(p => p.trim());
        if (parts.length === 2) {
          const left = parseValue(parts[0]);
          const right = parseValue(parts[1]);

          switch (op) {
            case '>=': return left >= right;
            case '<=': return left <= right;
            case '==': return left == right;
            case '!=': return left != right;
            case '>': return left > right;
            case '<': return left < right;
          }
        }
      }
    }

    // 如果没有操作符，直接评估为布尔值
    return Boolean(parseValue(resolvedCondition));

  } catch (error) {
    console.error('🔄 [ERROR] 条件评估失败:', condition, error.message);
    return false;
  }
}

// 解析值（字符串、数字、布尔值）
function parseValue(value) {
  if (typeof value === 'string') {
    value = value.trim();

    // 布尔值
    if (value === 'true') return true;
    if (value === 'false') return false;

    // 数字
    if (!isNaN(value) && value !== '') {
      return parseFloat(value);
    }

    // 字符串
    return value;
  }

  return value;
}



















// 停止工作流执行
function stopWorkflow(workflowId) {
  workflowManager.clearExecutionContext(workflowId);
  workflowManager.isExecuting = false;
}

// 解析变量引用
function resolveVariables(text, context) {
  if (typeof text !== 'string') return text;

  // 先尝试URL解码，以处理编码的变量引用
  let decodedText = text;
  try {
    decodedText = decodeURIComponent(text);
  } catch (e) {
    // 如果解码失败，使用原始文本
    decodedText = text;
  }

  // 解析变量引用（支持中文变量名）
  const result = decodedText.replace(/\{\{([^}]+)\}\}/g, (match, varName) => {
    const trimmedVarName = varName.trim();
    const value = findVariableValue(trimmedVarName, context);
    return value !== undefined ? value : match;
  });

  return result;
}

// 辅助函数：尝试多种方式查找变量值
function findVariableValue(varName, context) {
  // 1. 直接查找
  let value = context.variables.get(varName);
  if (value !== undefined) return value;

  // 2. 尝试URL编码的变量名
  try {
    const encodedVarName = encodeURIComponent(varName);
    value = context.variables.get(encodedVarName);
    if (value !== undefined) return value;
  } catch (e) {}

  // 3. 尝试URL解码的变量名
  try {
    const decodedVarName = decodeURIComponent(varName);
    value = context.variables.get(decodedVarName);
    if (value !== undefined) return value;
  } catch (e) {}

  // 4. 遍历所有变量，进行模糊匹配
  for (const [key, val] of context.variables) {
    if (key === varName ||
        encodeURIComponent(key) === varName ||
        key === decodeURIComponent(varName)) {
      return val;
    }
  }

  return undefined;
}

// 添加工作流验证功能
function validateWorkflow(workflow) {
  const errors = [];

  if (!workflow.steps || workflow.steps.length === 0) {
    errors.push('工作流至少需要一个步骤');
  }

  // 检查页面变量引用
  const pageVariables = new Set();

  workflow.steps.forEach((step, index) => {
    // 记录页面变量
    if (step.type === 'openPage' && step.config.pageVariable) {
      pageVariables.add(step.config.pageVariable);
    }

    // 检查页面变量引用
    if (step.config.pageVariable && step.type !== 'openPage') {
      if (!pageVariables.has(step.config.pageVariable)) {
        errors.push(`步骤 ${index + 1}: 引用了未定义的页面变量 ${step.config.pageVariable}`);
      }
    }

    // 检查必填字段
    switch (step.type) {
      case 'openPage':
        if (!step.config.url) {
          errors.push(`步骤 ${index + 1}: 打开网页需要指定URL`);
        }
        break;
      case 'wait':
        if (!step.config.time || isNaN(parseInt(step.config.time))) {
          errors.push(`步骤 ${index + 1}: 等待时间必须是数字`);
        }
        break;
      case 'click':
      case 'input':
      case 'extract':
        if (!step.config.selector) {
          errors.push(`步骤 ${index + 1}: 需要指定元素选择器`);
        }
        break;
      case 'api':
        if (!step.config.url) {
          errors.push(`步骤 ${index + 1}: API调用需要指定URL`);
        }
        break;
    }
  });

  return errors;
}

// 添加执行日志功能
class ExecutionLogger {
  constructor() {
    this.logs = [];
    this.realtimeEnabled = false;
  }

  enableRealtime() {
    this.realtimeEnabled = true;
  }

  disableRealtime() {
    this.realtimeEnabled = false;
  }

  log(level, message, data = null) {
    const logEntry = {
      timestamp: new Date().toISOString(),
      level,
      message,
      data
    };
    this.logs.push(logEntry);
    console.log(`[${level}] ${message}`, data || '');

    // 实时发送日志到前端
    if (this.realtimeEnabled) {
      this.sendRealtimeLog(level, message, data);
    }
  }

  async sendRealtimeLog(level, message, data) {
    try {
      // 获取所有config.html标签页
      const tabs = await chrome.tabs.query({ url: chrome.runtime.getURL('config.html') });

      // 向所有config.html标签页发送实时日志
      for (const tab of tabs) {
        chrome.tabs.sendMessage(tab.id, {
          action: 'realtimeLog',
          level: level,
          message: message,
          data: data ? {
            ...data,
            timestamp: new Date().toLocaleTimeString()
          } : { timestamp: new Date().toLocaleTimeString() }
        }).catch(error => {
          // 忽略发送失败的错误（可能是页面已关闭）
          console.log('发送实时日志失败:', error.message);
        });
      }
    } catch (error) {
      console.error('发送实时日志时出错:', error);
    }
  }

  info(message, data) {
    this.log('INFO', message, data);
  }

  warn(message, data) {
    this.log('WARN', message, data);
  }

  error(message, data) {
    this.log('ERROR', message, data);
  }

  getLogs() {
    return this.logs;
  }

  clear() {
    this.logs = [];
  }
}

const executionLogger = new ExecutionLogger();

// 替换文本中的变量
function replaceVariables(text, context) {
  if (!text || typeof text !== 'string') return text;

  return text.replace(/\{\{(\w+)\}\}/g, (match, varName) => {
    // 优先使用局部变量，然后是全局变量
    if (context.variables && context.variables.has(varName)) {
      return context.variables.get(varName);
    }
    return match; // 如果变量不存在，保持原样
  });
}

// 执行钉钉通知
async function executeDingDingNotification(step, context) {
  const config = step.config;

  try {
    // 替换变量
    const webhook = replaceVariables(config.webhook, context);
    const secret = replaceVariables(config.secret, context);
    const message = replaceVariables(config.message, context);
    const title = replaceVariables(config.title, context);

    if (!webhook) {
      return { success: false, error: 'Webhook地址不能为空' };
    }

    if (!message) {
      return { success: false, error: '消息内容不能为空' };
    }

    // 构建钉钉消息体
    let msgBody = {};

    if (config.msgtype === 'markdown') {
      msgBody = {
        msgtype: 'markdown',
        markdown: {
          title: title || '工作流通知',
          text: message
        }
      };
    } else {
      msgBody = {
        msgtype: 'text',
        text: {
          content: message
        }
      };
    }

    // 添加@功能
    if (config.atAll || (config.atMobiles && config.atMobiles.length > 0)) {
      msgBody.at = {
        atMobiles: config.atMobiles || [],
        isAtAll: config.atAll || false
      };
    }

    // 计算签名（如果有密钥）
    let finalWebhook = webhook;
    if (secret) {
      const timestamp = Date.now();
      const stringToSign = timestamp + '\n' + secret;

      // 使用Web Crypto API计算HMAC-SHA256
      const encoder = new TextEncoder();
      const key = await crypto.subtle.importKey(
        'raw',
        encoder.encode(secret),
        { name: 'HMAC', hash: 'SHA-256' },
        false,
        ['sign']
      );

      const signature = await crypto.subtle.sign(
        'HMAC',
        key,
        encoder.encode(stringToSign)
      );

      const signatureBase64 = btoa(String.fromCharCode(...new Uint8Array(signature)));
      const sign = encodeURIComponent(signatureBase64);

      finalWebhook = `${webhook}&timestamp=${timestamp}&sign=${sign}`;
    }

    // 发送请求
    const response = await fetch(finalWebhook, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(msgBody)
    });

    const result = await response.json();

    if (result.errcode === 0) {
      return {
        success: true,
        message: '钉钉通知发送成功',
        data: result
      };
    } else {
      return {
        success: false,
        error: `钉钉通知发送失败: ${result.errmsg || '未知错误'}`,
        data: result
      };
    }

  } catch (error) {
    return {
      success: false,
      error: `钉钉通知发送异常: ${error.message}`
    };
  }
}

// 执行域外API调用
async function executeExternalApi(step, context) {
  const config = step.config;

  try {
    // 替换变量
    const url = replaceVariables(config.url, context);
    const method = config.method || 'GET';
    const contentType = config.contentType || 'application/json';
    const timeout = config.timeout || 30000;

    if (!url) {
      return { success: false, error: 'API地址不能为空' };
    }

    // 处理请求头
    let headers = { ...config.headers };

    // 替换请求头中的变量
    for (const [key, value] of Object.entries(headers)) {
      if (typeof value === 'string') {
        headers[key] = replaceVariables(value, context);
      }
    }

    // 设置Content-Type（如果没有手动设置）
    if (!headers['Content-Type'] && !headers['content-type']) {
      headers['Content-Type'] = contentType;
    }

    // 处理请求数据
    let requestData = null;
    if (config.data) {
      // 确保data是字符串类型
      let dataStr = '';
      if (typeof config.data === 'string') {
        dataStr = config.data.trim();
      } else if (typeof config.data === 'object') {
        // 如果是对象，转换为JSON字符串
        dataStr = JSON.stringify(config.data);
      } else {
        // 其他类型转换为字符串
        dataStr = String(config.data).trim();
      }

      // 如果数据不为空，进行变量替换和格式处理
      if (dataStr) {
        const processedDataStr = replaceVariables(dataStr, context);

        if (contentType === 'application/json') {
          try {
            requestData = JSON.parse(processedDataStr);
          } catch (e) {
            return { success: false, error: `JSON数据格式错误: ${e.message}` };
          }
        } else if (contentType === 'application/x-www-form-urlencoded') {
          // 表单数据保持字符串格式
          requestData = processedDataStr;
        } else {
          // 其他类型直接使用字符串
          requestData = processedDataStr;
        }
      }
    }

    // 构建fetch选项
    const fetchOptions = {
      method: method,
      headers: headers
    };

    // 添加请求体（GET和HEAD请求不需要body）
    if (requestData && !['GET', 'HEAD'].includes(method.toUpperCase())) {
      if (contentType === 'application/json') {
        fetchOptions.body = JSON.stringify(requestData);
      } else {
        fetchOptions.body = requestData;
      }
    }

    // 创建超时控制
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), timeout);
    fetchOptions.signal = controller.signal;

    try {
      // 发送请求
      const response = await fetch(url, fetchOptions);
      clearTimeout(timeoutId);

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
        context.variables.set(config.resultVariable, result);
      }

      if (response.ok) {
        return {
          success: true,
          message: `API调用成功 (${response.status})`,
          data: result
        };
      } else {
        return {
          success: false,
          error: `API调用失败: ${response.status} ${response.statusText}`,
          data: result
        };
      }

    } catch (fetchError) {
      clearTimeout(timeoutId);

      if (fetchError.name === 'AbortError') {
        return { success: false, error: `请求超时 (${timeout}ms)` };
      } else {
        return { success: false, error: `网络错误: ${fetchError.message}` };
      }
    }

  } catch (error) {
    return {
      success: false,
      error: `域外API调用异常: ${error.message}`
    };
  }
}

// 执行条件判断
async function executeCondition(step, context) {
  const config = step.config;

  try {
    // 替换变量
    const leftValue = replaceVariables(config.leftValue, context);
    const rightValue = replaceVariables(config.rightValue, context);
    const operator = config.operator || '==';

    console.log('🔍 [DEBUG] 条件判断 - 左值:', leftValue, '操作符:', operator, '右值:', rightValue);

    // 执行判断
    let result = false;

    switch (operator) {
      case '==':
        result = leftValue == rightValue;
        break;
      case '!=':
        result = leftValue != rightValue;
        break;
      case '>':
        result = parseFloat(leftValue) > parseFloat(rightValue);
        break;
      case '<':
        result = parseFloat(leftValue) < parseFloat(rightValue);
        break;
      case '>=':
        result = parseFloat(leftValue) >= parseFloat(rightValue);
        break;
      case '<=':
        result = parseFloat(leftValue) <= parseFloat(rightValue);
        break;
      case 'contains':
        result = String(leftValue).includes(String(rightValue));
        break;
      case 'not_contains':
        result = !String(leftValue).includes(String(rightValue));
        break;
      case 'starts_with':
        result = String(leftValue).startsWith(String(rightValue));
        break;
      case 'ends_with':
        result = String(leftValue).endsWith(String(rightValue));
        break;
      case 'is_empty':
        result = !leftValue || leftValue === '' || leftValue === null || leftValue === undefined;
        break;
      case 'is_not_empty':
        result = leftValue && leftValue !== '' && leftValue !== null && leftValue !== undefined;
        break;
      default:
        return { success: false, error: `不支持的操作符: ${operator}` };
    }

    console.log('🔍 [DEBUG] 条件判断结果:', result);

    // 保存判断结果到变量
    if (config.resultVariable) {
      context.variables.set(config.resultVariable, result);
    }

    // 根据判断结果决定执行动作
    const action = result ? config.trueAction : config.falseAction;
    console.log('🔍 [DEBUG] 执行动作:', action);

    switch (action) {
      case 'continue':
        return {
          success: true,
          message: `条件判断: ${result ? 'True' : 'False'} - 继续执行`,
          data: { result, action: 'continue' }
        };

      case 'stop':
        return {
          success: true,
          message: `条件判断: ${result ? 'True' : 'False'} - 终止流程`,
          data: { result, action: 'stop' },
          stopWorkflow: true // 特殊标记，告诉执行引擎停止工作流
        };

      case 'confirm':
        // 发送人工确认请求到前端
        return await requestUserConfirmation(step, context, result, leftValue, rightValue, operator);

      case 'executeSubWorkflow':
        // 执行子流程
        const subWorkflowId = result ? config.trueSubWorkflow : config.falseSubWorkflow;
        if (!subWorkflowId) {
          return { success: false, error: '未指定要执行的子流程' };
        }
        return await executeSubWorkflow(subWorkflowId, context, result);

      default:
        return { success: false, error: `不支持的动作: ${action}` };
    }

  } catch (error) {
    return {
      success: false,
      error: `条件判断异常: ${error.message}`
    };
  }
}

// 请求用户确认
async function requestUserConfirmation(step, context, result, leftValue, rightValue, operator) {
  try {
    // 构建确认信息
    const operatorText = {
      '==': '等于', '!=': '不等于', '>': '大于', '<': '小于', '>=': '大于等于', '<=': '小于等于',
      'contains': '包含', 'not_contains': '不包含', 'starts_with': '开始于', 'ends_with': '结束于',
      'is_empty': '为空', 'is_not_empty': '不为空'
    }[operator] || operator;

    const confirmationData = {
      stepName: step.name || '条件判断',
      condition: `${leftValue} ${operatorText} ${rightValue}`,
      result: result,
      leftValue: leftValue,
      rightValue: rightValue,
      operator: operatorText,
      timestamp: new Date().toLocaleString()
    };

    console.log('🔍 [DEBUG] 发送人工确认请求:', confirmationData);

    // 获取工作流执行的目标标签页ID
    let targetTabId = context.currentTabId; // 使用当前标签页ID，而不是窗口ID
    console.log('🔍 [DEBUG] 工作流当前标签页ID:', targetTabId);
    console.log('🔍 [DEBUG] 工作流窗口ID:', context.workflowWindowId);

    // 如果没有currentTabId，尝试从工作流窗口中查找活动标签页
    if (!targetTabId && context.workflowWindowId) {
      console.log('🔍 [DEBUG] 从工作流窗口查找活动标签页');
      try {
        const tabs = await chrome.tabs.query({
          windowId: context.workflowWindowId,
          active: true
        });
        if (tabs.length > 0) {
          targetTabId = tabs[0].id;
          console.log('🔍 [DEBUG] 找到工作流窗口的活动标签页:', targetTabId);
        }
      } catch (error) {
        console.warn('🔍 [WARN] 查找工作流窗口标签页失败:', error);
      }
    }

    // 如果还是没有，尝试查找全局活动标签页作为备用方案
    if (!targetTabId) {
      console.log('🔍 [DEBUG] 没有找到目标标签页ID，尝试查找全局活动标签页');
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      if (tabs.length > 0) {
        targetTabId = tabs[0].id;
        console.log('🔍 [DEBUG] 使用全局活动标签页作为备用:', targetTabId);
      } else {
        return { success: false, error: '无法确定工作流执行的目标页面，请确保有打开的页面' };
      }
    }

    // 验证标签页是否存在
    let targetTab;
    try {
      targetTab = await chrome.tabs.get(targetTabId);
      console.log('🔍 [DEBUG] 目标标签页信息:', {
        id: targetTab.id,
        url: targetTab.url,
        title: targetTab.title,
        status: targetTab.status
      });
    } catch (error) {
      console.error('🔍 [ERROR] 获取标签页失败:', error);
      return { success: false, error: `工作流执行的目标页面已关闭，无法显示用户确认。标签页ID: ${targetTabId}` };
    }

    // 发送消息到content script，让它显示确认模态框
    try {
      console.log('🔍 [DEBUG] 发送确认请求到工作流目标标签页:', targetTabId);

      // 检查页面是否支持content script注入
      if (targetTab.url.startsWith('chrome://') ||
          targetTab.url.startsWith('chrome-extension://') ||
          targetTab.url.startsWith('moz-extension://') ||
          targetTab.url.startsWith('file://')) {
        console.warn('🔍 [WARN] 目标页面不支持content script注入:', targetTab.url);
        return { success: false, error: `无法在此类型的页面显示用户确认: ${targetTab.url}。请在普通网页中执行工作流。` };
      }

      // 等待页面完全加载
      if (targetTab.status !== 'complete') {
        console.log('🔍 [DEBUG] 等待页面加载完成...');
        await new Promise(resolve => {
          const checkStatus = () => {
            chrome.tabs.get(targetTabId, (tab) => {
              if (tab && tab.status === 'complete') {
                resolve();
              } else {
                setTimeout(checkStatus, 100);
              }
            });
          };
          checkStatus();
        });
      }

      // 尝试直接发送消息，如果失败再注入content script
      let contentScriptReady = false;
      try {
        await new Promise((resolve, reject) => {
          chrome.tabs.sendMessage(targetTabId, { action: 'ping' }, (response) => {
            if (chrome.runtime.lastError) {
              reject(new Error(chrome.runtime.lastError.message));
            } else {
              resolve(response);
            }
          });
        });
        contentScriptReady = true;
        console.log('🔍 [DEBUG] Content script已就绪');
      } catch (error) {
        console.log('🔍 [DEBUG] Content script未就绪，需要注入:', error.message);
      }

      // 如果content script未就绪，尝试注入
      if (!contentScriptReady) {
        try {
          console.log('🔍 [DEBUG] 注入content script到标签页:', targetTabId);
          await chrome.scripting.executeScript({
            target: { tabId: targetTabId },
            files: ['content.js']
          });
          console.log('🔍 [DEBUG] Content script注入成功');

          // 等待content script初始化
          await new Promise(resolve => setTimeout(resolve, 1000));

          // 再次检查是否就绪
          try {
            await new Promise((resolve, reject) => {
              chrome.tabs.sendMessage(targetTabId, { action: 'ping' }, (response) => {
                if (chrome.runtime.lastError) {
                  reject(new Error(chrome.runtime.lastError.message));
                } else {
                  resolve(response);
                }
              });
            });
            console.log('🔍 [DEBUG] Content script注入后验证成功');
          } catch (verifyError) {
            console.error('🔍 [ERROR] Content script注入后验证失败:', verifyError);
            return { success: false, error: `Content script注入失败，无法在页面显示用户确认。页面URL: ${targetTab.url}` };
          }

        } catch (injectError) {
          console.error('🔍 [ERROR] 注入content script失败:', injectError);
          return { success: false, error: `无法在目标页面注入content script: ${injectError.message}。请确保页面支持脚本注入。` };
        }
      }

      const response = await new Promise((resolve, reject) => {
        // 设置超时时间为5分钟
        const timeout = setTimeout(() => {
          reject(new Error('用户确认超时（5分钟）'));
        }, 5 * 60 * 1000);

        // 添加重试机制
        let retryCount = 0;
        const maxRetries = 3;

        const sendMessage = () => {
          chrome.tabs.sendMessage(targetTabId, {
            action: 'showUserConfirmation',
            data: confirmationData
          }, (response) => {
            if (chrome.runtime.lastError) {
              console.error('🔍 [ERROR] 消息发送失败:', chrome.runtime.lastError.message);

              if (retryCount < maxRetries && chrome.runtime.lastError.message.includes('Receiving end does not exist')) {
                retryCount++;
                console.log(`🔍 [DEBUG] 重试发送消息 (${retryCount}/${maxRetries})`);
                setTimeout(sendMessage, 1000); // 1秒后重试
              } else {
                clearTimeout(timeout);
                reject(new Error(`消息发送失败: ${chrome.runtime.lastError.message}`));
              }
            } else {
              clearTimeout(timeout);
              resolve(response);
            }
          });
        };

        sendMessage();
      });

      console.log('🔍 [DEBUG] 收到确认响应:', response);

      if (response && response.success) {
        // 用户确认的结果
        const userDecision = response.userDecision; // 'continue' 或 'stop'

        console.log('🔍 [DEBUG] 用户确认结果:', userDecision);

        if (userDecision === 'continue') {
          return {
            success: true,
            message: `条件判断: ${result ? 'True' : 'False'} - 用户确认继续执行`,
            data: { result, action: 'continue', userConfirmed: true }
          };
        } else {
          return {
            success: true,
            message: `条件判断: ${result ? 'True' : 'False'} - 用户确认终止流程`,
            data: { result, action: 'stop', userConfirmed: true },
            stopWorkflow: true
          };
        }
      } else {
        return {
          success: false,
          error: `用户确认失败: ${response ? response.error : '未知错误'}`
        };
      }
    } catch (error) {
      console.error('🔍 [ERROR] 用户确认异常:', error);
      return {
        success: false,
        error: `用户确认异常: ${error.message}`
      };
    }

  } catch (error) {
    return {
      success: false,
      error: `用户确认异常: ${error.message}`
    };
  }
}

// 执行返回网页
async function executeReturnToPage(step, context) {
  const config = step.config;

  try {
    if (!config.targetStep) {
      return { success: false, error: '未指定要返回的目标步骤' };
    }

    if (!config.pageVariable) {
      return { success: false, error: '未指定页面变量名' };
    }

    console.log('🔍 [DEBUG] 返回网页 - 目标步骤:', config.targetStep, '页面变量:', config.pageVariable);

    // 从上下文中获取目标页面的标签页ID
    const targetTabId = context.variables.get(config.pageVariable);

    if (!targetTabId) {
      return {
        success: false,
        error: `页面变量 "${config.pageVariable}" 不存在，可能目标页面已关闭`
      };
    }

    console.log('🔍 [DEBUG] 目标标签页ID:', targetTabId);

    // 检查目标标签页是否仍然存在
    try {
      const tab = await chrome.tabs.get(targetTabId);
      if (!tab) {
        return {
          success: false,
          error: `目标页面已关闭或不存在`
        };
      }

      console.log('🔍 [DEBUG] 目标标签页信息:', tab.url);

      // 切换到目标标签页
      await chrome.tabs.update(targetTabId, { active: true });

      // 确保窗口也被激活
      await chrome.windows.update(tab.windowId, { focused: true });

      // 等待一小段时间确保切换完成
      await new Promise(resolve => setTimeout(resolve, 100));

      // 更新当前活动标签页ID到上下文
      context.currentTabId = targetTabId;

      return {
        success: true,
        message: `已返回到页面: ${tab.url}`,
        data: {
          targetTabId: targetTabId,
          targetUrl: tab.url,
          pageVariable: config.pageVariable
        }
      };

    } catch (tabError) {
      return {
        success: false,
        error: `无法访问目标页面: ${tabError.message}`
      };
    }

  } catch (error) {
    return {
      success: false,
      error: `返回网页异常: ${error.message}`
    };
  }
}

// 执行流程终止
async function executeTerminateWorkflow(step, context) {
  const config = step.config;

  try {
    // 替换消息中的变量
    const message = replaceVariables(config.message || '工作流已终止', context);
    const reason = config.reason || 'manual';

    console.log('🛑 [DEBUG] 流程终止 - 原因:', reason, '消息:', message);

    // 根据配置决定是否保存结果
    const saveResult = config.saveResult !== false; // 默认保存

    // 构建终止结果
    const terminateResult = {
      reason: reason,
      message: message,
      terminatedAt: new Date().toISOString(),
      saveResult: saveResult
    };

    // 记录终止日志
    executionLogger.info(`Workflow terminated: ${reason} - ${message}`);

    return {
      success: true,
      message: message,
      data: terminateResult,
      terminateWorkflow: true // 特殊标记，告诉执行引擎终止工作流
    };

  } catch (error) {
    return {
      success: false,
      error: `流程终止异常: ${error.message}`
    };
  }
}

// 执行子流程
async function executeSubWorkflow(subWorkflowId, parentContext, conditionResult) {
  try {
    console.log('🔍 [DEBUG] 开始执行子流程:', subWorkflowId);

    // 从IndexedDB获取子流程定义
    const subWorkflowData = await getWorkflowFromIndexedDB(subWorkflowId);
    if (!subWorkflowData) {
      return { success: false, error: `子流程不存在: ${subWorkflowId}` };
    }

    console.log('获取到的子流程数据:', JSON.stringify(subWorkflowData, null, 2));

    // 根据实际数据结构获取workflow
    let subWorkflow = null;

    if (subWorkflowData.data && subWorkflowData.data.steps) {
      // 实际的数据结构：subWorkflowData.data
      subWorkflow = subWorkflowData.data;
      console.log('使用 subWorkflowData.data (实际结构)');
    } else if (subWorkflowData.workflow) {
      subWorkflow = subWorkflowData.workflow;
      console.log('使用 subWorkflowData.workflow');
    } else if (subWorkflowData.steps) {
      // 如果直接包含steps，构造workflow对象
      subWorkflow = {
        name: subWorkflowData.name || '子流程',
        steps: subWorkflowData.steps
      };
      console.log('使用 subWorkflowData.steps 构造workflow');
    } else {
      console.error('无法找到有效的workflow数据结构:', subWorkflowData);
      return { success: false, error: `子流程数据结构无效: ${subWorkflowId}` };
    }

    if (!subWorkflow || !subWorkflow.steps) {
      console.error('子流程缺少steps:', subWorkflow);
      return { success: false, error: `子流程缺少步骤定义: ${subWorkflowId}` };
    }

    if (!subWorkflow || !subWorkflow.steps) {
      return { success: false, error: '子流程数据无效' };
    }

    console.log('🔍 [DEBUG] 子流程信息:', subWorkflow.name, '步骤数:', subWorkflow.steps.length);

    // 创建子流程执行上下文，继承父流程的所有属性
    const subContext = {
      variables: new Map(parentContext.variables), // 深拷贝变量
      currentTabId: parentContext.currentTabId,
      workflowWindowId: parentContext.workflowWindowId, // 继承窗口ID
      pageObjects: new Map(), // 子流程的页面对象
      currentStep: 0,
      startTime: Date.now(),
      isSubWorkflow: true,
      parentWorkflowId: parentContext.workflowId || 'main',
      conditionResult: conditionResult
    };

    // 在workflowManager中注册子流程的执行上下文
    workflowManager.executionContext.set(subWorkflowId, subContext);

    // 记录子流程开始执行
    executionLogger.info(`Starting sub-workflow: ${subWorkflow.name || subWorkflowId} [steps=${subWorkflow.steps.length}]`);

    // 执行子流程的所有步骤
    for (let i = 0; i < subWorkflow.steps.length; i++) {
      const step = subWorkflow.steps[i];

      // 清理步骤名称
      const cleanStepName = step.name ?
        step.name
          .replace(/<[^>]*>/g, '')
          .replace(/&[^;]+;/g, '')
          .replace(/[\r\n\t]/g, ' ')
          .replace(/\?+/g, '')
          .replace(/\s+/g, ' ')
          .trim()
          .substring(0, 50)
        : `子步骤${i + 1}`;

      executionLogger.info(`Executing sub-step ${i + 1}: ${cleanStepName}`, step.config);

      // 执行子流程步骤（传递workflowId而不是context）
      const result = await executeStep(step, subWorkflowId);

      if (!result.success) {
        executionLogger.error(`Sub-step ${i + 1} failed`, result.error);
        // 清理子流程执行上下文
        workflowManager.executionContext.delete(subWorkflowId);
        return {
          success: false,
          error: `子流程步骤 ${i + 1} 执行失败: ${result.error}`
        };
      }

      executionLogger.info(`Sub-step ${i + 1} completed successfully`, result.data);

      // 检查子流程是否需要停止或终止
      if (result.stopWorkflow || result.terminateWorkflow) {
        const actionType = result.terminateWorkflow ? '终止' : '停止';
        executionLogger.info(`Sub-workflow ${actionType} by step ${i + 1}: ${result.message}`);

        // 清理子流程执行上下文
        workflowManager.executionContext.delete(subWorkflowId);

        // 子流程的终止会传播到主流程
        return {
          success: true,
          message: `子流程在步骤 ${i + 1} 处${actionType}: ${result.message}`,
          data: {
            subWorkflowResult: result,
            stoppedAt: i + 1,
            totalSteps: subWorkflow.steps.length
          },
          stopWorkflow: result.stopWorkflow,
          terminateWorkflow: result.terminateWorkflow
        };
      }
    }

    // 获取更新后的子流程上下文
    const updatedSubContext = workflowManager.getExecutionContext(subWorkflowId);

    // 子流程执行完成，合并变量回父流程
    // 只合并新增或修改的变量，不覆盖父流程的现有变量
    for (const [key, value] of updatedSubContext.variables) {
      if (!parentContext.variables.has(key) || parentContext.variables.get(key) !== value) {
        parentContext.variables.set(key, value);
        console.log('🔍 [DEBUG] 合并变量:', key, '=', value);
      }
    }

    // 清理子流程执行上下文
    workflowManager.executionContext.delete(subWorkflowId);

    executionLogger.info(`Sub-workflow completed successfully: ${subWorkflow.name || subWorkflowId}`);

    return {
      success: true,
      message: `子流程执行完成: ${subWorkflow.name || subWorkflowId}`,
      data: {
        subWorkflowId: subWorkflowId,
        subWorkflowName: subWorkflow.name,
        totalSteps: subWorkflow.steps.length,
        conditionResult: conditionResult
      }
    };

  } catch (error) {
    // 清理子流程执行上下文
    workflowManager.executionContext.delete(subWorkflowId);

    executionLogger.error('Sub-workflow execution failed', error.message);
    return {
      success: false,
      error: `子流程执行异常: ${error.message}`
    };
  }
}

// 为元素选择器打开页面
async function openPageForPicker(url, pageVariable) {
  try {
    // 检查是否已经有这个页面对象
    const existingPageObj = workflowManager.getPageObject(pageVariable);
    if (existingPageObj) {
      try {
        // 检查页面是否还存在
        const tab = await chrome.tabs.get(existingPageObj.tabId);
        if (tab && tab.url) {
          // 如果URL匹配，直接使用现有页面
          if (tab.url === url) {
            // 激活现有标签页
            await chrome.tabs.update(existingPageObj.tabId, { active: true });
            return { success: true, tabId: existingPageObj.tabId };
          } else {
            // URL不匹配，导航到新URL
            await chrome.tabs.update(existingPageObj.tabId, { url: url, active: true });
            return { success: true, tabId: existingPageObj.tabId };
          }
        }
      } catch (error) {
        // 页面不存在，继续创建新页面
        console.log('现有页面不存在，创建新页面');
      }
    }

    // 创建新标签页
    const tab = await chrome.tabs.create({
      url: url,
      active: true
    });

    // 创建临时执行上下文来存储页面对象
    const tempWorkflowId = 'picker_' + Date.now();
    workflowManager.createExecutionContext(tempWorkflowId);
    const context = workflowManager.getExecutionContext(tempWorkflowId);
    context.pageObjects.set(pageVariable, tab.id);

    return { success: true, tabId: tab.id };
  } catch (error) {
    console.error('打开页面失败:', error);
    return { success: false, error: error.message };
  }
}

// 切换到配置页面
async function switchToConfigPage() {
  try {
    // 查找配置页面标签
    const tabs = await chrome.tabs.query({});
    const configTab = tabs.find(tab => tab.url && tab.url.includes('config.html'));

    if (configTab) {
      // 如果找到配置页面，激活它
      await chrome.tabs.update(configTab.id, { active: true });
      await chrome.windows.update(configTab.windowId, { focused: true });
      return { success: true };
    } else {
      // 如果没有找到配置页面，打开一个新的
      const configUrl = chrome.runtime.getURL('config.html');
      await chrome.tabs.create({ url: configUrl, active: true });
      return { success: true };
    }
  } catch (error) {
    console.error('切换到配置页面失败:', error);
    return { success: false, error: error.message };
  }
}

// 从IndexedDB获取工作流
async function getWorkflowFromIndexedDB(workflowId) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('AutoWorkflowDB', 1);

    request.onerror = () => {
      console.error('打开IndexedDB失败');
      resolve(null);
    };

    request.onsuccess = (event) => {
      const db = event.target.result;

      if (!db.objectStoreNames.contains('workflows')) {
        console.warn('workflows对象存储不存在');
        resolve(null);
        return;
      }

      const transaction = db.transaction(['workflows'], 'readonly');
      const store = transaction.objectStore('workflows');
      const getRequest = store.get(workflowId);

      getRequest.onsuccess = () => {
        console.log('从IndexedDB获取子流程:', workflowId, getRequest.result);
        resolve(getRequest.result);
      };

      getRequest.onerror = () => {
        console.error('获取工作流失败:', workflowId);
        resolve(null);
      };
    };

    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains('workflows')) {
        const store = db.createObjectStore('workflows', { keyPath: 'id' });
        store.createIndex('name', 'name', { unique: false });
        store.createIndex('createdAt', 'createdAt', { unique: false });
      }
    };
  });
}
