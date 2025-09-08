class ConfirmationPage {
  constructor() {
    this.confirmationId = null;
    this.workflowData = null;
    this.usedGlobalVars = null;
    
    this.initializeElements();
    this.initialize();
  }

  initializeElements() {
    this.workflowInfo = document.getElementById('workflowInfo');
    this.loadingState = document.getElementById('loadingState');
    this.errorState = document.getElementById('errorState');
    this.errorMessage = document.getElementById('errorMessage');
    this.confirmationContent = document.getElementById('confirmationContent');
    this.emptyState = document.getElementById('emptyState');
    this.varCount = document.getElementById('varCount');
    this.variablesTableBody = document.getElementById('variablesTableBody');
    this.cancelBtn = document.getElementById('cancelBtn');
    this.confirmBtn = document.getElementById('confirmBtn');
    this.directExecuteBtn = document.getElementById('directExecuteBtn');
  }

  async initialize() {
    try {
      // 从URL获取确认ID
      const urlParams = new URLSearchParams(window.location.search);
      this.confirmationId = urlParams.get('id');

      if (!this.confirmationId) {
        throw new Error('缺少确认ID参数');
      }

      // 从存储中加载数据
      await this.loadConfirmationData();
      
      // 渲染界面
      this.renderConfirmationInterface();
      
      // 设置事件监听器
      this.setupEventListeners();

    } catch (error) {
      console.error('初始化失败:', error);
      this.showError(error.message);
    }
  }

  async loadConfirmationData() {
    const result = await chrome.storage.local.get(`confirmation_${this.confirmationId}`);
    const data = result[`confirmation_${this.confirmationId}`];

    if (!data) {
      throw new Error('确认数据已过期或不存在');
    }

    // 检查数据是否过期（5分钟）
    if (Date.now() - data.timestamp > 5 * 60 * 1000) {
      throw new Error('确认数据已过期，请重新发起执行');
    }

    this.workflowData = data.workflow;
    this.usedGlobalVars = data.usedGlobalVars;
  }

  renderConfirmationInterface() {
    // 隐藏加载状态
    this.loadingState.style.display = 'none';

    // 更新工作流信息
    this.workflowInfo.textContent = `工作流: ${this.workflowData.name}`;

    // 检查是否有使用的全局变量
    const varCount = Object.keys(this.usedGlobalVars).length;

    if (varCount === 0) {
      // 显示空状态
      this.emptyState.style.display = 'block';
      return;
    }

    // 显示确认内容
    this.confirmationContent.style.display = 'block';
    this.varCount.textContent = varCount;

    // 渲染变量表格
    this.renderVariablesTable();
  }

  renderVariablesTable() {
    this.variablesTableBody.innerHTML = '';

    Object.entries(this.usedGlobalVars).forEach(([name, value]) => {
      const row = document.createElement('tr');
      
      row.innerHTML = `
        <td>
          <div class="var-name">${this.escapeHtml(name)}</div>
        </td>
        <td>
          <textarea
            class="var-input"
            data-var-name="${this.escapeHtml(name)}"
            placeholder="输入变量值..."
            rows="1"
          >${this.escapeHtml(value)}</textarea>
        </td>
      `;

      this.variablesTableBody.appendChild(row);
    });

    // 为所有输入框添加自动调整高度功能
    this.setupAutoResize();
  }

  setupAutoResize() {
    const textareas = document.querySelectorAll('.var-input');
    textareas.forEach(textarea => {
      // 初始调整
      this.adjustTextareaHeight(textarea);
      
      // 输入时调整
      textarea.addEventListener('input', () => {
        this.adjustTextareaHeight(textarea);
      });
    });
  }

  adjustTextareaHeight(textarea) {
    textarea.style.height = 'auto';
    textarea.style.height = Math.max(40, textarea.scrollHeight) + 'px';
  }

  setupEventListeners() {
    // 取消按钮
    this.cancelBtn.addEventListener('click', () => {
      this.sendResult(false);
    });

    // 确认按钮
    this.confirmBtn.addEventListener('click', () => {
      this.confirmAndExecute();
    });

    // 直接执行按钮（无变量时）
    this.directExecuteBtn.addEventListener('click', () => {
      this.sendResult(true);
    });

    // 键盘快捷键
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        this.sendResult(false);
      } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        this.confirmAndExecute();
      }
    });
  }

  async confirmAndExecute() {
    try {
      this.confirmBtn.disabled = true;
      this.confirmBtn.textContent = '保存中...';

      // 收集所有修改的变量值
      const inputs = document.querySelectorAll('.var-input');
      const updates = [];

      inputs.forEach(input => {
        const varName = input.getAttribute('data-var-name');
        const newValue = input.value.trim();
        updates.push({ name: varName, value: newValue });
      });

      // 批量更新全局变量
      for (const update of updates) {
        await chrome.runtime.sendMessage({
          action: 'setGlobalVar',
          name: update.name,
          value: update.value
        });
      }

      // 发送确认结果
      this.sendResult(true);

    } catch (error) {
      console.error('保存变量失败:', error);
      this.confirmBtn.disabled = false;
      this.confirmBtn.textContent = '确认并执行';
      this.showError('保存变量失败，请重试');
    }
  }

  sendResult(confirmed) {
    // 发送结果到popup
    chrome.runtime.sendMessage({
      action: 'confirmationResult',
      confirmationId: this.confirmationId,
      confirmed: confirmed
    });

    // 显示结果状态
    if (confirmed) {
      document.body.innerHTML = `
        <div style="display: flex; flex-direction: column; justify-content: center; align-items: center; height: 100vh; text-align: center;">
          <div style="font-size: 64px; margin-bottom: 20px;">✅</div>
          <h2 style="color: #52c41a; margin-bottom: 10px;">确认成功</h2>
          <p style="color: #666;">工作流正在执行中，此页面将自动关闭...</p>
        </div>
      `;
    } else {
      document.body.innerHTML = `
        <div style="display: flex; flex-direction: column; justify-content: center; align-items: center; height: 100vh; text-align: center;">
          <div style="font-size: 64px; margin-bottom: 20px;">❌</div>
          <h2 style="color: #ff4d4f; margin-bottom: 10px;">已取消执行</h2>
          <p style="color: #666;">此页面将自动关闭...</p>
        </div>
      `;
    }

    // 1秒后关闭页面
    setTimeout(() => {
      window.close();
    }, 1000);
  }

  showError(message) {
    this.loadingState.style.display = 'none';
    this.errorMessage.textContent = message;
    this.errorState.style.display = 'block';
  }

  showError(message) {
    // 简单的错误提示，可以后续改为模态框
    const errorDiv = document.createElement('div');
    errorDiv.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      background: #ff4d4f;
      color: white;
      padding: 12px 16px;
      border-radius: 6px;
      box-shadow: 0 4px 12px rgba(0,0,0,0.3);
      z-index: 1001;
      font-size: 14px;
      max-width: 300px;
    `;
    errorDiv.textContent = message;

    document.body.appendChild(errorDiv);

    // 3秒后自动移除
    setTimeout(() => {
      if (document.body.contains(errorDiv)) {
        document.body.removeChild(errorDiv);
      }
    }, 3000);
  }

  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
}

// 初始化确认页面
document.addEventListener('DOMContentLoaded', function() {
  new ConfirmationPage();
});
