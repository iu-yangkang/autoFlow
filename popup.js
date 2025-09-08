// IndexedDB管理类（简化版，用于popup）
class PopupWorkflowDB {
  constructor() {
    this.dbName = 'AutoWorkflowDB';
    this.version = 1;
    this.db = null;
  }

  async init() {
    return new Promise((resolve, reject) => {
      const request = indexedDB.open(this.dbName, this.version);

      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        this.db = request.result;
        resolve();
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

  async getWorkflows() {
    const transaction = this.db.transaction(['workflows'], 'readonly');
    const store = transaction.objectStore('workflows');
    const request = store.getAll();

    return new Promise((resolve, reject) => {
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error);
    });
  }
}

class PopupManager {
  constructor() {
    this.workflowDB = new PopupWorkflowDB();
    this.selectedWorkflow = null;

    this.initializeElements();
    this.setupEventListeners();
    this.initialize();
  }

  initializeElements() {
    this.configBtn = document.getElementById('configBtn');
    this.workflowSelect = document.getElementById('workflowSelect');
    this.executeBtn = document.getElementById('executeBtn');
    this.refreshBtn = document.getElementById('refreshBtn');
    this.statusMessage = document.getElementById('statusMessage');
  }

  setupEventListeners() {
    // 工作流配置按钮
    this.configBtn.addEventListener('click', () => {
      chrome.tabs.create({
        url: chrome.runtime.getURL('config.html')
      });
      window.close();
    });

    // 工作流选择
    this.workflowSelect.addEventListener('change', () => {
      this.onWorkflowSelect();
    });

    // 执行按钮
    this.executeBtn.addEventListener('click', () => {
      this.executeSelectedWorkflow();
    });

    // 刷新按钮
    this.refreshBtn.addEventListener('click', () => {
      this.loadWorkflows();
    });
  }

  async initialize() {
    try {
      await this.workflowDB.init();
      await this.loadWorkflows();
    } catch (error) {
      console.error('初始化失败:', error);
      this.showStatus('初始化失败: ' + error.message, 'error');
    }
  }

  async loadWorkflows() {
    try {
      const workflows = await this.workflowDB.getWorkflows();
      this.populateWorkflowSelect(workflows);
    } catch (error) {
      console.error('加载工作流失败:', error);
      this.showStatus('加载工作流失败: ' + error.message, 'error');
    }
  }

  populateWorkflowSelect(workflows) {
    // 清空现有选项（保留默认选项）
    this.workflowSelect.innerHTML = '<option value="">选择要执行的工作流...</option>';

    if (workflows.length === 0) {
      const option = document.createElement('option');
      option.value = '';
      option.textContent = '暂无保存的工作流';
      option.disabled = true;
      this.workflowSelect.appendChild(option);
      return;
    }

    // 按创建时间倒序排列
    workflows.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    workflows.forEach(workflow => {
      const option = document.createElement('option');
      option.value = workflow.id;
      option.textContent = workflow.name;
      option.dataset.workflow = JSON.stringify(workflow);
      this.workflowSelect.appendChild(option);
    });
  }

  onWorkflowSelect() {
    const selectedOption = this.workflowSelect.selectedOptions[0];

    if (!selectedOption || !selectedOption.value) {
      this.selectedWorkflow = null;
      this.executeBtn.disabled = true;
      this.hideStatus();
      return;
    }

    try {
      this.selectedWorkflow = JSON.parse(selectedOption.dataset.workflow);
      this.executeBtn.disabled = false;
      this.showStatus(`已选择工作流: ${this.selectedWorkflow.name}`, 'info');
    } catch (error) {
      console.error('解析工作流数据失败:', error);
      this.showStatus('工作流数据解析失败', 'error');
      this.executeBtn.disabled = true;
    }
  }

  async executeSelectedWorkflow() {
    if (!this.selectedWorkflow) {
      this.showStatus('请先选择要执行的工作流', 'error');
      return;
    }

    try {
      this.executeBtn.disabled = true;
      this.executeBtn.textContent = '准备执行...';
      this.showStatus('正在准备执行工作流...', 'info');

      // 构建完整的工作流对象
      const workflowToExecute = {
        name: this.selectedWorkflow.name,
        steps: this.selectedWorkflow.data.steps || [],
        connections: this.selectedWorkflow.data.connections || [],
        globalVars: await this.loadGlobalVars() // 加载全局变量
      };

      // 检查工作流中使用的全局变量
      const usedGlobalVars = this.getUsedGlobalVars(workflowToExecute);

      if (Object.keys(usedGlobalVars).length > 0) {
        // 在新标签页中显示全局变量确认界面
        // 这个方法会打开新标签页并关闭popup，后续执行由background script处理
        await this.showGlobalVarsConfirmationInNewTab(workflowToExecute, usedGlobalVars);
        // 执行流程已经转移到background script，这里直接返回
        return;
      }

      // 如果没有使用全局变量，直接执行工作流
      this.executeBtn.textContent = '执行中...';
      this.showStatus('正在执行工作流...', 'info');

      const response = await chrome.runtime.sendMessage({
        action: 'executeWorkflow',
        workflow: workflowToExecute
      });

      if (response.success) {
        this.showStatus('工作流执行完成！', 'success');
        // 3秒后关闭popup
        setTimeout(() => {
          window.close();
        }, 3000);
      } else {
        this.showStatus('执行失败: ' + response.error, 'error');
      }

    } catch (error) {
      console.error('执行工作流失败:', error);
      this.showStatus('执行失败: ' + error.message, 'error');
    } finally {
      this.executeBtn.disabled = false;
      this.executeBtn.textContent = '执行选中的工作流';
    }
  }

  async loadGlobalVars() {
    try {
      // 优化：统一通过background.js访问，保证数据一致性
      const response = await chrome.runtime.sendMessage({
        action: 'getGlobalVars'
      });

      if (response && response.success) {
        return response.data || {};
      } else {
        // 如果background.js不可用，回退到直接读取storage（保持原始逻辑）
        console.warn('Background script不可用，回退到直接读取storage');
        const result = await chrome.storage.local.get('globalVars');
        return result.globalVars || {};
      }
    } catch (error) {
      console.error('加载全局变量失败，尝试直接读取storage:', error);
      // 保持原始的容错逻辑
      try {
        const result = await chrome.storage.local.get('globalVars');
        return result.globalVars || {};
      } catch (storageError) {
        console.error('直接读取storage也失败:', storageError);
        return {};
      }
    }
  }

  // 简化版的全局变量检测（复制自config.js的逻辑）
  getUsedGlobalVars(workflow) {
    const usedVars = new Set();
    const globalVars = workflow.globalVars || {};

    // 遍历所有工作流步骤
    workflow.steps.forEach(step => {
      this.findVariablesInObject(step.config, usedVars);

      // 特殊处理JS脚本步骤
      if (step.type === 'script' && step.config.script) {
        this.findVariablesInScript(step.config.script, usedVars, globalVars);
      }
    });

    // 返回实际使用的变量及其值
    const usedGlobalVars = {};
    usedVars.forEach(varName => {
      if (globalVars.hasOwnProperty(varName)) {
        usedGlobalVars[varName] = globalVars[varName];
      }
    });

    return usedGlobalVars;
  }

  findVariablesInObject(obj, usedVars) {
    if (typeof obj === 'string') {
      const varPattern = /\{\{([^}]+)\}\}/g;
      let match;
      while ((match = varPattern.exec(obj)) !== null) {
        const varName = match[1].trim();
        usedVars.add(varName);
      }
    } else if (Array.isArray(obj)) {
      obj.forEach(item => {
        this.findVariablesInObject(item, usedVars);
      });
    } else if (typeof obj === 'object' && obj !== null) {
      Object.values(obj).forEach(value => {
        this.findVariablesInObject(value, usedVars);
      });
    }
  }

  findVariablesInScript(script, usedVars, globalVars) {
    if (typeof script !== 'string') return;

    const globalVarNames = Object.keys(globalVars);

    globalVarNames.forEach(varName => {
      const patterns = [
        new RegExp(`\\b${this.escapeRegExp(varName)}\\b`, 'g'),
        new RegExp(`workflow\\.getVar\\s*\\(\\s*['"\`]${this.escapeRegExp(varName)}['"\`]\\s*\\)`, 'g'),
        new RegExp(`workflow\\.hasVar\\s*\\(\\s*['"\`]${this.escapeRegExp(varName)}['"\`]\\s*\\)`, 'g')
      ];

      const isUsed = patterns.some(pattern => {
        const matches = pattern.test(script);
        pattern.lastIndex = 0;
        return matches;
      });

      if (isUsed) {
        usedVars.add(varName);
      }
    });
  }

  escapeRegExp(string) {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  async showGlobalVarsConfirmationInNewTab(workflowToExecute, usedGlobalVars) {
    // 生成唯一的确认ID
    const confirmationId = 'confirm_' + Date.now();

    // 将工作流和变量数据存储到临时存储中，包括popup的执行请求
    await chrome.storage.local.set({
      [`confirmation_${confirmationId}`]: {
        workflow: workflowToExecute,
        usedGlobalVars: usedGlobalVars,
        timestamp: Date.now()
      },
      [`execution_request_${confirmationId}`]: {
        workflow: workflowToExecute,
        timestamp: Date.now(),
        status: 'pending'
      }
    });

    // 发送消息给background script，让它监听确认结果
    chrome.runtime.sendMessage({
      action: 'setupConfirmationListener',
      confirmationId: confirmationId
    });

    // 创建确认页面URL
    const confirmationUrl = chrome.runtime.getURL(`confirmation.html?id=${confirmationId}`);

    // 打开新标签页
    chrome.tabs.create({ url: confirmationUrl });

    // 关闭popup（执行流程已经转移到background script）
    window.close();
  }

  // 保留原有的模态框方法作为备用
  async showGlobalVarsConfirmation(usedGlobalVars) {
    return new Promise((resolve) => {
      const modal = this.createGlobalVarsConfirmationModal(resolve, usedGlobalVars);
      document.body.appendChild(modal);
    });
  }

  createGlobalVarsConfirmationModal(resolve, usedGlobalVars) {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';
    overlay.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: rgba(0, 0, 0, 0.5);
      display: flex;
      justify-content: center;
      align-items: center;
      z-index: 1000;
    `;

    const modal = document.createElement('div');
    modal.className = 'confirmation-modal';
    modal.style.cssText = `
      background: white;
      border-radius: 8px;
      padding: 0;
      width: 500px;
      max-height: 80vh;
      overflow: hidden;
      box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
    `;

    // 创建表单内容
    const content = this.createConfirmationContent(usedGlobalVars);
    modal.appendChild(content);

    // 创建按钮区域
    const buttonArea = document.createElement('div');
    buttonArea.style.cssText = `
      padding: 16px 24px;
      border-top: 1px solid #e8e8e8;
      display: flex;
      justify-content: flex-end;
      gap: 12px;
      background: #f8f9fa;
    `;

    const cancelBtn = document.createElement('button');
    cancelBtn.textContent = '取消';
    cancelBtn.style.cssText = `
      padding: 8px 16px;
      border: 1px solid #d9d9d9;
      background: white;
      border-radius: 4px;
      cursor: pointer;
    `;

    const confirmBtn = document.createElement('button');
    confirmBtn.textContent = '确认执行';
    confirmBtn.style.cssText = `
      padding: 8px 16px;
      border: none;
      background: #1890ff;
      color: white;
      border-radius: 4px;
      cursor: pointer;
    `;

    // 事件处理
    cancelBtn.addEventListener('click', () => {
      document.body.removeChild(overlay);
      resolve(false);
    });

    confirmBtn.addEventListener('click', () => {
      // 更新全局变量
      this.updateGlobalVarsFromConfirmation();
      document.body.removeChild(overlay);
      resolve(true);
    });

    // 点击遮罩层关闭
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        document.body.removeChild(overlay);
        resolve(false);
      }
    });

    buttonArea.appendChild(cancelBtn);
    buttonArea.appendChild(confirmBtn);
    modal.appendChild(buttonArea);
    overlay.appendChild(modal);

    return overlay;
  }

  createConfirmationContent(usedGlobalVars) {
    const container = document.createElement('div');

    // 标题
    const header = document.createElement('div');
    header.style.cssText = `
      padding: 20px 24px;
      border-bottom: 1px solid #e8e8e8;
      background: #fafafa;
    `;

    const usedVarCount = Object.keys(usedGlobalVars).length;
    header.innerHTML = `
      <h3 style="margin: 0; color: #333; font-size: 16px;">确认全局变量</h3>
      <p style="margin: 8px 0 0 0; color: #666; font-size: 14px;">当前工作流使用了 <strong>${usedVarCount}</strong> 个全局变量，请确认以下变量的值</p>
    `;

    // 变量表格
    const tableContainer = document.createElement('div');
    tableContainer.style.cssText = `
      max-height: 400px;
      overflow-y: auto;
      padding: 0;
    `;

    const table = document.createElement('table');
    table.style.cssText = `
      width: 100%;
      border-collapse: collapse;
      font-size: 14px;
    `;

    const thead = document.createElement('thead');
    thead.innerHTML = `
      <tr style="background: #fafafa; border-bottom: 2px solid #e8e8e8;">
        <th style="padding: 12px; text-align: left; font-weight: 600; color: #333; width: 30%;">变量名</th>
        <th style="padding: 12px; text-align: left; font-weight: 600; color: #333;">变量值</th>
      </tr>
    `;

    const tbody = document.createElement('tbody');
    tbody.id = 'confirmationVarsBody';

    // 填充实际使用的变量数据
    Object.entries(usedGlobalVars).forEach(([name, value]) => {
      const row = document.createElement('tr');
      row.style.cssText = 'border-bottom: 1px solid #f0f0f0;';

      row.innerHTML = `
        <td style="padding: 12px; font-weight: 500; color: #333; width: 30%;">${this.escapeHtml(name)}</td>
        <td style="padding: 12px;">
          <input
            type="text"
            class="confirmation-var-input"
            data-var-name="${this.escapeHtml(name)}"
            value="${this.escapeHtml(value)}"
            style="
              width: 100%;
              padding: 8px 12px;
              border: 1px solid #d9d9d9;
              border-radius: 4px;
              font-size: 14px;
              font-family: 'Courier New', monospace;
              transition: border-color 0.2s ease;
            "
          />
        </td>
      `;

      tbody.appendChild(row);
    });

    table.appendChild(thead);
    table.appendChild(tbody);
    tableContainer.appendChild(table);

    container.appendChild(header);
    container.appendChild(tableContainer);

    return container;
  }

  updateGlobalVarsFromConfirmation() {
    const inputs = document.querySelectorAll('.confirmation-var-input');

    inputs.forEach(input => {
      const varName = input.getAttribute('data-var-name');
      const newValue = input.value.trim();

      // 同步到background script
      chrome.runtime.sendMessage({
        action: 'setGlobalVar',
        name: varName,
        value: newValue
      });
    });
  }

  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  showStatus(message, type) {
    this.statusMessage.textContent = message;
    this.statusMessage.className = `status-message status-${type}`;
    this.statusMessage.style.display = 'block';
  }

  hideStatus() {
    this.statusMessage.style.display = 'none';
  }

  // 简单的alert替代方法
  showAlert(message) {
    this.showStatus(message, 'error');
    setTimeout(() => {
      this.hideStatus();
    }, 3000);
  }
}

// 初始化popup管理器
document.addEventListener('DOMContentLoaded', function() {
  new PopupManager();
});
