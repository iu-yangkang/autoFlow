// AUTO工作流配置页面逻辑

// IndexedDB管理类
class WorkflowDB {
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

  async saveWorkflow(workflow) {
    const workflowData = {
      id: workflow.id || Date.now().toString(),
      name: workflow.name || `工作流_${new Date().toLocaleString()}`,
      data: workflow,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString()
    };

    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['workflows'], 'readwrite');
      const store = transaction.objectStore('workflows');
      const request = store.put(workflowData);

      request.onsuccess = () => resolve(workflowData);
      request.onerror = () => reject(request.error);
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

  async deleteWorkflow(id) {
    return new Promise((resolve, reject) => {
      const transaction = this.db.transaction(['workflows'], 'readwrite');
      const store = transaction.objectStore('workflows');
      const request = store.delete(id);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(request.error);
    });
  }
}

// 全局函数：切换子流程选择器的显示
function toggleSubWorkflowSelect(selectElement, type) {
  const groupId = type + 'SubWorkflowGroup';
  const group = document.getElementById(groupId);

  if (selectElement.value === 'executeSubWorkflow') {
    group.style.display = 'block';
    // 加载工作流列表
    loadWorkflowList(type + 'SubWorkflowSelect');
  } else {
    group.style.display = 'none';
  }
}

// 模态框内的子流程选择器切换函数
function toggleSubWorkflowSelectInModal(selectElement, type, dialog) {
  const groupId = type + 'SubWorkflowGroup';
  const group = dialog.querySelector('#' + groupId);

  if (selectElement.value === 'executeSubWorkflow') {
    group.style.display = 'block';
    // 加载工作流列表
    const subWorkflowSelectId = type + 'SubWorkflowSelect';
    loadWorkflowListInModal(subWorkflowSelectId, dialog);
  } else {
    group.style.display = 'none';
  }
}

// 在模态框中加载工作流列表
async function loadWorkflowListInModal(selectId, dialog) {
  const select = dialog.querySelector('#' + selectId);
  if (!select) return;

  try {
    // 保存当前选中的值
    const currentValue = select.value;

    // 显示加载状态
    select.innerHTML = '<option value="">正在加载工作流列表...</option>';

    // 从IndexedDB获取所有工作流
    const workflows = await getAllWorkflows();

    // 清空现有选项
    select.innerHTML = '<option value="">请选择要执行的子流程</option>';

    // 添加工作流选项
    workflows.forEach(workflow => {
      const option = document.createElement('option');
      option.value = workflow.id;
      option.textContent = `${workflow.name} (${workflow.steps}个步骤)`;
      if (workflow.id === currentValue) {
        option.selected = true;
      }
      select.appendChild(option);
    });

    console.log('已从IndexedDB加载', workflows.length, '个工作流到模态框选择器');

  } catch (error) {
    console.error('加载工作流列表失败:', error);
    select.innerHTML = '<option value="">加载工作流列表失败</option>';
  }
}

// 从IndexedDB获取所有工作流
async function getAllWorkflows() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('AutoWorkflowDB', 1);

    request.onerror = () => {
      console.error('打开IndexedDB失败');
      resolve([]); // 返回空数组而不是reject，避免中断流程
    };

    request.onsuccess = (event) => {
      const db = event.target.result;

      if (!db.objectStoreNames.contains('workflows')) {
        console.warn('workflows对象存储不存在');
        resolve([]);
        return;
      }

      const transaction = db.transaction(['workflows'], 'readonly');
      const store = transaction.objectStore('workflows');
      const getAllRequest = store.getAll();

      getAllRequest.onsuccess = () => {
        console.log('=== IndexedDB原始数据 ===', getAllRequest.result);
        const workflows = getAllRequest.result.map(item => {
          console.log('=== 处理工作流项 ===');
          console.log('原始项:', JSON.stringify(item, null, 2));

          // 尝试多种可能的数据结构
          let stepsCount = 0;
          let workflowName = item.name || '未命名工作流';
          let workflowData = null;

          // 根据实际数据结构解析
          if (item.data && item.data.steps) {
            // 实际的数据结构：item.data.steps
            stepsCount = item.data.steps.length;
            workflowData = item.data;
            workflowName = item.data.name || workflowName;
            console.log(`✓ 找到步骤 via item.data.steps:`, stepsCount);
          } else if (item.workflow && item.workflow.steps) {
            stepsCount = item.workflow.steps.length;
            workflowData = item.workflow;
            workflowName = item.workflow.name || workflowName;
            console.log(`✓ 找到步骤 via item.workflow.steps:`, stepsCount);
          } else if (item.steps) {
            stepsCount = item.steps.length;
            workflowData = { steps: item.steps, name: workflowName };
            console.log(`✓ 找到步骤 via item.steps:`, stepsCount);
          } else {
            console.log('❌ 未找到步骤数据');
          }

          console.log('最终结果 - 步骤数:', stepsCount, '名称:', workflowName);

          return {
            id: item.id,
            name: workflowName,
            steps: stepsCount,
            workflow: workflowData,
            originalData: item // 保留原始数据用于调试
          };
        });
        console.log('=== 处理后的工作流数据 ===', workflows);
        resolve(workflows);
      };

      getAllRequest.onerror = () => {
        console.error('获取工作流列表失败');
        resolve([]);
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

// 全局函数：切换子流程选择器的显示（保留用于向后兼容）
function toggleSubWorkflowSelect(selectElement, type) {
  const groupId = type + 'SubWorkflowGroup';
  const group = document.getElementById(groupId);

  if (selectElement.value === 'executeSubWorkflow') {
    group.style.display = 'block';
    // 加载工作流列表
    loadWorkflowList(type + 'SubWorkflowSelect');
  } else {
    group.style.display = 'none';
  }
}

// 加载工作流列表（保留用于向后兼容）
async function loadWorkflowList(selectId) {
  const select = document.getElementById(selectId);
  if (!select) return;

  try {
    // 从localStorage获取所有工作流
    const workflows = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith('workflow_')) {
        try {
          const workflowData = JSON.parse(localStorage.getItem(key));
          if (workflowData && workflowData.workflow) {
            workflows.push({
              id: key,
              name: workflowData.workflow.name || '未命名工作流',
              steps: workflowData.workflow.steps ? workflowData.workflow.steps.length : 0
            });
          }
        } catch (e) {
          console.warn('解析工作流数据失败:', key, e);
        }
      }
    }

    // 清空现有选项
    select.innerHTML = '<option value="">请选择要执行的子流程</option>';

    // 添加工作流选项
    workflows.forEach(workflow => {
      const option = document.createElement('option');
      option.value = workflow.id;
      option.textContent = `${workflow.name} (${workflow.steps}个步骤)`;
      select.appendChild(option);
    });

    console.log('已加载', workflows.length, '个工作流到选择器');

  } catch (error) {
    console.error('加载工作流列表失败:', error);
    select.innerHTML = '<option value="">加载工作流列表失败</option>';
  }
}

class WorkflowConfig {
  constructor() {
    this.workflow = {
      name: '',
      steps: [],
      globalVars: {}
    };

    this.draggedElement = null;
    this.draggedStepId = null; // 用于步骤重排
    this.stepCounter = 0;
    this.selectedStep = null;
    this.connections = [];
    this.isConnecting = false;
    this.connectionStart = null;
    this.workflowDB = new WorkflowDB();

    // 缩放相关属性
    this.zoomLevel = 1;
    this.minZoom = 0.3;
    this.maxZoom = 3;
    this.zoomStep = 0.1;

    // 操作类型帮助信息
    this.operationHelp = {
      openPage: {
        title: '打开网页',
        description: '在浏览器中打开指定的网页地址',
        usage: '输入完整的URL地址（如：https://www.baidu.com），工作流会自动打开该页面。支持使用全局变量。',
        example: '示例：打开百度首页进行搜索操作'
      },
      wait: {
        title: '等待时间',
        description: '暂停工作流执行指定的时间',
        usage: '设置等待的秒数，工作流会暂停执行直到时间到达。常用于等待页面加载或动画完成。',
        example: '示例：等待3秒让页面完全加载'
      },
      click: {
        title: '点击元素',
        description: '模拟鼠标点击页面上的元素',
        usage: '通过CSS选择器定位元素并点击。可以点击按钮、链接、图片等任何可点击的元素。',
        example: '示例：点击搜索按钮提交查询'
      },
      input: {
        title: '输入文本',
        description: '在输入框中输入指定的文本内容',
        usage: '通过CSS选择器定位输入框，然后输入文本。支持清空原有内容或追加内容。',
        example: '示例：在搜索框中输入关键词'
      },
      extract: {
        title: '提取数据',
        description: '从页面中提取文本或属性值并保存到变量',
        usage: '使用CSS选择器定位元素，提取其文本内容或属性值，保存到指定变量中供后续步骤使用。',
        example: '示例：提取商品价格保存到price变量'
      },
      script: {
        title: '执行JS脚本',
        description: '在页面中执行自定义的JavaScript代码',
        usage: '编写JavaScript代码来实现复杂的页面操作或数据处理。可以访问页面DOM、全局变量和自定义函数库。',
        example: '示例：workflow.hoverAndClickByChineseText("登录", 1000) 或 workflow.selectByText("#city", "深圳市")'
      },
      api: {
        title: '域内API调用',
        description: '在当前网页环境中调用API接口',
        usage: '在指定的网页对象中发送HTTP请求，可以携带页面的Cookie和认证信息。支持JSON、表单等多种数据格式。',
        example: '示例：调用当前网站的用户信息API'
      },
      externalApi: {
        title: '域外API调用',
        description: '调用外部API接口，不受跨域限制',
        usage: '通过后台代理发送HTTP请求到任意外部API，支持完整的HTTP配置包括自定义请求头。',
        example: '示例：调用第三方天气API获取天气信息'
      },
      condition: {
        title: '条件判断',
        description: '根据变量值进行条件判断，控制流程执行',
        usage: '设置判断条件（如变量比较），根据True/False结果决定是继续执行、终止流程还是人工确认。支持数值比较、字符串匹配等多种判断类型。',
        example: '示例：判断商品价格是否大于100，决定是否继续处理'
      },
      dingding: {
        title: '钉钉通知',
        description: '发送消息到钉钉群聊',
        usage: '配置钉钉机器人的Webhook地址，发送文本或Markdown格式的消息到群聊中。',
        example: '示例：工作流完成后发送通知消息'
      },
      closePage: {
        title: '关闭页面',
        description: '关闭当前浏览器标签页',
        usage: '关闭当前正在操作的浏览器标签页。通常用于清理或结束某个页面的操作。',
        example: '示例：完成操作后关闭临时打开的页面'
      },
      returnToPage: {
        title: '返回网页',
        description: '返回到之前流程中的某个页面',
        usage: '选择返回到流程中之前访问过的某个页面，就像在浏览器中切换标签页一样。不对页面进行任何操作，仅仅是切换到指定页面。',
        example: '示例：返回到步骤5中打开的商品详情页'
      },
      terminateWorkflow: {
        title: '流程终止',
        description: '立即终止整个工作流的执行',
        usage: '执行到此步骤时，工作流将立即停止，不再执行后续步骤。可以设置终止原因和消息。',
        example: '示例：检测到错误条件时终止流程'
      },
      log: {
        title: '日志打印',
        description: '在执行日志中输出调试信息',
        usage: '输出自定义的日志信息，用于调试工作流或记录执行过程。支持输出变量值。',
        example: '示例：记录当前处理的数据状态'
      },

    };

    this.initializeElements();
    this.setupEventListeners();
    this.initialize();
  }

  async initialize() {
    try {
      // 等待数据库初始化
      await this.initializeDB();

      // 等待全局变量加载完成
      await this.loadGlobalVars();

      // 初始化画布缩放
      this.initializeCanvasZoom();

      // 更新显示
      this.updateJsonDisplay();

      console.log('工作流配置页面初始化完成');
    } catch (error) {
      console.error('初始化失败:', error);
      // 即使加载失败，也要显示基本界面
      this.updateJsonDisplay();
    }
  }

  async initializeDB() {
    try {
      await this.workflowDB.init();
      this.loadWorkflowList();
    } catch (error) {
      console.error('初始化数据库失败:', error);
    }
  }
  
  initializeElements() {
    console.log('🔍 [DEBUG] initializeElements被调用');

    this.canvas = document.getElementById('canvas');
    console.log('🔍 [DEBUG] 画布元素查找结果:', this.canvas);

    this.jsonContent = document.getElementById('jsonContent');
    this.logsContent = document.getElementById('logsContent');

    this.saveBtn = document.getElementById('saveBtn');
    this.exportBtn = document.getElementById('exportBtn');
    this.loadBtn = document.getElementById('loadBtn');
    this.workflowsBtn = document.getElementById('workflowsBtn');
    this.globalVarsBtn = document.getElementById('globalVarsBtn');
    this.showLogBtn = document.getElementById('showLogBtn');
    this.runBtn = document.getElementById('runBtn');

    if (!this.canvas) {
      console.error('🔍 [ERROR] 画布元素未找到！');
      return;
    }

    // 初始化画布高度，确保有滚动空间
    this.updateCanvasHeight();

    // 调试：检查画布状态
    console.log('🔍 [DEBUG] 画布元素:', this.canvas);
    console.log('🔍 [DEBUG] 画布计算样式:', window.getComputedStyle(this.canvas));
    console.log('🔍 [DEBUG] 画布滚动高度:', this.canvas.scrollHeight);
    console.log('🔍 [DEBUG] 画布客户端高度:', this.canvas.clientHeight);

    console.log('🔍 [DEBUG] 画布初始化完成 - 滚动高度:', this.canvas.scrollHeight);
    console.log('🔍 [DEBUG] 画布初始化完成 - 客户端高度:', this.canvas.clientHeight);
    this.clearBtn = document.getElementById('clearBtn');

    // 下拉菜单元素
    this.moreActionsDropdown = document.getElementById('moreActionsDropdown');
    this.moreActionsBtn = document.getElementById('moreActionsBtn');

    // 日志窗口元素
    this.logModal = document.getElementById('logModal');
    this.logModalHeader = document.getElementById('logModalHeader');
    this.logStatus = document.getElementById('logStatus');
    this.logMinimizeBtn = document.getElementById('logMinimizeBtn');
    this.logCloseBtn = document.getElementById('logCloseBtn');

    // 右侧面板元素
    this.rightPanel = document.getElementById('rightPanel');
    this.panelToggleBtn = document.getElementById('panelToggleBtn');
    this.toggleIcon = document.getElementById('toggleIcon');

    // 缩放控制器元素
    this.zoomInBtn = document.getElementById('zoomInBtn');
    this.zoomOutBtn = document.getElementById('zoomOutBtn');
    this.zoomResetBtn = document.getElementById('zoomResetBtn');
    this.zoomDisplay = document.getElementById('zoomDisplay');
    this.zoomHint = document.getElementById('zoomHint');
  }
  
  setupEventListeners() {
    // 帮助图标事件
    this.setupHelpIcons();

    // 拖拽事件
    this.setupDragAndDrop();

    // 页面可见性变化监听器 - 重新加载全局变量
    document.addEventListener('visibilitychange', () => {
      if (!document.hidden) {
        console.log('页面重新激活，重新加载全局变量');
        this.loadGlobalVars();
      }
    });

    // 窗口焦点事件监听器
    window.addEventListener('focus', () => {
      console.log('窗口获得焦点，重新加载全局变量');
      this.loadGlobalVars();
    });

    // 工具栏按钮
    this.saveBtn.addEventListener('click', () => this.saveWorkflow());
    this.exportBtn.addEventListener('click', async () => {
      await this.exportCurrentWorkflow();
      this.closeDropdown();
    });
    this.loadBtn.addEventListener('click', () => {
      this.loadWorkflow();
      this.closeDropdown();
    });
    this.workflowsBtn.addEventListener('click', () => {
      this.showWorkflowsModal();
      this.closeDropdown();
    });
    this.globalVarsBtn.addEventListener('click', () => {
      this.showGlobalVarsManager();
      this.closeDropdown();
    });
    this.showLogBtn.addEventListener('click', () => {
      this.showLogModal();
      this.closeDropdown();
    });
    this.runBtn.addEventListener('click', () => this.executeWorkflow());
    this.clearBtn.addEventListener('click', async () => await this.clearCanvas());

    // 下拉菜单功能
    this.setupDropdownMenu();

    // 日志窗口控制
    this.setupLogModal();

    // 右侧面板控制
    this.setupRightPanel();

    // 缩放控制器
    this.setupZoomControls();

    // 添加连接模式按钮
    this.addConnectionButton();

    // 添加自动排列按钮
    this.addArrangeButton();

    // 画布点击事件
    this.canvas.addEventListener('click', (e) => {
      if (e.target === this.canvas) {
        this.deselectStep();
        if (this.isConnecting) {
          this.cancelConnection();
        }
      }
    });
  }

  addConnectionButton() {
    const connectBtn = document.getElementById('connectBtn');
    if (connectBtn) {
      connectBtn.addEventListener('click', () => this.toggleConnectionMode());
    }
  }

  addArrangeButton() {
    const arrangeBtn = document.getElementById('arrangeBtn');
    if (arrangeBtn) {
      arrangeBtn.addEventListener('click', async () => {
        await this.autoArrangeSteps();
        this.closeDropdown(); // 关闭下拉菜单
      });
    }
  }

  toggleConnectionMode() {
    this.isConnecting = !this.isConnecting;
    const connectBtn = document.getElementById('connectBtn');

    if (this.isConnecting) {
      connectBtn.textContent = '退出连接模式';
      connectBtn.style.color = '#ff4d4f';
      connectBtn.style.fontWeight = 'bold';
      this.canvas.style.cursor = 'crosshair';
      this.closeDropdown(); // 关闭下拉菜单
    } else {
      connectBtn.textContent = '连接模式';
      connectBtn.style.color = '#333';
      connectBtn.style.fontWeight = 'normal';
      this.canvas.style.cursor = '';
      this.cancelConnection();
    }
  }

  cancelConnection() {
    this.connectionStart = null;
    // 移除临时连接线
    const tempLine = document.querySelector('.temp-connection');
    if (tempLine) {
      tempLine.remove();
    }
  }

  showDragPreview(x, y) {
    // 移除现有预览
    this.hideDragPreview();

    if (!this.draggedElement) return;

    // 创建预览节点
    const preview = document.createElement('div');
    preview.id = 'dragPreview';
    preview.style.cssText = `
      position: absolute;
      left: ${x}px;
      top: ${y}px;
      width: 150px;
      height: 60px;
      background: rgba(24, 144, 255, 0.3);
      border: 2px dashed #1890ff;
      border-radius: 8px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 12px;
      color: #1890ff;
      pointer-events: none;
      z-index: 1000;
    `;
    preview.textContent = this.draggedElement.text;

    this.canvas.appendChild(preview);
  }

  hideDragPreview() {
    const preview = document.getElementById('dragPreview');
    if (preview) {
      preview.remove();
    }
  }

  setupLogModal() {
    // 最小化按钮
    this.logMinimizeBtn.addEventListener('click', () => {
      this.toggleLogModal();
    });

    // 关闭按钮
    this.logCloseBtn.addEventListener('click', () => {
      this.hideLogModal();
    });

    // 拖拽功能
    this.setupLogModalDrag();
  }

  setupLogModalDrag() {
    let isDragging = false;
    let startX, startY, startLeft, startTop;

    this.logModalHeader.addEventListener('mousedown', (e) => {
      if (e.target.closest('.log-modal-btn')) return; // 不在按钮上才能拖拽

      isDragging = true;
      startX = e.clientX;
      startY = e.clientY;

      const rect = this.logModal.getBoundingClientRect();
      startLeft = rect.left;
      startTop = rect.top;

      document.addEventListener('mousemove', handleMouseMove);
      document.addEventListener('mouseup', handleMouseUp);

      this.logModalHeader.style.cursor = 'grabbing';
    });

    const handleMouseMove = (e) => {
      if (!isDragging) return;

      const deltaX = e.clientX - startX;
      const deltaY = e.clientY - startY;

      const newLeft = Math.max(0, Math.min(window.innerWidth - this.logModal.offsetWidth, startLeft + deltaX));
      const newTop = Math.max(0, Math.min(window.innerHeight - this.logModal.offsetHeight, startTop + deltaY));

      this.logModal.style.left = newLeft + 'px';
      this.logModal.style.top = newTop + 'px';
      this.logModal.style.right = 'auto'; // 取消right定位
    };

    const handleMouseUp = () => {
      isDragging = false;
      this.logModalHeader.style.cursor = 'move';
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseup', handleMouseUp);
    };
  }

  showLogModal() {
    this.logModal.classList.add('show');
    this.logModal.classList.remove('minimized');
    this.logMinimizeBtn.textContent = '−';
    this.logMinimizeBtn.title = '最小化';
  }

  hideLogModal() {
    this.logModal.classList.remove('show');
    this.logModal.classList.remove('minimized');
  }

  toggleLogModal() {
    if (this.logModal.classList.contains('minimized')) {
      // 当前是最小化状态，要展开
      this.logModal.classList.remove('minimized');
      this.logMinimizeBtn.textContent = '−';
      this.logMinimizeBtn.title = '最小化';
    } else {
      // 当前是展开状态，要最小化
      this.logModal.classList.add('minimized');
      this.logMinimizeBtn.textContent = '□';
      this.logMinimizeBtn.title = '展开';
    }
  }

  showLogsPanel() {
    // 显示日志窗口
    this.showLogModal();
  }

  updateLogStatus(status) {
    if (this.logStatus) {
      this.logStatus.textContent = status ? `(${status})` : '';
    }
  }

  // 设置右侧面板功能
  setupRightPanel() {
    // 面板切换按钮事件
    this.panelToggleBtn.addEventListener('click', () => {
      this.toggleRightPanel();
    });

    // 初始化面板状态
    this.isRightPanelExpanded = false;
  }

  // 切换右侧面板展开/折叠状态
  toggleRightPanel() {
    this.isRightPanelExpanded = !this.isRightPanelExpanded;

    if (this.isRightPanelExpanded) {
      // 展开面板
      this.rightPanel.classList.remove('collapsed');
      this.rightPanel.classList.add('expanded');
      document.body.classList.add('right-panel-expanded');

      // 更新按钮提示
      this.panelToggleBtn.title = '收起JSON配置';

    } else {
      // 折叠面板
      this.rightPanel.classList.remove('expanded');
      this.rightPanel.classList.add('collapsed');
      document.body.classList.remove('right-panel-expanded');

      // 更新按钮提示
      this.panelToggleBtn.title = '展开JSON配置';
    }
  }

  // 展开右侧面板
  expandRightPanel() {
    if (!this.isRightPanelExpanded) {
      this.toggleRightPanel();
    }
  }

  // 折叠右侧面板
  collapseRightPanel() {
    if (this.isRightPanelExpanded) {
      this.toggleRightPanel();
    }
  }

  // 初始化画布缩放功能
  initializeCanvasZoom() {
    console.log('初始化画布缩放功能...');
    // 监听画布的滚轮事件
    this.canvas.addEventListener('wheel', (e) => {
      console.log('滚轮事件:', e.ctrlKey, e.deltaY);
      // 只有按住Ctrl键时才进行缩放
      if (e.ctrlKey) {
        e.preventDefault(); // 阻止页面滚动
        console.log('Ctrl+滚轮缩放');

        // 获取鼠标在画布中的位置
        const rect = this.canvas.getBoundingClientRect();
        const mouseX = e.clientX - rect.left;
        const mouseY = e.clientY - rect.top;

        // 计算缩放方向
        const delta = e.deltaY > 0 ? -this.zoomStep : this.zoomStep;
        const newZoom = Math.max(this.minZoom, Math.min(this.maxZoom, this.zoomLevel + delta));

        console.log(`缩放: ${this.zoomLevel} -> ${newZoom}`);

        // 应用缩放
        this.setZoom(newZoom, mouseX, mouseY);

        // 隐藏提示
        this.hideZoomHint();
      } else if (e.deltaY !== 0) {
        // 如果没有按Ctrl键但在滚动，显示提示
        this.showZoomHint();
      }
    }, { passive: false });

    // 监听鼠标进入画布
    this.canvas.addEventListener('mouseenter', () => {
      // 延迟显示提示，避免过于频繁
      this.zoomHintTimeout = setTimeout(() => {
        this.showZoomHint();
      }, 1000);
    });

    // 监听鼠标离开画布
    this.canvas.addEventListener('mouseleave', () => {
      clearTimeout(this.zoomHintTimeout);
      this.hideZoomHint();
    });

    // 初始化缩放显示
    this.updateZoomDisplay();
  }

  // 设置缩放级别
  setZoom(newZoom, centerX = null, centerY = null) {
    console.log(`设置缩放级别: ${this.zoomLevel} -> ${newZoom}`);
    const oldZoom = this.zoomLevel;
    this.zoomLevel = newZoom;

    // 更新所有步骤的缩放
    this.updateStepsZoom();

    // 重新绘制连接线以适应新的缩放级别
    this.redrawAllConnections();

    this.updateZoomDisplay();
  }

  // 更新所有步骤的缩放
  updateStepsZoom() {
    const steps = this.canvas.querySelectorAll('.step-node');
    console.log(`找到 ${steps.length} 个步骤节点，应用缩放 ${this.zoomLevel}`);

    steps.forEach((step, index) => {
      const stepId = step.id;
      const stepData = this.workflow.steps.find(s => s.id === stepId);

      if (stepData) {
        console.log(`应用缩放到步骤 ${index + 1}: ${stepId}`);

        // 只缩放步骤节点本身，位置保持不变
        step.style.transform = `scale(${this.zoomLevel})`;
        step.style.transformOrigin = 'center center'; // 从中心缩放，保持间距不变

        // 位置完全不变，保持原始间距
        step.style.left = `${stepData.position.x}px`;
        step.style.top = `${stepData.position.y}px`;
      }
    });
  }

  // 重置缩放
  resetZoom() {
    this.zoomLevel = 1;
    this.updateStepsZoom();
    this.redrawAllConnections();
    this.updateZoomDisplay();
  }

  // 更新缩放显示
  updateZoomDisplay() {
    const zoomPercentage = Math.round(this.zoomLevel * 100);
    if (this.zoomDisplay) {
      this.zoomDisplay.textContent = `${zoomPercentage}%`;
    }

    // 更新按钮状态
    if (this.zoomInBtn) {
      this.zoomInBtn.disabled = this.zoomLevel >= this.maxZoom;
    }
    if (this.zoomOutBtn) {
      this.zoomOutBtn.disabled = this.zoomLevel <= this.minZoom;
    }
  }

  // 放大
  zoomIn() {
    const newZoom = Math.min(this.maxZoom, this.zoomLevel + this.zoomStep);
    this.setZoom(newZoom);
  }

  // 缩小
  zoomOut() {
    const newZoom = Math.max(this.minZoom, this.zoomLevel - this.zoomStep);
    this.setZoom(newZoom);
  }

  // 设置缩放控制器
  setupZoomControls() {
    console.log('设置缩放控制器...');
    console.log('zoomInBtn:', this.zoomInBtn);
    console.log('zoomOutBtn:', this.zoomOutBtn);
    console.log('zoomResetBtn:', this.zoomResetBtn);
    console.log('zoomDisplay:', this.zoomDisplay);

    // 放大按钮
    if (this.zoomInBtn) {
      this.zoomInBtn.addEventListener('click', () => {
        console.log('点击放大按钮');
        this.zoomIn();
      });
    } else {
      console.error('zoomInBtn 元素未找到');
    }

    // 缩小按钮
    if (this.zoomOutBtn) {
      this.zoomOutBtn.addEventListener('click', () => {
        console.log('点击缩小按钮');
        this.zoomOut();
      });
    } else {
      console.error('zoomOutBtn 元素未找到');
    }

    // 重置按钮
    if (this.zoomResetBtn) {
      this.zoomResetBtn.addEventListener('click', () => {
        console.log('点击重置按钮');
        this.resetZoom();
      });
    } else {
      console.error('zoomResetBtn 元素未找到');
    }

    // 缩放显示点击重置
    if (this.zoomDisplay) {
      this.zoomDisplay.addEventListener('click', () => {
        console.log('点击缩放显示');
        this.resetZoom();
      });
      this.zoomDisplay.style.cursor = 'pointer';
      this.zoomDisplay.title = '点击重置缩放';
    } else {
      console.error('zoomDisplay 元素未找到');
    }
  }

  // 显示缩放提示
  showZoomHint() {
    if (this.zoomHint && !this.zoomHint.classList.contains('show')) {
      this.zoomHint.classList.add('show');

      // 3秒后自动隐藏
      clearTimeout(this.zoomHintHideTimeout);
      this.zoomHintHideTimeout = setTimeout(() => {
        this.hideZoomHint();
      }, 3000);
    }
  }

  // 隐藏缩放提示
  hideZoomHint() {
    if (this.zoomHint) {
      this.zoomHint.classList.remove('show');
      clearTimeout(this.zoomHintHideTimeout);
    }
  }

  // 设置帮助图标功能
  setupHelpIcons() {
    // 为所有帮助图标添加事件监听器
    document.addEventListener('click', (e) => {
      if (e.target.classList.contains('help-icon')) {
        e.stopPropagation(); // 阻止事件冒泡，避免触发拖拽
        const helpType = e.target.getAttribute('data-help');
        this.showHelpTooltip(e.target, helpType);
      }
    });

    // 点击其他地方隐藏提示框
    document.addEventListener('click', (e) => {
      if (!e.target.classList.contains('help-icon')) {
        this.hideAllTooltips();
      }
    });
  }

  // 显示帮助提示框
  showHelpTooltip(iconElement, helpType) {
    // 先隐藏所有提示框
    this.hideAllTooltips();

    const helpInfo = this.operationHelp[helpType];
    if (!helpInfo) return;

    // 创建提示框
    const tooltip = document.createElement('div');
    tooltip.className = 'help-tooltip show';
    tooltip.innerHTML = `
      <div style="font-weight: bold; margin-bottom: 8px; color: #1890ff;">${helpInfo.title}</div>
      <div style="margin-bottom: 8px;">${helpInfo.description}</div>
      <div style="margin-bottom: 8px; font-size: 12px; color: #ccc;">使用方法：</div>
      <div style="margin-bottom: 8px; font-size: 12px;">${helpInfo.usage}</div>
      <div style="font-size: 12px; color: #52c41a; font-style: italic;">${helpInfo.example}</div>
    `;

    // 定位提示框
    const rect = iconElement.getBoundingClientRect();
    tooltip.style.left = (rect.left - 150) + 'px'; // 向左偏移，避免超出屏幕
    tooltip.style.top = (rect.bottom + 10) + 'px';

    // 添加到页面
    document.body.appendChild(tooltip);

    // 存储引用以便后续清理
    this.currentTooltip = tooltip;
  }

  // 隐藏所有提示框
  hideAllTooltips() {
    if (this.currentTooltip) {
      this.currentTooltip.remove();
      this.currentTooltip = null;
    }
  }

  // 优化：设置全局变量变化监听器（不改变原始逻辑）
  setupGlobalVarChangeListener() {
    // 避免重复设置监听器
    if (this.globalVarChangeListenerSetup) {
      return;
    }
    this.globalVarChangeListenerSetup = true;

    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (message.action === 'globalVarsChanged') {
        console.log('收到全局变量变化通知:', message);

        // 更新本地数据 - 直接使用message.allVars
        this.workflow.globalVars = message.allVars || {};
        console.log('🔍 [DEBUG] 通过通知更新本地变量:', this.workflow.globalVars);

        // 更新UI显示
        this.renderGlobalVarsTable();
        this.updateJsonDisplay();

        sendResponse({success: true});
      }
    });
  }

  async showGlobalVarsConfirmation(usedGlobalVars) {
    return new Promise((resolve) => {
      const modal = this.createGlobalVarsConfirmationModal(resolve, usedGlobalVars);
      document.body.appendChild(modal);
    });
  }

  // 分析工作流中实际使用的全局变量（包括所有可能的子流程）
  getUsedGlobalVars() {
    const usedVars = new Set();
    const checkedWorkflows = new Set(); // 防止循环引用

    // 递归检查主流程和所有子流程
    this.analyzeWorkflowGlobalVars(this.workflow, usedVars, checkedWorkflows);

    // 返回实际使用的变量及其值
    const usedGlobalVars = {};
    usedVars.forEach(varName => {
      if (this.workflow.globalVars.hasOwnProperty(varName)) {
        usedGlobalVars[varName] = this.workflow.globalVars[varName];
      }
    });

    console.log('🔍 [DEBUG] 检测到的全局变量使用:', Array.from(usedVars));
    console.log('🔍 [DEBUG] 检查的工作流:', Array.from(checkedWorkflows));

    return usedGlobalVars;
  }

  // 递归分析工作流及其子流程中的全局变量使用
  async analyzeWorkflowGlobalVars(workflow, usedVars, checkedWorkflows) {
    if (!workflow || !workflow.steps) return;

    // 防止循环引用
    const workflowId = workflow.id || 'main';
    if (checkedWorkflows.has(workflowId)) {
      console.log('🔍 [DEBUG] 跳过已检查的工作流:', workflowId);
      return;
    }
    checkedWorkflows.add(workflowId);

    console.log('🔍 [DEBUG] 分析工作流:', workflow.name || workflowId, '步骤数:', workflow.steps.length);

    // 遍历所有工作流步骤
    for (const step of workflow.steps) {
      // 检查步骤配置中的所有字符串值
      this.findVariablesInObject(step.config, usedVars);

      // 特殊处理JS脚本步骤
      if (step.type === 'script' && step.config.script) {
        this.findVariablesInScript(step.config.script, usedVars);
      }

      // 特殊处理条件判断步骤中的子流程
      if (step.type === 'condition') {
        await this.analyzeConditionSubWorkflows(step.config, usedVars, checkedWorkflows);
      }
    }
  }

  // 分析条件判断步骤中的子流程
  async analyzeConditionSubWorkflows(conditionConfig, usedVars, checkedWorkflows) {
    const subWorkflowIds = [];

    // 收集所有可能的子流程ID
    if (conditionConfig.trueAction === 'executeSubWorkflow' && conditionConfig.trueSubWorkflow) {
      subWorkflowIds.push(conditionConfig.trueSubWorkflow);
    }
    if (conditionConfig.falseAction === 'executeSubWorkflow' && conditionConfig.falseSubWorkflow) {
      subWorkflowIds.push(conditionConfig.falseSubWorkflow);
    }

    // 递归分析每个子流程
    for (const subWorkflowId of subWorkflowIds) {
      console.log('🔍 [DEBUG] 检查子流程:', subWorkflowId);

      try {
        // 从IndexedDB获取子流程定义
        const subWorkflowData = await this.getWorkflowFromIndexedDB(subWorkflowId);
        if (subWorkflowData && subWorkflowData.data) {
          const subWorkflow = {
            id: subWorkflowId,
            name: subWorkflowData.name,
            steps: subWorkflowData.data.steps,
            globalVars: this.workflow.globalVars // 子流程使用相同的全局变量
          };

          // 递归分析子流程
          await this.analyzeWorkflowGlobalVars(subWorkflow, usedVars, checkedWorkflows);
        } else {
          console.warn('🔍 [DEBUG] 子流程不存在或数据无效:', subWorkflowId);
        }
      } catch (error) {
        console.error('🔍 [DEBUG] 获取子流程失败:', subWorkflowId, error);
      }
    }
  }

  // 从IndexedDB获取工作流（用于全局变量检测）
  async getWorkflowFromIndexedDB(workflowId) {
    return new Promise((resolve) => {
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
          resolve(getRequest.result);
        };

        getRequest.onerror = () => {
          console.error('获取工作流失败:', workflowId);
          resolve(null);
        };
      };
    });
  }

  // 异步版本的全局变量检测（支持子流程）
  async getUsedGlobalVarsAsync() {
    const usedVars = new Set();
    const checkedWorkflows = new Set(); // 防止循环引用

    // 递归检查主流程和所有子流程
    await this.analyzeWorkflowGlobalVars(this.workflow, usedVars, checkedWorkflows);

    // 返回实际使用的变量及其值
    const usedGlobalVars = {};
    usedVars.forEach(varName => {
      if (this.workflow.globalVars.hasOwnProperty(varName)) {
        usedGlobalVars[varName] = this.workflow.globalVars[varName];
      }
    });

    console.log('🔍 [DEBUG] 最终检测到的全局变量使用:', Array.from(usedVars));
    console.log('🔍 [DEBUG] 最终检查的工作流:', Array.from(checkedWorkflows));

    return usedGlobalVars;
  }

  // 递归查找对象中的变量引用
  findVariablesInObject(obj, usedVars) {
    if (typeof obj === 'string') {
      // 使用更强大的正则表达式，支持中文和特殊字符
      const varPattern = /\{\{([^}]+)\}\}/g;
      let match;
      while ((match = varPattern.exec(obj)) !== null) {
        const varName = match[1].trim();
        usedVars.add(varName);
      }
    } else if (Array.isArray(obj)) {
      // 处理数组
      obj.forEach(item => {
        this.findVariablesInObject(item, usedVars);
      });
    } else if (typeof obj === 'object' && obj !== null) {
      // 处理对象
      Object.values(obj).forEach(value => {
        this.findVariablesInObject(value, usedVars);
      });
    }
  }

  // 在JS脚本中查找变量引用
  findVariablesInScript(script, usedVars) {
    if (typeof script !== 'string') return;

    // 获取所有全局变量名
    const globalVarNames = Object.keys(this.workflow.globalVars);

    // 为每个全局变量检查是否在脚本中被使用
    globalVarNames.forEach(varName => {
      // 检查多种使用模式
      const patterns = [
        // 直接变量访问: var x = varName; 或 varName.something
        new RegExp(`\\b${this.escapeRegExp(varName)}\\b`, 'g'),
        // workflow.getVar('varName')
        new RegExp(`workflow\\.getVar\\s*\\(\\s*['"\`]${this.escapeRegExp(varName)}['"\`]\\s*\\)`, 'g'),
        // workflow.hasVar('varName')
        new RegExp(`workflow\\.hasVar\\s*\\(\\s*['"\`]${this.escapeRegExp(varName)}['"\`]\\s*\\)`, 'g')
      ];

      // 检查是否匹配任何模式
      const isUsed = patterns.some(pattern => {
        const matches = pattern.test(script);
        pattern.lastIndex = 0; // 重置正则表达式状态
        return matches;
      });

      if (isUsed) {
        usedVars.add(varName);
      }
    });
  }

  // 转义正则表达式特殊字符
  escapeRegExp(string) {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  // 通用的消息模态框
  showMessageModal(title, message, type = 'info', buttons = null) {
    return new Promise((resolve) => {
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
        animation: fadeIn 0.2s ease-out;
      `;

      const modal = document.createElement('div');
      modal.className = 'message-modal';
      modal.style.cssText = `
        background: white;
        border-radius: 8px;
        padding: 0;
        width: 400px;
        max-width: 90vw;
        box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
        animation: slideIn 0.2s ease-out;
      `;

      // 图标映射
      const icons = {
        info: '💡',
        success: '✅',
        warning: '⚠️',
        error: '❌',
        question: '❓'
      };

      // 颜色映射
      const colors = {
        info: '#1890ff',
        success: '#52c41a',
        warning: '#faad14',
        error: '#ff4d4f',
        question: '#722ed1'
      };

      // 创建头部
      const header = document.createElement('div');
      header.style.cssText = `
        padding: 20px 24px;
        border-bottom: 1px solid #e8e8e8;
        display: flex;
        align-items: center;
        gap: 12px;
      `;

      const icon = document.createElement('span');
      icon.textContent = icons[type] || icons.info;
      icon.style.fontSize = '24px';

      const titleElement = document.createElement('h3');
      titleElement.textContent = title;
      titleElement.style.cssText = `
        margin: 0;
        color: ${colors[type] || colors.info};
        font-size: 16px;
        font-weight: 600;
      `;

      header.appendChild(icon);
      header.appendChild(titleElement);

      // 创建内容
      const content = document.createElement('div');
      content.style.cssText = `
        padding: 20px 24px;
        color: #333;
        line-height: 1.5;
        font-size: 14px;
      `;
      content.textContent = message;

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

      // 默认按钮配置
      if (!buttons) {
        if (type === 'question') {
          buttons = [
            { text: '取消', style: 'cancel', value: false },
            { text: '确定', style: 'primary', value: true }
          ];
        } else {
          buttons = [
            { text: '确定', style: 'primary', value: true }
          ];
        }
      }

      // 创建按钮
      buttons.forEach((buttonConfig, index) => {
        const button = document.createElement('button');
        button.textContent = buttonConfig.text;

        const baseStyle = `
          padding: 8px 16px;
          border-radius: 4px;
          font-size: 14px;
          cursor: pointer;
          transition: all 0.2s;
          min-width: 80px;
        `;

        if (buttonConfig.style === 'primary') {
          button.style.cssText = baseStyle + `
            background: ${colors[type] || colors.info};
            color: white;
            border: none;
          `;
          button.addEventListener('mouseenter', () => {
            button.style.opacity = '0.8';
          });
          button.addEventListener('mouseleave', () => {
            button.style.opacity = '1';
          });
        } else {
          button.style.cssText = baseStyle + `
            background: white;
            color: #666;
            border: 1px solid #d9d9d9;
          `;
          button.addEventListener('mouseenter', () => {
            button.style.borderColor = colors[type] || colors.info;
            button.style.color = colors[type] || colors.info;
          });
          button.addEventListener('mouseleave', () => {
            button.style.borderColor = '#d9d9d9';
            button.style.color = '#666';
          });
        }

        button.addEventListener('click', () => {
          document.body.removeChild(overlay);
          resolve(buttonConfig.value);
        });

        // 第一个按钮自动聚焦
        if (index === buttons.length - 1) {
          setTimeout(() => button.focus(), 100);
        }

        buttonArea.appendChild(button);
      });

      // 键盘事件
      const handleKeydown = (e) => {
        if (e.key === 'Escape') {
          document.body.removeChild(overlay);
          resolve(false);
        } else if (e.key === 'Enter') {
          const primaryButton = buttons.find(b => b.style === 'primary');
          if (primaryButton) {
            document.body.removeChild(overlay);
            resolve(primaryButton.value);
          }
        }
      };

      document.addEventListener('keydown', handleKeydown);

      // 点击遮罩层关闭
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) {
          document.body.removeChild(overlay);
          resolve(false);
        }
      });

      // 组装模态框
      modal.appendChild(header);
      modal.appendChild(content);
      modal.appendChild(buttonArea);
      overlay.appendChild(modal);

      // 清理函数
      const cleanup = () => {
        document.removeEventListener('keydown', handleKeydown);
      };

      // 在模态框关闭时清理
      const originalResolve = resolve;
      resolve = (value) => {
        cleanup();
        originalResolve(value);
      };

      document.body.appendChild(overlay);
    });
  }

  // 便捷方法
  showAlert(message, title = '提示') {
    return this.showMessageModal(title, message, 'info');
  }

  showConfirm(message, title = '确认') {
    return this.showMessageModal(title, message, 'question');
  }

  showError(message, title = '错误') {
    return this.showMessageModal(title, message, 'error');
  }

  showSuccess(message, title = '成功') {
    return this.showMessageModal(title, message, 'success');
  }

  showWarning(message, title = '警告') {
    return this.showMessageModal(title, message, 'warning');
  }

  // 输入对话框
  showPrompt(message, title = '输入', defaultValue = '') {
    return new Promise((resolve) => {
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
        animation: fadeIn 0.2s ease-out;
      `;

      const modal = document.createElement('div');
      modal.className = 'prompt-modal';
      modal.style.cssText = `
        background: white;
        border-radius: 8px;
        padding: 0;
        width: 400px;
        max-width: 90vw;
        box-shadow: 0 4px 20px rgba(0, 0, 0, 0.3);
        animation: slideIn 0.2s ease-out;
      `;

      // 创建头部
      const header = document.createElement('div');
      header.style.cssText = `
        padding: 20px 24px;
        border-bottom: 1px solid #e8e8e8;
        display: flex;
        align-items: center;
        gap: 12px;
      `;

      const icon = document.createElement('span');
      icon.textContent = '✏️';
      icon.style.fontSize = '24px';

      const titleElement = document.createElement('h3');
      titleElement.textContent = title;
      titleElement.style.cssText = `
        margin: 0;
        color: #1890ff;
        font-size: 16px;
        font-weight: 600;
      `;

      header.appendChild(icon);
      header.appendChild(titleElement);

      // 创建内容
      const content = document.createElement('div');
      content.style.cssText = `
        padding: 20px 24px;
      `;

      const messageElement = document.createElement('p');
      messageElement.textContent = message;
      messageElement.style.cssText = `
        margin: 0 0 16px 0;
        color: #333;
        line-height: 1.5;
        font-size: 14px;
      `;

      const input = document.createElement('input');
      input.type = 'text';
      input.value = defaultValue;
      input.style.cssText = `
        width: 100%;
        padding: 10px 12px;
        border: 1px solid #d9d9d9;
        border-radius: 6px;
        font-size: 14px;
        transition: all 0.2s;
      `;

      input.addEventListener('focus', () => {
        input.style.borderColor = '#40a9ff';
        input.style.boxShadow = '0 0 0 2px rgba(24, 144, 255, 0.2)';
      });

      input.addEventListener('blur', () => {
        input.style.borderColor = '#d9d9d9';
        input.style.boxShadow = 'none';
      });

      content.appendChild(messageElement);
      content.appendChild(input);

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
        color: #666;
        border-radius: 4px;
        cursor: pointer;
        transition: all 0.2s;
        min-width: 80px;
      `;

      const confirmBtn = document.createElement('button');
      confirmBtn.textContent = '确定';
      confirmBtn.style.cssText = `
        padding: 8px 16px;
        border: none;
        background: #1890ff;
        color: white;
        border-radius: 4px;
        cursor: pointer;
        transition: all 0.2s;
        min-width: 80px;
      `;

      // 按钮悬停效果
      cancelBtn.addEventListener('mouseenter', () => {
        cancelBtn.style.borderColor = '#1890ff';
        cancelBtn.style.color = '#1890ff';
      });
      cancelBtn.addEventListener('mouseleave', () => {
        cancelBtn.style.borderColor = '#d9d9d9';
        cancelBtn.style.color = '#666';
      });

      confirmBtn.addEventListener('mouseenter', () => {
        confirmBtn.style.opacity = '0.8';
      });
      confirmBtn.addEventListener('mouseleave', () => {
        confirmBtn.style.opacity = '1';
      });

      // 事件处理
      const cleanup = () => {
        document.removeEventListener('keydown', handleKeydown);
        if (document.body.contains(overlay)) {
          document.body.removeChild(overlay);
        }
      };

      const handleKeydown = (e) => {
        if (e.key === 'Escape') {
          cleanup();
          resolve(null);
        } else if (e.key === 'Enter') {
          const value = input.value.trim();
          cleanup();
          resolve(value || null);
        }
      };

      cancelBtn.addEventListener('click', () => {
        cleanup();
        resolve(null);
      });

      confirmBtn.addEventListener('click', () => {
        const value = input.value.trim();
        cleanup();
        resolve(value || null);
      });

      // 点击遮罩层关闭
      overlay.addEventListener('click', (e) => {
        if (e.target === overlay) {
          cleanup();
          resolve(null);
        }
      });

      document.addEventListener('keydown', handleKeydown);

      // 组装模态框
      buttonArea.appendChild(cancelBtn);
      buttonArea.appendChild(confirmBtn);
      modal.appendChild(header);
      modal.appendChild(content);
      modal.appendChild(buttonArea);
      overlay.appendChild(modal);

      document.body.appendChild(overlay);

      // 自动聚焦输入框并选中文本
      setTimeout(() => {
        input.focus();
        input.select();
      }, 100);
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
      width: 600px;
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

    // 键盘快捷键处理
    const handleKeydown = (e) => {
      if (e.key === 'Escape') {
        cleanup();
        resolve(false);
      } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
        // Ctrl+Enter 或 Cmd+Enter 确认执行
        this.updateGlobalVarsFromConfirmation();
        cleanup();
        resolve(true);
      }
    };

    const cleanup = () => {
      document.removeEventListener('keydown', handleKeydown);
      if (document.body.contains(overlay)) {
        document.body.removeChild(overlay);
      }
    };

    // 绑定事件
    cancelBtn.addEventListener('click', () => {
      cleanup();
      resolve(false);
    });

    confirmBtn.addEventListener('click', () => {
      // 更新全局变量值
      this.updateGlobalVarsFromConfirmation();
      cleanup();
      resolve(true);
    });

    // 点击遮罩层关闭
    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        cleanup();
        resolve(false);
      }
    });

    document.addEventListener('keydown', handleKeydown);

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
    const totalVarCount = Object.keys(this.workflow.globalVars).length;
    const unusedVarCount = totalVarCount - usedVarCount;

    let headerContent = `
      <h3 style="margin: 0; color: #333; font-size: 16px;">确认全局变量</h3>
      <p style="margin: 8px 0 0 0; color: #666; font-size: 14px;">当前工作流使用了 <strong>${usedVarCount}</strong> 个全局变量，请确认以下变量的值</p>
    `;

    if (unusedVarCount > 0) {
      headerContent += `
        <div style="margin-top: 8px; padding: 6px 10px; background: #fff3cd; border: 1px solid #ffeaa7; border-radius: 4px; font-size: 12px; color: #856404;">
          ℹ️ 注意：还有 ${unusedVarCount} 个全局变量在此工作流中未被使用
        </div>
      `;
    }

    headerContent += `
      <div style="margin-top: 12px; padding: 8px 12px; background: #f0f8ff; border: 1px solid #d4edda; border-radius: 4px; font-size: 12px; color: #0c5460;">
        💡 提示：支持快捷键 <kbd style="background: #e9ecef; padding: 2px 4px; border-radius: 2px;">Ctrl+Enter</kbd> 确认执行，<kbd style="background: #e9ecef; padding: 2px 4px; border-radius: 2px;">Esc</kbd> 取消
      </div>
    `;

    header.innerHTML = headerContent;

    // 表单区域
    const formArea = document.createElement('div');
    formArea.style.cssText = `
      padding: 20px 24px;
      max-height: 400px;
      overflow-y: auto;
    `;

    // 创建变量表格
    const table = document.createElement('table');
    table.style.cssText = `
      width: 100%;
      border-collapse: collapse;
    `;

    const thead = document.createElement('thead');
    thead.innerHTML = `
      <tr style="background: #f8f9fa;">
        <th style="padding: 12px; text-align: left; border-bottom: 1px solid #e8e8e8; font-weight: 600; color: #333;">变量名</th>
        <th style="padding: 12px; text-align: left; border-bottom: 1px solid #e8e8e8; font-weight: 600; color: #333;">当前值</th>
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
    formArea.appendChild(table);

    container.appendChild(header);
    container.appendChild(formArea);

    // 添加输入框的聚焦效果
    setTimeout(() => {
      const inputs = container.querySelectorAll('.confirmation-var-input');
      inputs.forEach(input => {
        input.addEventListener('focus', () => {
          input.style.borderColor = '#1890ff';
          input.style.boxShadow = '0 0 0 2px rgba(24,144,255,0.2)';
        });

        input.addEventListener('blur', () => {
          input.style.borderColor = '#d9d9d9';
          input.style.boxShadow = 'none';
        });
      });
    }, 0);

    return container;
  }

  updateGlobalVarsFromConfirmation() {
    const inputs = document.querySelectorAll('.confirmation-var-input');

    inputs.forEach(input => {
      const varName = input.getAttribute('data-var-name');
      const newValue = input.value.trim();

      // 更新工作流中的全局变量
      this.workflow.globalVars[varName] = newValue;

      // 同步到background script
      chrome.runtime.sendMessage({
        action: 'setGlobalVar',
        name: varName,
        value: newValue
      });
    });

    // 更新JSON显示
    this.updateJsonDisplay();

    // 如果全局变量管理界面是打开的，也更新它
    this.renderGlobalVarsTable();
  }

  showGlobalVarsModal() {
    const modal = this.createModal('全局变量管理', this.generateGlobalVarsContent());
    document.body.appendChild(modal);
  }

  showGlobalVarsManager() {
    const modal = this.createModal('全局变量管理', '', 'large');
    const content = this.generateGlobalVarsManagerContent();
    modal.querySelector('.modal-body').appendChild(content);
    document.body.appendChild(modal);
  }

  generateGlobalVarsManagerContent() {
    const container = document.createElement('div');
    container.className = 'global-vars-manager';

    // 创建添加变量的表单
    const form = document.createElement('div');
    form.className = 'vars-form';
    form.innerHTML = `
      <input type="text" id="managerVarName" placeholder="变量名" />
      <input type="text" id="managerVarValue" placeholder="变量值" />
      <button type="button" id="managerAddBtn">添加变量</button>
    `;

    // 创建变量表格容器
    const tableContainer = document.createElement('div');
    tableContainer.innerHTML = `
      <table class="vars-table" id="varsTable">
        <thead>
          <tr>
            <th style="width: 30%">变量名</th>
            <th style="width: 50%">变量值</th>
            <th style="width: 20%">操作</th>
          </tr>
        </thead>
        <tbody id="varsTableBody">
        </tbody>
      </table>
    `;

    container.appendChild(form);
    container.appendChild(tableContainer);

    // 绑定事件
    setTimeout(() => {
      this.bindGlobalVarsManagerEvents();
      this.renderGlobalVarsTable();
    }, 0);

    return container;
  }

  bindGlobalVarsManagerEvents() {
    const nameInput = document.getElementById('managerVarName');
    const valueInput = document.getElementById('managerVarValue');
    const addBtn = document.getElementById('managerAddBtn');

    // 添加变量按钮事件
    addBtn.addEventListener('click', async () => {
      await this.addGlobalVarFromManager();
    });

    // 回车键添加变量
    nameInput.addEventListener('keypress', async (e) => {
      if (e.key === 'Enter') {
        await this.addGlobalVarFromManager();
      }
    });

    valueInput.addEventListener('keypress', async (e) => {
      if (e.key === 'Enter') {
        await this.addGlobalVarFromManager();
      }
    });
  }

  async addGlobalVarFromManager() {
    const nameInput = document.getElementById('managerVarName');
    const valueInput = document.getElementById('managerVarValue');
    const name = nameInput.value.trim();
    const value = valueInput.value.trim();

    if (!name) {
      await this.showAlert('请输入变量名');
      nameInput.focus();
      return;
    }

    // 检查变量名是否已存在
    if (this.workflow.globalVars.hasOwnProperty(name)) {
      const confirmed = await this.showConfirm(`变量 "${name}" 已存在，是否覆盖？`);
      if (!confirmed) {
        return;
      }
    }

    try {
      // 先添加到本地数据
      this.workflow.globalVars[name] = value;

      // 发送到background script保存并等待确认
      const response = await chrome.runtime.sendMessage({
        action: 'setGlobalVar',
        name: name,
        value: value
      });

      if (response && response.success) {
        console.log(`全局变量 "${name}" 保存成功`);

        // 重要：从后台重新获取所有全局变量，确保数据同步
        this.loadGlobalVars().then(() => {
          console.log('🔍 [DEBUG] 重新加载后的本地变量:', this.workflow.globalVars);

          // 清空输入框
          nameInput.value = '';
          valueInput.value = '';
          nameInput.focus();

          // 重新渲染表格
          console.log('🔍 [DEBUG] 准备重新渲染表格...');
          this.renderGlobalVarsTable();
          this.updateJsonDisplay();
          console.log('🔍 [DEBUG] 表格渲染完成');
        });
      } else {
        throw new Error('保存到background script失败');
      }
    } catch (error) {
      console.error('保存全局变量失败:', error);
      // 回滚本地更改
      delete this.workflow.globalVars[name];
      await this.showError('保存全局变量失败，请重试');
    }
  }

  renderGlobalVarsTable() {
    const tbody = document.getElementById('varsTableBody');
    console.log('🔍 [DEBUG] renderGlobalVarsTable被调用');
    console.log('🔍 [DEBUG] varsTableBody元素:', tbody);
    console.log('🔍 [DEBUG] 当前全局变量:', this.workflow.globalVars);
    console.log('🔍 [DEBUG] 变量数量:', Object.keys(this.workflow.globalVars).length);

    // 更新工具栏中的全局变量数量显示
    this.updateGlobalVarsCount();

    if (!tbody) {
      console.log('🔍 [DEBUG] varsTableBody元素不存在，跳过渲染');
      return;
    }

    tbody.innerHTML = '';

    const vars = Object.entries(this.workflow.globalVars);

    if (vars.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="3" class="empty-vars">
            <div class="empty-vars-icon">📝</div>
            <div>暂无全局变量</div>
            <div style="font-size: 12px; margin-top: 8px; color: #bbb;">在上方表单中添加您的第一个全局变量</div>
          </td>
        </tr>
      `;
      return;
    }

    vars.forEach(([name, value]) => {
      const row = document.createElement('tr');
      row.innerHTML = `
        <td class="var-name-cell">${this.escapeHtml(name)}</td>
        <td class="var-value-cell">
          <div class="var-value-display" data-name="${this.escapeHtml(name)}">${this.escapeHtml(value)}</div>
          <input type="text" class="var-edit-input" data-name="${this.escapeHtml(name)}" value="${this.escapeHtml(value)}" style="display: none;" />
        </td>
        <td class="var-actions">
          <button class="var-edit-btn" data-name="${this.escapeHtml(name)}">编辑</button>
          <button class="var-delete-btn" data-name="${this.escapeHtml(name)}">删除</button>
        </td>
      `;
      tbody.appendChild(row);
    });

    // 添加事件监听器
    this.addGlobalVarsTableEventListeners();
  }

  addGlobalVarsTableEventListeners() {
    const table = document.querySelector('.vars-table');
    if (!table) return;

    // 编辑按钮事件
    table.querySelectorAll('.var-edit-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const name = e.target.getAttribute('data-name');
        this.editGlobalVar(name);
      });
    });

    // 删除按钮事件
    table.querySelectorAll('.var-delete-btn').forEach(btn => {
      btn.addEventListener('click', async (e) => {
        const name = e.target.getAttribute('data-name');
        await this.deleteGlobalVar(name);
      });
    });
  }

  // 从后台重新加载所有全局变量
  async loadGlobalVars() {
    try {
      const response = await chrome.runtime.sendMessage({
        action: 'getAllGlobalVars'
      });

      if (response && response.success) {
        this.workflow.globalVars = response.data || {};
        console.log('🔍 [DEBUG] loadGlobalVars成功:', this.workflow.globalVars);
        return this.workflow.globalVars;
      } else {
        console.error('🔍 [ERROR] loadGlobalVars失败:', response);
        return {};
      }
    } catch (error) {
      console.error('🔍 [ERROR] loadGlobalVars异常:', error);
      return {};
    }
  }

  // 更新工具栏中的全局变量数量显示
  updateGlobalVarsCount() {
    const countElement = document.getElementById('globalVarsCount');
    console.log('🔍 [DEBUG] updateGlobalVarsCount被调用');
    console.log('🔍 [DEBUG] countElement:', countElement);
    console.log('🔍 [DEBUG] 当前全局变量对象:', this.workflow.globalVars);

    if (countElement) {
      const count = Object.keys(this.workflow.globalVars).length;
      const oldText = countElement.textContent;
      countElement.textContent = `(${count})`;
      console.log('🔍 [DEBUG] 更新全局变量数量显示:', oldText, '->', `(${count})`);
    } else {
      console.error('🔍 [ERROR] globalVarsCount元素未找到！');
    }
  }

  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  editGlobalVar(name) {
    const valueDisplay = document.querySelector(`.var-value-display[data-name="${name}"]`);
    const valueInput = document.querySelector(`.var-edit-input[data-name="${name}"]`);
    const actionsCell = valueDisplay.closest('tr').querySelector('.var-actions');

    if (!valueDisplay || !valueInput) return;

    // 切换到编辑模式
    valueDisplay.style.display = 'none';
    valueInput.style.display = 'block';
    valueInput.focus();
    valueInput.select();

    // 更新操作按钮
    actionsCell.innerHTML = `
      <div class="var-edit-actions">
        <button class="var-save-btn" data-name="${this.escapeHtml(name)}">保存</button>
        <button class="var-cancel-btn" data-name="${this.escapeHtml(name)}">取消</button>
      </div>
    `;

    // 添加保存和取消按钮的事件监听器
    const saveBtn = actionsCell.querySelector('.var-save-btn');
    const cancelBtn = actionsCell.querySelector('.var-cancel-btn');

    saveBtn.addEventListener('click', () => this.saveGlobalVar(name));
    cancelBtn.addEventListener('click', () => this.cancelEditGlobalVar());

    // 回车保存，ESC取消
    valueInput.onkeydown = (e) => {
      if (e.key === 'Enter') {
        this.saveGlobalVar(name);
      } else if (e.key === 'Escape') {
        this.cancelEditGlobalVar(name);
      }
    };
  }

  saveGlobalVar(name) {
    const valueInput = document.querySelector(`.var-edit-input[data-name="${name}"]`);
    if (!valueInput) return;

    const newValue = valueInput.value.trim();

    // 更新数据
    this.workflow.globalVars[name] = newValue;

    // 发送到background script保存
    chrome.runtime.sendMessage({
      action: 'setGlobalVar',
      name: name,
      value: newValue
    });

    // 重新渲染表格
    this.renderGlobalVarsTable();
    this.updateJsonDisplay();
  }

  cancelEditGlobalVar() {
    // 重新渲染表格以取消编辑状态
    this.renderGlobalVarsTable();
  }

  async deleteGlobalVar(name) {
    const confirmed = await this.showConfirm(`确定要删除变量 "${name}" 吗？`);
    if (!confirmed) {
      return;
    }

    // 从本地数据删除
    delete this.workflow.globalVars[name];

    // 同步删除到background script
    try {
      await chrome.runtime.sendMessage({
        action: 'removeGlobalVar',
        name: name
      });
    } catch (error) {
      console.error('删除全局变量失败:', error);
    }

    // 重新渲染表格
    this.renderGlobalVarsTable();
    this.updateJsonDisplay();

    // 同时更新全局变量管理界面（如果打开的话）
    this.renderGlobalVarsTable();
  }

  showWorkflowsModal() {
    this.loadWorkflowList().then(() => {
      const modal = this.createModal('工作流管理', this.generateWorkflowsContent(), 'large');
      document.body.appendChild(modal);
    });
  }

  // 设置下拉菜单功能
  setupDropdownMenu() {
    // 点击下拉按钮切换菜单显示
    this.moreActionsBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      this.toggleDropdown();
    });

    // 点击页面其他地方关闭下拉菜单
    document.addEventListener('click', (e) => {
      if (!this.moreActionsDropdown.contains(e.target)) {
        this.closeDropdown();
      }
    });

    // 阻止下拉菜单内部点击事件冒泡
    this.moreActionsDropdown.querySelector('.dropdown-menu').addEventListener('click', (e) => {
      e.stopPropagation();
    });
  }

  // 切换下拉菜单显示状态
  toggleDropdown() {
    this.moreActionsDropdown.classList.toggle('open');
  }

  // 关闭下拉菜单
  closeDropdown() {
    this.moreActionsDropdown.classList.remove('open');
  }

  createModal(title, content, size = 'normal') {
    const overlay = document.createElement('div');
    overlay.className = 'modal-overlay';

    const modalContent = document.createElement('div');
    modalContent.className = size === 'large' ? 'modal-content modal-large' : 'modal-content';

    modalContent.innerHTML = `
      <div class="modal-header">
        <div class="modal-title">${title}</div>
        <button class="modal-close">×</button>
      </div>
      <div class="modal-body">
        ${content}
      </div>
    `;

    overlay.appendChild(modalContent);

    // 绑定关闭事件
    const closeBtn = modalContent.querySelector('.modal-close');
    closeBtn.addEventListener('click', () => {
      overlay.remove();
    });

    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) {
        overlay.remove();
      }
    });

    return overlay;
  }

  generateGlobalVarsContent() {
    const content = document.createElement('div');

    // 添加变量的表单
    const formRow = document.createElement('div');
    formRow.className = 'form-row';

    const nameInput = document.createElement('input');
    nameInput.type = 'text';
    nameInput.id = 'modalVarName';
    nameInput.placeholder = '变量名';

    const valueInput = document.createElement('input');
    valueInput.type = 'text';
    valueInput.id = 'modalVarValue';
    valueInput.placeholder = '变量值';

    const addBtn = document.createElement('button');
    addBtn.textContent = '添加';
    addBtn.addEventListener('click', async () => await this.addGlobalVarFromModal());

    formRow.appendChild(nameInput);
    formRow.appendChild(valueInput);
    formRow.appendChild(addBtn);

    // 变量列表
    const varList = document.createElement('div');
    varList.className = 'var-list';
    varList.id = 'modalVarsList';

    this.renderModalVarsList(varList);

    content.appendChild(formRow);
    content.appendChild(varList);

    return content.outerHTML;
  }

  renderModalVarsList(container) {
    container.innerHTML = '';

    Object.entries(this.workflow.globalVars).forEach(([name, value]) => {
      const varItem = document.createElement('div');
      varItem.className = 'var-item';

      const varInfo = document.createElement('div');
      varInfo.className = 'var-info';

      const varName = document.createElement('div');
      varName.className = 'var-name';
      varName.textContent = name;

      const varValue = document.createElement('div');
      varValue.className = 'var-value';
      varValue.textContent = value;

      const deleteBtn = document.createElement('button');
      deleteBtn.textContent = '删除';
      deleteBtn.style.cssText = 'background: #ff4d4f; color: white; border: none; padding: 4px 8px; border-radius: 4px; cursor: pointer;';
      deleteBtn.addEventListener('click', () => this.removeGlobalVarFromModal(name));

      varInfo.appendChild(varName);
      varInfo.appendChild(varValue);
      varItem.appendChild(varInfo);
      varItem.appendChild(deleteBtn);

      container.appendChild(varItem);
    });
  }

  async addGlobalVarFromModal() {
    const nameInput = document.getElementById('modalVarName');
    const valueInput = document.getElementById('modalVarValue');
    const name = nameInput.value.trim();
    const value = valueInput.value.trim();

    if (!name) {
      await this.showAlert('请输入变量名');
      return;
    }

    this.workflow.globalVars[name] = value;

    // 发送到background script保存
    chrome.runtime.sendMessage({
      action: 'setGlobalVar',
      name: name,
      value: value
    });

    nameInput.value = '';
    valueInput.value = '';

    // 刷新模态框中的列表
    const varsList = document.getElementById('modalVarsList');
    if (varsList) {
      this.renderModalVarsList(varsList);
    }

    this.updateJsonDisplay();
  }

  async removeGlobalVarFromModal(name) {
    delete this.workflow.globalVars[name];

    // 同步删除到background script
    try {
      await chrome.runtime.sendMessage({
        action: 'removeGlobalVar',
        name: name
      });
    } catch (error) {
      console.error('删除全局变量失败:', error);
    }

    // 刷新模态框中的列表
    const varsList = document.getElementById('modalVarsList');
    if (varsList) {
      this.renderModalVarsList(varsList);
    }

    this.updateJsonDisplay();
  }

  generateWorkflowsContent() {
    // 延迟渲染工作流列表
    setTimeout(() => {
      this.renderWorkflowsModal();
    }, 100);

    return '<div id="modalWorkflowsList">加载中...</div>';
  }

  async deleteSavedWorkflowFromModal(workflowId) {
    const confirmed = await this.showConfirm('确定要删除这个工作流吗？');
    if (confirmed) {
      try {
        await this.workflowDB.deleteWorkflow(workflowId);
        this.renderWorkflowsModal(); // 刷新模态框列表
        this.showExecutionStatus('工作流已删除', 'success');
      } catch (error) {
        console.error('删除工作流失败:', error);
        this.showExecutionStatus('删除失败: ' + error.message, 'error');
      }
    }
  }

  setupDragAndDrop() {
    const operationItems = document.querySelectorAll('.operation-item');
    
    operationItems.forEach(item => {
      item.addEventListener('dragstart', (e) => {
        this.draggedElement = {
          type: item.dataset.type,
          text: item.textContent
        };
        e.dataTransfer.effectAllowed = 'copy';
      });
      
      item.draggable = true;
    });
    
    // 画布拖放事件
    this.canvas.addEventListener('dragover', (e) => {
      e.preventDefault();

      // 如果是步骤重排，不处理
      if (this.draggedStepId) {
        return;
      }

      e.dataTransfer.dropEffect = 'copy';

      // 显示拖拽预览（仅用于新步骤）
      this.showDragPreview(e.offsetX, e.offsetY);
    });

    this.canvas.addEventListener('dragleave', () => {
      // 如果是步骤重排，不处理
      if (this.draggedStepId) {
        return;
      }

      // 移除拖拽预览
      this.hideDragPreview();
    });

    this.canvas.addEventListener('drop', (e) => {
      e.preventDefault();

      // 如果是步骤重排，不处理
      if (this.draggedStepId) {
        return;
      }

      this.hideDragPreview();

      if (this.draggedElement) {
        this.createStepNode(this.draggedElement);
        this.draggedElement = null;
      }
    });

    // 添加画布级别的步骤重排支持
    this.canvas.addEventListener('dragenter', (e) => {
      if (this.draggedStepId) {
        e.preventDefault();
      }
    });
  }
  
  createStepNode(elementData) {
    const stepId = `step_${++this.stepCounter}`;

    // 获取下一个列表位置
    const adjustedPosition = this.findAvailablePosition();

    // 创建步骤节点
    const stepNode = document.createElement('div');
    stepNode.className = 'step-node';
    stepNode.id = stepId;
    stepNode.dataset.type = elementData.type;

    // 计算步骤编号
    const stepNumber = this.workflow.steps.length + 1;

    // 生成步骤显示信息：新创建的步骤没有描述，显示自动生成的详情
    const displayInfo = this.generateStepDetails({
      type: elementData.type,
      config: this.getDefaultConfig(elementData.type)
    });

    // 创建节点内容 - 单行紧凑显示，与renderStep保持一致
    stepNode.innerHTML = `
      <div style="display: flex; align-items: center; width: 100%; padding: 6px 12px; height: 100%;">
        <div class="drag-handle" style="margin-right: 8px; flex-shrink: 0;" title="拖拽重排">⋮⋮</div>
        <div style="background: #1890ff; color: white; border-radius: 50%; width: 24px; height: 24px; display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: bold; margin-right: 10px; flex-shrink: 0;">${stepNumber}</div>
        <div style="flex: 1; min-width: 0; display: flex; align-items: center;">
          <span style="font-size: 14px; font-weight: 600; color: #1890ff; margin-right: 8px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 120px;">${this.escapeHtml(this.cleanStepName(elementData.text))}</span>
          <span style="font-size: 12px; color: #666; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex: 1;" title="${this.escapeHtml(displayInfo)}">${this.escapeHtml(displayInfo)}</span>
        </div>
      </div>
    `;

    // 添加样式（包含位置信息）- 改为水平条形
    stepNode.style.cssText = `
      position: absolute;
      left: ${adjustedPosition.x}px;
      top: ${adjustedPosition.y}px;
      width: 600px;
      height: 50px;
      background: linear-gradient(135deg, #f0f8ff 0%, #e6f7ff 100%);
      border: 2px solid #1890ff;
      border-radius: 8px;
      cursor: pointer;
      box-shadow: 0 2px 8px rgba(24, 144, 255, 0.15);
      user-select: none;
      z-index: 10;
      transition: all 0.2s ease;
      display: flex;
      align-items: center;
    `;

    // 添加内部样式
    const style = document.createElement('style');
    if (!document.getElementById('step-node-styles')) {
      style.id = 'step-node-styles';
      style.textContent = `
        .step-number {
          background: #1890ff;
          color: white;
          border-radius: 50%;
          width: 24px;
          height: 24px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 12px;
          font-weight: bold;
          margin-bottom: 4px;
        }
        .step-text {
          font-size: 11px;
          text-align: center;
          color: #333;
          line-height: 1.2;
          font-weight: 500;
        }
        .step-node:hover {
          transform: translateY(-2px);
          box-shadow: 0 6px 16px rgba(24, 144, 255, 0.25);
          border-color: #40a9ff;
        }
      `;
      document.head.appendChild(style);
    }
    
    // 添加删除按钮
    const deleteBtn = document.createElement('button');
    deleteBtn.innerHTML = '×';
    deleteBtn.style.cssText = `
      position: absolute;
      top: -8px;
      right: -8px;
      width: 20px;
      height: 20px;
      border-radius: 50%;
      background: #ff4d4f;
      color: white;
      border: none;
      cursor: pointer;
      font-size: 14px;
      font-weight: bold;
      display: none;
      z-index: 20;
    `;

    deleteBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      await this.deleteStep(stepId);
    });

    stepNode.appendChild(deleteBtn);

    // 鼠标悬停显示删除按钮
    stepNode.addEventListener('mouseenter', () => {
      deleteBtn.style.display = 'block';
    });

    stepNode.addEventListener('mouseleave', () => {
      deleteBtn.style.display = 'none';
    });

    // 点击选中事件
    stepNode.addEventListener('click', (e) => {
      e.stopPropagation();

      if (this.isConnecting) {
        this.handleConnectionClick(stepId);
      } else {
        this.selectStep(stepId);
      }
    });

    // 双击配置事件
    stepNode.addEventListener('dblclick', () => {
      if (!this.isConnecting) {
        this.configureStep(stepId);
      }
    });

    // 添加到工作流数据
    const stepData = {
      id: stepId,
      type: elementData.type,
      name: this.cleanStepName(elementData.text),
      description: '', // 新增：步骤描述字段
      position: { x: adjustedPosition.x, y: adjustedPosition.y },
      config: this.getDefaultConfig(elementData.type)
    };

    this.workflow.steps.push(stepData);

    // 为新创建的步骤添加拖拽重排功能
    this.setupStepDragReorder(stepNode, stepData);

    // 应用当前缩放级别
    stepNode.style.transform = `scale(${this.zoomLevel})`;
    stepNode.style.transformOrigin = 'center center';

    // 添加到画布内容容器
    const contentContainer = this.canvas.querySelector('.canvas-content') || this.canvas;
    contentContainer.appendChild(stepNode);

    // 动态更新画布高度以支持无限滚动
    this.updateCanvasHeight();

    this.updateJsonDisplay();
  }

  // 更新画布高度以支持无限滚动
  updateCanvasHeight() {
    // 不设置画布本身的高度，让flex布局自动计算
    // 只设置画布内容的最小高度，确保有足够的滚动内容

    const minContentHeight = Math.max(
      window.innerHeight * 3, // 至少3倍屏幕高度，确保有滚动空间
      3000 // 最小3000px
    );

    if (this.workflow.steps.length > 0) {
      // 计算内容实际需要的高度
      const nodeHeight = 50;
      const margin = 3;
      const lastStepY = 50 + (this.workflow.steps.length - 1) * (nodeHeight + margin);
      const contentHeight = lastStepY + nodeHeight + 500; // 最后步骤 + 节点高度 + 500px缓冲
      const finalHeight = Math.max(minContentHeight, contentHeight);

      // 关键：设置画布内容的高度，而不是画布容器的高度
      this.canvas.style.height = 'auto'; // 让容器高度由flex决定
      this.canvas.style.minHeight = 'auto'; // 清除之前的minHeight

      // 创建一个内部容器来控制滚动内容的高度
      if (!this.canvas.querySelector('.canvas-content')) {
        const contentDiv = document.createElement('div');
        contentDiv.className = 'canvas-content';
        contentDiv.style.cssText = `
          position: relative;
          width: 100%;
          height: ${finalHeight}px;
        `;

        // 移动所有现有内容到新容器中
        while (this.canvas.firstChild) {
          contentDiv.appendChild(this.canvas.firstChild);
        }
        this.canvas.appendChild(contentDiv);
      } else {
        this.canvas.querySelector('.canvas-content').style.height = `${finalHeight}px`;
      }

      console.log('🔍 [DEBUG] 更新画布内容高度:', finalHeight + 'px');
    } else {
      // 空画布时也创建内容容器
      if (!this.canvas.querySelector('.canvas-content')) {
        const contentDiv = document.createElement('div');
        contentDiv.className = 'canvas-content';
        contentDiv.style.cssText = `
          position: relative;
          width: 100%;
          height: ${minContentHeight}px;
        `;
        this.canvas.appendChild(contentDiv);
      } else {
        this.canvas.querySelector('.canvas-content').style.height = `${minContentHeight}px`;
      }

      console.log('🔍 [DEBUG] 设置最小画布内容高度:', minContentHeight + 'px');
    }
  }

  // 查找可用位置，使用垂直列表布局
  findAvailablePosition() {
    const nodeHeight = 50;
    const margin = 3; // 进一步减少间距到3px
    console.log('🔍 [DEBUG] findAvailablePosition - nodeHeight:', nodeHeight, 'margin:', margin);

    // 强制使用垂直列表布局
    const stepCount = this.workflow.steps.length;
    const flowX = 50;
    const flowY = 50 + stepCount * (nodeHeight + margin);

    console.log('🔍 [DEBUG] 计算位置 - stepCount:', stepCount, 'flowY:', flowY);
    console.log('🔍 [DEBUG] 计算公式: 50 +', stepCount, '* (', nodeHeight, '+', margin, ') =', flowY);

    // 始终返回列表位置
    return { x: flowX, y: flowY };


  }

  // 检查两个矩形是否重叠
  isPositionOverlapping(x1, y1, w1, h1, x2, y2, w2, h2, margin = 0) {
    return !(
      x1 + w1 + margin <= x2 ||
      x2 + w2 + margin <= x1 ||
      y1 + h1 + margin <= y2 ||
      y2 + h2 + margin <= y1
    );
  }
  
  getDefaultConfig(type) {
    const configs = {
      openPage: {
        url: '',
        pageVariable: 'page1'
      },
      wait: {
        time: '1000'
      },
      click: {
        selector: '',
        pageVariable: 'page1'
      },
      input: {
        selector: '',
        text: '',
        pageVariable: 'page1'
      },
      extract: {
        selector: '',
        attribute: 'textContent',
        resultVariable: 'extractedData',
        pageVariable: 'page1'
      },
      script: {
        script: '',
        resultVariable: 'scriptResult',
        pageVariable: 'page1'
      },
      api: {
        url: '',
        method: 'GET',
        headers: {},
        contentType: 'application/json',
        data: '',
        resultVariable: 'apiResult',
        pageVariable: 'current'
      },
      externalApi: {
        url: '',
        method: 'GET',
        headers: {},
        contentType: 'application/json',
        data: '',
        timeout: 30000,
        resultVariable: 'externalApiResult'
      },
      condition: {
        leftValue: '',
        operator: '==',
        rightValue: '',
        trueAction: 'continue',
        falseAction: 'stop',
        trueSubWorkflow: '',
        falseSubWorkflow: '',
        resultVariable: 'conditionResult'
      },
      closePage: {
        pageVariable: 'page1',
        autoClose: false
      },
      returnToPage: {
        targetStep: '', // 目标步骤ID
        pageVariable: '' // 页面变量名
      },
      terminateWorkflow: {
        reason: 'manual', // 终止原因：manual(手动), error(错误), condition(条件)
        message: '工作流已手动终止', // 终止消息
        saveResult: true // 是否保存执行结果
      },
      enter: {
        selector: '',
        pageVariable: 'page1'
      },
      log: {
        message: '',
        variables: [],
        level: 'info'
      },
      dingding: {
        webhook: '',
        secret: '',
        msgtype: 'text',
        message: '',
        title: '',
        atMobiles: [],
        atAll: false
      },

    };
    
    return configs[type] || {};
  }

  handleConnectionClick(stepId) {
    if (!this.connectionStart) {
      // 开始连接
      this.connectionStart = stepId;
      const startNode = document.getElementById(stepId);
      startNode.style.borderColor = '#52c41a';
      startNode.style.borderWidth = '3px';
    } else if (this.connectionStart !== stepId) {
      // 完成连接
      this.createConnection(this.connectionStart, stepId);
      this.resetConnectionStart();
    }
  }

  resetConnectionStart() {
    if (this.connectionStart) {
      const startNode = document.getElementById(this.connectionStart);
      if (startNode) {
        startNode.style.borderColor = '#1890ff';
        startNode.style.borderWidth = '2px';
      }
      this.connectionStart = null;
    }
  }

  createConnection(fromId, toId) {
    // 检查是否已存在连接
    const existingConnection = this.connections.find(
      conn => conn.from === fromId && conn.to === toId
    );

    if (existingConnection) {
      this.showAlert('连接已存在');
      return;
    }

    // 添加连接数据
    const connection = {
      id: `conn_${Date.now()}`,
      from: fromId,
      to: toId,
      type: 'normal'
    };

    this.connections.push(connection);
    this.drawConnection(connection);
    this.updateWorkflowOrder();
  }

  drawConnection(connection) {
    const fromNode = document.getElementById(connection.from);
    const toNode = document.getElementById(connection.to);

    if (!fromNode || !toNode) return;

    // 获取步骤的实际位置
    const fromStep = this.workflow.steps.find(s => s.id === connection.from);
    const toStep = this.workflow.steps.find(s => s.id === connection.to);

    if (!fromStep || !toStep) return;

    // 计算步骤中心点位置（位置不变，但考虑缩放后的实际大小）
    const stepWidth = 600; // 原始步骤宽度
    const stepHeight = 50; // 原始步骤高度

    // 步骤的中心点位置（位置固定不变，不受缩放影响）
    const fromCenterX = fromStep.position.x + stepWidth / 2;
    const fromCenterY = fromStep.position.y + stepHeight / 2;
    const toCenterX = toStep.position.x + stepWidth / 2;
    const toCenterY = toStep.position.y + stepHeight / 2;

    // 创建SVG连接线
    const svg = this.getOrCreateSVG();
    const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');

    line.setAttribute('x1', fromCenterX);
    line.setAttribute('y1', fromCenterY);
    line.setAttribute('x2', toCenterX);
    line.setAttribute('y2', toCenterY);
    line.setAttribute('stroke', '#1890ff');
    line.setAttribute('stroke-width', Math.max(1, 2)); // 保持线条粗细不变
    line.setAttribute('marker-end', 'url(#arrowhead)');
    line.setAttribute('data-connection-id', connection.id);

    svg.appendChild(line);
  }

  getOrCreateSVG() {
    let svg = this.canvas.querySelector('svg');
    if (!svg) {
      svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.style.cssText = `
        position: absolute;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        pointer-events: none;
        z-index: 1;
      `;

      // 添加到画布内容容器
      const contentContainer = this.canvas.querySelector('.canvas-content') || this.canvas;
      contentContainer.appendChild(svg);
    }

    // 每次都重新创建箭头标记以适应缩放
    this.updateArrowMarker(svg);

    return svg;
  }

  updateArrowMarker(svg) {
    // 移除旧的defs
    const oldDefs = svg.querySelector('defs');
    if (oldDefs) {
      oldDefs.remove();
    }

    // 创建固定大小的箭头标记
    const defs = document.createElementNS('http://www.w3.org/2000/svg', 'defs');
    const marker = document.createElementNS('http://www.w3.org/2000/svg', 'marker');

    // 保持箭头大小固定
    const markerSize = 10;
    const markerHeight = 7;

    marker.setAttribute('id', 'arrowhead');
    marker.setAttribute('markerWidth', markerSize);
    marker.setAttribute('markerHeight', markerHeight);
    marker.setAttribute('refX', markerSize * 0.9);
    marker.setAttribute('refY', markerHeight * 0.5);
    marker.setAttribute('orient', 'auto');

    const polygon = document.createElementNS('http://www.w3.org/2000/svg', 'polygon');
    polygon.setAttribute('points', `0 0, ${markerSize} ${markerHeight * 0.5}, 0 ${markerHeight}`);
    polygon.setAttribute('fill', '#1890ff');

    marker.appendChild(polygon);
    defs.appendChild(marker);
    svg.appendChild(defs);
  }

  updateWorkflowOrder() {
    // 根据连接关系重新排序工作流步骤
    const orderedSteps = [];
    const visited = new Set();

    // 找到起始节点（没有入度的节点）
    const hasIncoming = new Set();
    this.connections.forEach(conn => {
      hasIncoming.add(conn.to);
    });

    const startNodes = this.workflow.steps.filter(step =>
      !hasIncoming.has(step.id)
    );

    // 深度优先遍历
    const dfs = (stepId) => {
      if (visited.has(stepId)) return;
      visited.add(stepId);

      const step = this.workflow.steps.find(s => s.id === stepId);
      if (step) {
        orderedSteps.push(step);
      }

      // 访问所有连接的下一个节点
      this.connections
        .filter(conn => conn.from === stepId)
        .forEach(conn => dfs(conn.to));
    };

    // 从所有起始节点开始遍历
    startNodes.forEach(step => dfs(step.id));

    // 添加未连接的节点
    this.workflow.steps.forEach(step => {
      if (!visited.has(step.id)) {
        orderedSteps.push(step);
      }
    });

    this.workflow.steps = orderedSteps;
    this.updateJsonDisplay();
  }

  redrawAllConnections() {
    // 清除现有的连接线
    const svg = this.canvas.querySelector('svg');
    if (svg) {
      svg.remove();
    }

    // 重新绘制所有连接
    this.connections.forEach(conn => {
      this.drawConnection(conn);
    });
  }
  
  selectStep(stepId) {
    // 取消之前的选中
    this.deselectStep();
    
    // 选中当前步骤
    const stepNode = document.getElementById(stepId);
    stepNode.style.borderColor = '#ff4d4f';
    stepNode.style.backgroundColor = '#fff2f0';
    
    this.selectedStep = stepId;
  }
  
  deselectStep() {
    if (this.selectedStep) {
      const stepNode = document.getElementById(this.selectedStep);
      if (stepNode) {
        stepNode.style.borderColor = '#1890ff';
        stepNode.style.backgroundColor = 'white';
      }
      this.selectedStep = null;
    }
  }

  async deleteStep(stepId) {
    const confirmed = await this.showConfirm('确定要删除这个步骤吗？');
    if (confirmed) {
      // 从DOM中移除节点
      const stepNode = document.getElementById(stepId);
      if (stepNode) {
        stepNode.remove();
      }

      // 从工作流数据中移除
      this.workflow.steps = this.workflow.steps.filter(step => step.id !== stepId);

      // 移除相关的连接
      this.connections = this.connections.filter(conn =>
        conn.from !== stepId && conn.to !== stepId
      );

      // 重新绘制连接线
      this.redrawAllConnections();

      // 如果删除的是当前选中的步骤，取消选中
      if (this.selectedStep === stepId) {
        this.selectedStep = null;
      }

      this.updateJsonDisplay();
    }
  }

  async autoArrangeSteps() {
    if (this.workflow.steps.length === 0) {
      await this.showAlert('没有步骤需要排列');
      return;
    }

    // 垂直列表排列参数
    const nodeHeight = 50; // 与实际节点高度一致
    const margin = 3; // 与findAvailablePosition保持一致
    const startX = 50;
    const startY = 50;

    // 重新计算所有步骤的位置 - 垂直排列
    this.workflow.steps.forEach((step, index) => {
      const newX = startX;
      const newY = startY + index * (nodeHeight + margin);

      // 更新步骤位置
      step.position = { x: newX, y: newY };

      // 更新DOM元素位置
      const stepNode = document.getElementById(step.id);
      if (stepNode) {
        stepNode.style.left = newX + 'px';
        stepNode.style.top = newY + 'px';

        // 更新步骤编号
        const stepNumberEl = stepNode.querySelector('div[style*="border-radius: 50%"]');
        if (stepNumberEl) {
          stepNumberEl.textContent = index + 1;
        }
      }
    });

    // 重新绘制连接线
    this.redrawAllConnections();
    this.updateJsonDisplay();

    // 显示成功提示
    this.showExecutionStatus('步骤已自动排列', 'success');
  }
  
  configureStep(stepId) {
    const step = this.workflow.steps.find(s => s.id === stepId);
    if (!step) return;
    
    // 创建配置弹窗
    this.showConfigDialog(step);
  }
  
  showConfigDialog(step) {
    // 创建模态框
    const modal = document.createElement('div');
    modal.style.cssText = `
      position: fixed;
      top: 0;
      left: 0;
      width: 100%;
      height: 100%;
      background: rgba(0,0,0,0.5);
      display: flex;
      align-items: center;
      justify-content: center;
      z-index: 1000;
    `;
    
    const dialog = document.createElement('div');
    dialog.style.cssText = `
      background: white;
      padding: 20px;
      border-radius: 8px;
      width: 500px;
      max-height: 80vh;
      overflow-y: auto;
    `;
    
    dialog.innerHTML = this.generateConfigForm(step);
    modal.appendChild(dialog);
    document.body.appendChild(modal);
    
    // 绑定事件
    const saveBtn = dialog.querySelector('.save-config');
    const cancelBtn = dialog.querySelector('.cancel-config');

    // hover选项checkbox事件
    const hoverCheckboxes = dialog.querySelectorAll('input[name="needsHover"]');
    hoverCheckboxes.forEach(checkbox => {
      checkbox.addEventListener('change', (e) => {
        const hoverGroup = e.target.closest('.form-group').nextElementSibling;
        if (hoverGroup && hoverGroup.classList.contains('hover-trigger-group')) {
          hoverGroup.style.display = e.target.checked ? 'block' : 'none';
        }
      });
    });

    // 元素选择器按钮事件
    const pickerBtns = dialog.querySelectorAll('.element-picker-btn');
    pickerBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        // 获取当前选择的页面对象
        const pageVarSelect = modal.querySelector('select[name="pageVariable"]');
        const currentPageVar = pageVarSelect ? pageVarSelect.value : btn.dataset.pageVar;

        // 更新按钮的页面变量
        btn.dataset.pageVar = currentPageVar;

        this.startElementPicking(btn, modal);
      });
    });

    saveBtn.addEventListener('click', () => {
      this.saveStepConfig(step, dialog);
      document.body.removeChild(modal);
    });

    cancelBtn.addEventListener('click', () => {
      document.body.removeChild(modal);
    });
    
    // 点击背景关闭
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        document.body.removeChild(modal);
      }
    });

    // 为textarea添加自动高度调整功能
    const textareas = dialog.querySelectorAll('textarea');
    textareas.forEach(textarea => {
      // 初始化高度
      this.adjustTextareaHeight(textarea);

      // 监听输入事件
      textarea.addEventListener('input', () => {
        this.adjustTextareaHeight(textarea);
      });

      // 监听粘贴事件
      textarea.addEventListener('paste', () => {
        setTimeout(() => {
          this.adjustTextareaHeight(textarea);
        }, 10);
      });
    });

    // 为返回网页的目标步骤选择器添加事件监听器
    const targetStepSelect = dialog.querySelector('#targetStepSelect');
    if (targetStepSelect) {
      targetStepSelect.addEventListener('change', (e) => {
        const pageVariableInput = dialog.querySelector('input[name="pageVariable"]');
        if (pageVariableInput) {
          const selectedOption = e.target.options[e.target.selectedIndex];
          const pageVariable = selectedOption.dataset.pageVariable || '';
          pageVariableInput.value = pageVariable;
          console.log('🔍 [DEBUG] 更新页面变量名:', pageVariable);
        }
      });
    }

    // 为条件判断的子流程选择器添加事件监听器
    const trueActionSelect = dialog.querySelector('select[name="trueAction"]');
    const falseActionSelect = dialog.querySelector('select[name="falseAction"]');

    if (trueActionSelect) {
      trueActionSelect.addEventListener('change', (e) => {
        toggleSubWorkflowSelectInModal(e.target, 'true', dialog);
      });
      // 初始化时检查是否需要显示子流程选择器
      if (trueActionSelect.value === 'executeSubWorkflow') {
        toggleSubWorkflowSelectInModal(trueActionSelect, 'true', dialog);
      }
    }

    if (falseActionSelect) {
      falseActionSelect.addEventListener('change', (e) => {
        toggleSubWorkflowSelectInModal(e.target, 'false', dialog);
      });
      // 初始化时检查是否需要显示子流程选择器
      if (falseActionSelect.value === 'executeSubWorkflow') {
        toggleSubWorkflowSelectInModal(falseActionSelect, 'false', dialog);
      }
    }
  }

  // 自动调整textarea高度
  adjustTextareaHeight(textarea) {
    // 重置高度以获取正确的scrollHeight
    textarea.style.height = 'auto';

    // 计算需要的高度
    const minHeight = 80; // 最小高度
    const maxHeight = 200; // 最大高度
    const scrollHeight = textarea.scrollHeight;

    // 设置高度，在最小和最大值之间
    const newHeight = Math.max(minHeight, Math.min(maxHeight, scrollHeight));
    textarea.style.height = newHeight + 'px';

    // 如果内容超过最大高度，显示滚动条
    if (scrollHeight > maxHeight) {
      textarea.style.overflowY = 'auto';
    } else {
      textarea.style.overflowY = 'hidden';
    }
  }

  // 清理步骤名称
  cleanStepName(name) {
    if (!name) return '';

    return name
      .replace(/<[^>]*>/g, '')           // 移除HTML标签
      .replace(/&[^;]+;/g, '')           // 移除HTML实体
      .replace(/[\r\n\t]/g, ' ')         // 将换行符和制表符替换为空格
      .replace(/\?+/g, '')               // 移除问号
      .replace(/\s+/g, ' ')              // 将多个空格合并为一个
      .trim()                            // 移除首尾空白
      .substring(0, 50);                 // 限制长度为50字符
  }

  // HTML转义函数
  escapeHtml(text) {
    if (typeof text !== 'string') return text || '';
    return text
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // 格式化数据用于显示
  formatDataForDisplay(data) {
    if (data === null || data === undefined) {
      return '';
    }

    // 如果是字符串，直接返回
    if (typeof data === 'string') {
      return data;
    }

    // 如果是对象，转换为格式化的JSON字符串
    if (typeof data === 'object') {
      try {
        return JSON.stringify(data, null, 2);
      } catch (e) {
        console.warn('格式化数据失败:', e);
        return String(data);
      }
    }

    // 其他类型转换为字符串
    return String(data);
  }

  generateConfigForm(step) {
    const availableVars = this.getAvailableVariables(step.id);
    const pageVars = this.getPageVariables(step.id);

    let formHtml = `
      <h3>配置 ${step.name}</h3>
      <div class="available-vars">
        <strong>可用变量:</strong> ${availableVars.length > 0 ? availableVars.map(v => `{{${v}}}`).join(', ') : '无'}
      </div>
      <form class="config-form">
        <div class="form-group">
          <label>步骤描述 (可选):</label>
          <input type="text" name="description" value="${this.escapeHtml(step.description || '')}" placeholder="描述这个步骤的作用，如：打开百度首页">
          <small style="color: #666; font-size: 12px;">添加描述可以让工作流更易理解</small>
        </div>
    `;

    // 根据步骤类型生成不同的配置表单
    switch (step.type) {
      case 'openPage':
        formHtml += `
          <div class="form-group">
            <label>网页地址:</label>
            <input type="text" name="url" value="${this.escapeHtml(step.config.url)}" placeholder="请输入网页地址 或 {{变量名}}">
            ${this.generateVariableSelector('url', availableVars)}
          </div>
          <div class="form-group">
            <label>页面变量名:</label>
            <input type="text" name="pageVariable" value="${this.escapeHtml(step.config.pageVariable)}" placeholder="page1">
          </div>
        `;
        break;
        
      case 'wait':
        formHtml += `
          <div class="form-group">
            <label>等待时间(毫秒):</label>
            <input type="text" name="time" value="${this.escapeHtml(step.config.time)}" placeholder="1000 或 {{变量名}}">
            ${this.generateVariableSelector('time', availableVars)}
          </div>
        `;
        break;
        
      case 'click':
        formHtml += `
          <div class="form-group">
            <label>元素选择器:</label>
            <div class="selector-input-group">
              <input type="text" name="selector" value="${this.escapeHtml(step.config.selector)}" placeholder="CSS选择器或XPath">
              <button type="button" class="element-picker-btn" data-page-var="${step.config.pageVariable || 'page1'}" data-target="selector">
                🎯 选择元素
              </button>
            </div>
            <small class="form-hint">支持CSS选择器(如 #id, .class)和XPath(如 //div[@class='example'])<br>
            💡 点击🎯按钮会打开对应页面，按住Ctrl键选择元素</small>
          </div>
          <div class="form-group">
            <label>
              <input type="checkbox" name="needsHover" ${step.config.needsHover ? 'checked' : ''}>
              需要hover触发 (元素需要鼠标悬停才显示)
            </label>
          </div>
          <div class="form-group hover-trigger-group" style="display: ${step.config.needsHover ? 'block' : 'none'}">
            <label>触发hover的元素选择器:</label>
            <div class="selector-input-group">
              <input type="text" name="hoverTrigger" value="${this.escapeHtml(step.config.hoverTrigger || '')}" placeholder="先选择触发hover的元素">
              <button type="button" class="element-picker-btn" data-page-var="${step.config.pageVariable || 'page1'}" data-target="hoverTrigger" data-picker-mode="hover-trigger">
                🎯 选择触发元素
              </button>
            </div>
            <small class="form-hint">选择需要鼠标悬停的父元素或触发元素</small>
          </div>
          <div class="form-group">
            <label>页面对象:</label>
            <select name="pageVariable">
              ${pageVars.map(v => `<option value="${this.escapeHtml(v)}" ${v === step.config.pageVariable ? 'selected' : ''}>${this.escapeHtml(v)}</option>`).join('')}
            </select>
          </div>
        `;
        break;
        
      case 'input':
        formHtml += `
          <div class="form-group">
            <label>元素选择器:</label>
            <div class="selector-input-group">
              <input type="text" name="selector" value="${this.escapeHtml(step.config.selector)}" placeholder="CSS选择器或XPath">
              <button type="button" class="element-picker-btn" data-page-var="${step.config.pageVariable || 'page1'}" data-target="selector">
                🎯 选择元素
              </button>
            </div>
            <small class="form-hint">支持CSS选择器(如 #id, .class)和XPath(如 //div[@class='example'])<br>
            💡 点击🎯按钮会打开对应页面，按住Ctrl键选择元素</small>
          </div>
          <div class="form-group">
            <label>
              <input type="checkbox" name="needsHover" ${step.config.needsHover ? 'checked' : ''}>
              需要hover触发 (元素需要鼠标悬停才显示)
            </label>
          </div>
          <div class="form-group hover-trigger-group" style="display: ${step.config.needsHover ? 'block' : 'none'}">
            <label>触发hover的元素选择器:</label>
            <div class="selector-input-group">
              <input type="text" name="hoverTrigger" value="${this.escapeHtml(step.config.hoverTrigger || '')}" placeholder="先选择触发hover的元素">
              <button type="button" class="element-picker-btn" data-page-var="${step.config.pageVariable || 'page1'}" data-target="hoverTrigger" data-picker-mode="hover-trigger">
                🎯 选择触发元素
              </button>
            </div>
            <small class="form-hint">选择需要鼠标悬停的父元素或触发元素</small>
          </div>
          <div class="form-group">
            <label>输入内容:</label>
            <textarea name="text" rows="4" placeholder="要输入的文本 或 {{变量名}}&#10;支持多行文本输入&#10;可以使用变量替换" style="
              width: 100%;
              min-height: 80px;
              max-height: 200px;
              resize: vertical;
              font-family: inherit;
              font-size: 14px;
              line-height: 1.4;
              padding: 8px;
              border: 1px solid #ddd;
              border-radius: 4px;
              box-sizing: border-box;
            ">${this.escapeHtml(step.config.text || '')}</textarea>
            ${this.generateVariableSelector('text', availableVars)}
            <small class="form-hint">支持多行文本，可以使用Enter换行。支持变量：{{变量名}}</small>
          </div>
          <div class="form-group">
            <label>页面对象:</label>
            <select name="pageVariable">
              ${pageVars.map(v => `<option value="${this.escapeHtml(v)}" ${v === step.config.pageVariable ? 'selected' : ''}>${this.escapeHtml(v)}</option>`).join('')}
            </select>
          </div>
        `;
        break;
        
      case 'extract':
        formHtml += `
          <div class="form-group">
            <label>元素选择器:</label>
            <div class="selector-input-group">
              <input type="text" name="selector" value="${this.escapeHtml(step.config.selector)}" placeholder="CSS选择器或XPath">
              <button type="button" class="element-picker-btn" data-page-var="${step.config.pageVariable || 'page1'}" data-target="selector">
                🎯 选择元素
              </button>
            </div>
            <small class="form-hint">支持CSS选择器(如 #id, .class)和XPath(如 //div[@class='example'])<br>
            💡 点击🎯按钮会打开对应页面，按住Ctrl键选择元素</small>
          </div>
          <div class="form-group">
            <label>
              <input type="checkbox" name="needsHover" ${step.config.needsHover ? 'checked' : ''}>
              需要hover触发 (元素需要鼠标悬停才显示)
            </label>
          </div>
          <div class="form-group hover-trigger-group" style="display: ${step.config.needsHover ? 'block' : 'none'}">
            <label>触发hover的元素选择器:</label>
            <div class="selector-input-group">
              <input type="text" name="hoverTrigger" value="${this.escapeHtml(step.config.hoverTrigger || '')}" placeholder="先选择触发hover的元素">
              <button type="button" class="element-picker-btn" data-page-var="${step.config.pageVariable || 'page1'}" data-target="hoverTrigger" data-picker-mode="hover-trigger">
                🎯 选择触发元素
              </button>
            </div>
            <small class="form-hint">选择需要鼠标悬停的父元素或触发元素</small>
          </div>
          <div class="form-group">
            <label>提取属性:</label>
            <select name="attribute">
              <option value="textContent" ${step.config.attribute === 'textContent' ? 'selected' : ''}>文本内容</option>
              <option value="innerText" ${step.config.attribute === 'innerText' ? 'selected' : ''}>显示文本</option>
              <option value="innerHTML" ${step.config.attribute === 'innerHTML' ? 'selected' : ''}>HTML内容</option>
              <option value="value" ${step.config.attribute === 'value' ? 'selected' : ''}>输入值</option>
              <option value="href" ${step.config.attribute === 'href' ? 'selected' : ''}>链接地址</option>
              <option value="src" ${step.config.attribute === 'src' ? 'selected' : ''}>图片地址</option>
            </select>
          </div>
          <div class="form-group">
            <label>结果变量名:</label>
            <input type="text" name="resultVariable" value="${this.escapeHtml(step.config.resultVariable)}" placeholder="变量名">
          </div>
          <div class="form-group">
            <label>页面对象:</label>
            <select name="pageVariable">
              ${pageVars.map(v => `<option value="${this.escapeHtml(v)}" ${v === step.config.pageVariable ? 'selected' : ''}>${this.escapeHtml(v)}</option>`).join('')}
            </select>
          </div>
        `;
        break;
        
      case 'script':
        formHtml += `
          <div class="form-group">
            <label>JavaScript代码:</label>
            <textarea name="script" rows="8" placeholder="要执行的JavaScript代码">${this.escapeHtml(step.config.script)}</textarea>
            <div class="script-help">
              <div class="help-title">💡 变量使用说明：</div>
              <div class="help-content">
                <div class="help-section">
                  <strong>兼容模式</strong>（原始功能）：
                  <div class="help-item">• 直接编写纯JavaScript代码，不使用任何变量功能</div>
                </div>
                <div class="help-section">
                  <strong>增强模式</strong>（变量功能）：
                  <div class="help-item">• <code>userName</code> - 直接使用变量名访问变量值</div>
                  <div class="help-item">• <code>workflow.getVar('name')</code> - 获取变量值</div>
                  <div class="help-item">• <code>workflow.setVar('name', value)</code> - 设置步骤变量</div>
                  <div class="help-item">• <code>workflow.setGlobalVar('name', value)</code> - 设置全局变量</div>
                  <div class="help-item">• <code>workflow.getAllVars()</code> - 获取所有变量</div>
                  <div class="help-item">• <code>workflow.hasVar('name')</code> - 检查变量是否存在</div>
                   <div class="help-item">• <code>return '值'</code> - 往下个节点透传变量信息</div>
                </div>
                <div class="help-section">
                  <strong>自定义函数库</strong>（workflow对象）：
                  <div class="help-subsection">
                    <strong>点击操作：</strong>
                    <div class="help-item">• <code>workflow.clickByText('登录')</code> - 按中文文本点击</div>
                    <div class="help-item">• <code>workflow.hoverByText('菜单')</code> - 按中文文本hover</div>
                    <div class="help-item">• <code>workflow.smartClick('#btn')</code> - 智能点击</div>
                    <div class="help-item">• <code>workflow.hoverAndClickByChineseText('登录')</code> - hover后点击</div>
                    <div class="help-item">• <code>workflow.doubleClick('#item')</code> - 双击</div>
                    <div class="help-item">• <code>workflow.forceClick('#hidden')</code> - 强制点击</div>
                  </div>
                  <div class="help-subsection">
                    <strong>输入操作：</strong>
                    <div class="help-item">• <code>workflow.smartInput('#input', '文本')</code> - 智能输入</div>
                    <div class="help-item">• <code>workflow.clearInput('#field')</code> - 清空输入框</div>
                    <div class="help-item">• <code>workflow.fillForm({选择器: 值})</code> - 批量填表</div>
                  </div>
                  <div class="help-subsection">
                    <strong>状态检查：</strong>
                    <div class="help-item">• <code>workflow.isVisible('#element')</code> - 检查可见性</div>
                    <div class="help-item">• <code>workflow.waitForElement('#selector')</code> - 等待元素</div>
                    <div class="help-item">• <code>workflow.elementExists('#test')</code> - 检查存在</div>
                  </div>
                  <div class="help-subsection">
                    <strong>数据处理：</strong>
                    <div class="help-item">• <code>workflow.extractTableData('#table')</code> - 提取表格</div>
                    <div class="help-item">• <code>workflow.getElementText('#title')</code> - 获取文本</div>
                    <div class="help-item">• <code>workflow.randomString(8)</code> - 生成随机字符</div>
                  </div>
                  <div class="help-subsection">
                    <strong>延迟控制：</strong>
                    <div class="help-item">• <code>workflow.delay(1000)</code> - 同步延迟</div>
                    <div class="help-item">• <code>workflow.delayAsync(1000)</code> - 异步延迟</div>
                  </div>
                </div>
                <div class="help-section">
                  <strong>可用变量</strong>：${availableVars.length > 0 ? availableVars.map(v => `<span class="var-tag">${v}</span>`).join(' ') : '<span class="no-vars">暂无可用变量</span>'}
                </div>
              </div>
            </div>
          </div>
          <div class="form-group">
            <label>结果变量名:</label>
            <input type="text" name="resultVariable" value="${this.escapeHtml(step.config.resultVariable)}" placeholder="变量名">
          </div>
          <div class="form-group">
            <label>页面对象:</label>
            <select name="pageVariable">
              ${pageVars.map(v => `<option value="${this.escapeHtml(v)}" ${v === step.config.pageVariable ? 'selected' : ''}>${this.escapeHtml(v)}</option>`).join('')}
            </select>
          </div>
        `;
        break;
        
      case 'api':
        formHtml += `
          <div class="form-group">
            <label>API地址:</label>
            <input type="text" name="url" value="${this.escapeHtml(step.config.url)}" placeholder="API URL，支持变量 {{变量名}}">
            ${this.generateVariableSelector('url', availableVars)}
          </div>
          <div class="form-group">
            <label>请求方法:</label>
            <select name="method">
              <option value="GET" ${step.config.method === 'GET' ? 'selected' : ''}>GET</option>
              <option value="POST" ${step.config.method === 'POST' ? 'selected' : ''}>POST</option>
              <option value="PUT" ${step.config.method === 'PUT' ? 'selected' : ''}>PUT</option>
              <option value="DELETE" ${step.config.method === 'DELETE' ? 'selected' : ''}>DELETE</option>
              <option value="PATCH" ${step.config.method === 'PATCH' ? 'selected' : ''}>PATCH</option>
            </select>
          </div>
          <div class="form-group">
            <label>内容类型:</label>
            <select name="contentType">
              <option value="application/json" ${step.config.contentType === 'application/json' ? 'selected' : ''}>JSON (application/json)</option>
              <option value="application/x-www-form-urlencoded" ${step.config.contentType === 'application/x-www-form-urlencoded' ? 'selected' : ''}>表单 (form-urlencoded)</option>
              <option value="text/plain" ${step.config.contentType === 'text/plain' ? 'selected' : ''}>纯文本 (text/plain)</option>
              <option value="multipart/form-data" ${step.config.contentType === 'multipart/form-data' ? 'selected' : ''}>文件上传 (multipart/form-data)</option>
            </select>
          </div>
          <div class="form-group">
            <label>请求头 (可选，JSON格式):</label>
            <textarea name="headers" rows="3" placeholder='{"Authorization": "Bearer {{token}}", "Custom-Header": "value"}'>${this.escapeHtml(JSON.stringify(step.config.headers, null, 2))}</textarea>
            <small class="form-hint">支持变量替换，如 {"Cookie": "{{sessionCookie}}"}</small>
          </div>
          <div class="form-group">
            <label>请求数据:</label>
            <textarea name="data" rows="4" placeholder="根据内容类型输入相应格式的数据，支持变量 {{变量名}}">${this.escapeHtml(step.config.data)}</textarea>
            ${this.generateVariableSelector('data', availableVars)}
            <small class="form-hint">
              JSON: {"key": "{{value}}"}<br>
              表单: key1=value1&key2={{value2}}<br>
              文本: 直接输入文本内容
            </small>
          </div>
          <div class="form-group">
            <label>结果变量名:</label>
            <input type="text" name="resultVariable" value="${this.escapeHtml(step.config.resultVariable)}" placeholder="存储API响应的变量名">
          </div>
          <div class="form-group">
            <label>页面对象:</label>
            <select name="pageVariable">
              ${pageVars.map(v => `<option value="${this.escapeHtml(v)}" ${v === step.config.pageVariable ? 'selected' : ''}>${this.escapeHtml(v)}</option>`).join('')}
            </select>
            <small class="form-hint">选择在哪个页面环境中执行API调用</small>
          </div>
        `;
        break;

      case 'externalApi':
        formHtml += `
          <div class="form-group">
            <label>API地址:</label>
            <input type="text" name="url" value="${this.escapeHtml(step.config.url)}" placeholder="完整的API URL，支持变量 {{变量名}}">
            ${this.generateVariableSelector('url', availableVars)}
          </div>
          <div class="form-group">
            <label>请求方法:</label>
            <select name="method">
              <option value="GET" ${step.config.method === 'GET' ? 'selected' : ''}>GET</option>
              <option value="POST" ${step.config.method === 'POST' ? 'selected' : ''}>POST</option>
              <option value="PUT" ${step.config.method === 'PUT' ? 'selected' : ''}>PUT</option>
              <option value="DELETE" ${step.config.method === 'DELETE' ? 'selected' : ''}>DELETE</option>
              <option value="PATCH" ${step.config.method === 'PATCH' ? 'selected' : ''}>PATCH</option>
              <option value="HEAD" ${step.config.method === 'HEAD' ? 'selected' : ''}>HEAD</option>
              <option value="OPTIONS" ${step.config.method === 'OPTIONS' ? 'selected' : ''}>OPTIONS</option>
            </select>
          </div>
          <div class="form-group">
            <label>内容类型:</label>
            <select name="contentType">
              <option value="application/json" ${step.config.contentType === 'application/json' ? 'selected' : ''}>JSON (application/json)</option>
              <option value="application/x-www-form-urlencoded" ${step.config.contentType === 'application/x-www-form-urlencoded' ? 'selected' : ''}>表单 (form-urlencoded)</option>
              <option value="text/plain" ${step.config.contentType === 'text/plain' ? 'selected' : ''}>纯文本 (text/plain)</option>
              <option value="application/xml" ${step.config.contentType === 'application/xml' ? 'selected' : ''}>XML (application/xml)</option>
              <option value="multipart/form-data" ${step.config.contentType === 'multipart/form-data' ? 'selected' : ''}>文件上传 (multipart/form-data)</option>
            </select>
          </div>
          <div class="form-group">
            <label>请求头 (JSON格式):</label>
            <textarea name="headers" rows="4" placeholder='{"Authorization": "Bearer {{token}}", "User-Agent": "MyApp/1.0", "Accept": "application/json"}'>${this.escapeHtml(JSON.stringify(step.config.headers, null, 2))}</textarea>
            <small class="form-hint">支持变量替换，常用头：Authorization, User-Agent, Accept, Content-Type等</small>
          </div>
          <div class="form-group">
            <label>请求数据:</label>
            <textarea name="data" rows="5" placeholder="根据内容类型输入相应格式的数据，支持变量 {{变量名}}">${this.escapeHtml(this.formatDataForDisplay(step.config.data))}</textarea>
            ${this.generateVariableSelector('data', availableVars)}
            <small class="form-hint">
              JSON: {"key": "{{value}}", "array": [1, 2, 3]}<br>
              表单: key1=value1&key2={{value2}}&key3=value3<br>
              XML: &lt;root&gt;&lt;item&gt;{{value}}&lt;/item&gt;&lt;/root&gt;<br>
              文本: 直接输入文本内容
            </small>
          </div>
          <div class="form-group">
            <label>超时时间 (毫秒):</label>
            <input type="number" name="timeout" value="${step.config.timeout || 30000}" min="1000" max="300000" placeholder="30000">
            <small class="form-hint">请求超时时间，建议10-60秒之间</small>
          </div>
          <div class="form-group">
            <label>结果变量名:</label>
            <input type="text" name="resultVariable" value="${this.escapeHtml(step.config.resultVariable)}" placeholder="存储API响应的变量名">
            <small class="form-hint">响应数据将保存到此变量中，可在后续步骤中使用</small>
          </div>
        `;
        break;

      case 'condition':
        formHtml += `
          <div class="form-group">
            <label>左值 (被判断的值):</label>
            <input type="text" name="leftValue" value="${this.escapeHtml(step.config.leftValue)}" placeholder="变量名或值，如 {{price}} 或 100">
            ${this.generateVariableSelector('leftValue', availableVars)}
            <small class="form-hint">支持变量：{{变量名}} 或直接输入常量值</small>
          </div>
          <div class="form-group">
            <label>判断操作符:</label>
            <select name="operator">
              <optgroup label="数值比较">
                <option value="==" ${step.config.operator === '==' ? 'selected' : ''}>等于 (==)</option>
                <option value="!=" ${step.config.operator === '!=' ? 'selected' : ''}>不等于 (!=)</option>
                <option value=">" ${step.config.operator === '>' ? 'selected' : ''}>大于 (>)</option>
                <option value="<" ${step.config.operator === '<' ? 'selected' : ''}>小于 (<)</option>
                <option value=">=" ${step.config.operator === '>=' ? 'selected' : ''}>大于等于 (>=)</option>
                <option value="<=" ${step.config.operator === '<=' ? 'selected' : ''}>小于等于 (<=)</option>
              </optgroup>
              <optgroup label="字符串操作">
                <option value="contains" ${step.config.operator === 'contains' ? 'selected' : ''}>包含 (contains)</option>
                <option value="not_contains" ${step.config.operator === 'not_contains' ? 'selected' : ''}>不包含 (not contains)</option>
                <option value="starts_with" ${step.config.operator === 'starts_with' ? 'selected' : ''}>开始于 (starts with)</option>
                <option value="ends_with" ${step.config.operator === 'ends_with' ? 'selected' : ''}>结束于 (ends with)</option>
              </optgroup>
              <optgroup label="状态判断">
                <option value="is_empty" ${step.config.operator === 'is_empty' ? 'selected' : ''}>为空 (is empty)</option>
                <option value="is_not_empty" ${step.config.operator === 'is_not_empty' ? 'selected' : ''}>不为空 (is not empty)</option>
              </optgroup>
            </select>
          </div>
          <div class="form-group">
            <label>右值 (比较的值):</label>
            <input type="text" name="rightValue" value="${this.escapeHtml(step.config.rightValue)}" placeholder="变量名或值，如 {{status}} 或 'success'">
            ${this.generateVariableSelector('rightValue', availableVars)}
            <small class="form-hint">支持变量：{{变量名}} 或直接输入常量值</small>
          </div>
          <div class="form-group">
            <label>判断为True时的动作:</label>
            <select name="trueAction">
              <option value="continue" ${step.config.trueAction === 'continue' ? 'selected' : ''}>继续执行</option>
              <option value="stop" ${step.config.trueAction === 'stop' ? 'selected' : ''}>终止流程</option>
              <option value="confirm" ${step.config.trueAction === 'confirm' ? 'selected' : ''}>人工确认</option>
              <option value="executeSubWorkflow" ${step.config.trueAction === 'executeSubWorkflow' ? 'selected' : ''}>执行子流程</option>
            </select>
          </div>
          <div class="form-group" id="trueSubWorkflowGroup" style="display: ${step.config.trueAction === 'executeSubWorkflow' ? 'block' : 'none'};">
            <label>选择子流程:</label>
            <select name="trueSubWorkflow" id="trueSubWorkflowSelect">
              <option value="${this.escapeHtml(step.config.trueSubWorkflow || '')}" selected>${step.config.trueSubWorkflow ? '已选择的子流程' : '请选择要执行的子流程'}</option>
            </select>
            <small class="form-hint">选择条件为True时要执行的子流程</small>
          </div>
          <div class="form-group">
            <label>判断为False时的动作:</label>
            <select name="falseAction">
              <option value="continue" ${step.config.falseAction === 'continue' ? 'selected' : ''}>继续执行</option>
              <option value="stop" ${step.config.falseAction === 'stop' ? 'selected' : ''}>终止流程</option>
              <option value="confirm" ${step.config.falseAction === 'confirm' ? 'selected' : ''}>人工确认</option>
              <option value="executeSubWorkflow" ${step.config.falseAction === 'executeSubWorkflow' ? 'selected' : ''}>执行子流程</option>
            </select>
          </div>
          <div class="form-group" id="falseSubWorkflowGroup" style="display: ${step.config.falseAction === 'executeSubWorkflow' ? 'block' : 'none'};">
            <label>选择子流程:</label>
            <select name="falseSubWorkflow" id="falseSubWorkflowSelect">
              <option value="${this.escapeHtml(step.config.falseSubWorkflow || '')}" selected>${step.config.falseSubWorkflow ? '已选择的子流程' : '请选择要执行的子流程'}</option>
            </select>
            <small class="form-hint">选择条件为False时要执行的子流程</small>
          </div>
          <div class="form-group">
            <label>结果变量名:</label>
            <input type="text" name="resultVariable" value="${this.escapeHtml(step.config.resultVariable)}" placeholder="存储判断结果的变量名">
            <small class="form-hint">判断结果(true/false)将保存到此变量中</small>
          </div>
        `;
        break;

      case 'returnToPage':
        // 获取所有可以返回的步骤（打开页面的步骤）
        const returnableSteps = this.workflow.steps.filter(s =>
          s.type === 'openPage' && s.id !== step.id
        );

        formHtml += `
          <div class="form-group">
            <label>选择要返回的页面:</label>
            <select name="targetStep" id="targetStepSelect">
              <option value="">请选择要返回的页面</option>
              ${returnableSteps.map(s => {
                const stepName = this.cleanStepName(s.name) || `步骤${this.workflow.steps.indexOf(s) + 1}`;
                const pageVar = s.config.pageVariable || 'page1';
                const url = s.config.url || '未设置URL';
                return `<option value="${this.escapeHtml(s.id)}" data-page-variable="${this.escapeHtml(pageVar)}" ${s.id === step.config.targetStep ? 'selected' : ''}>
                  ${this.escapeHtml(stepName)} - ${this.escapeHtml(this.truncateText(url, 40))}
                </option>`;
              }).join('')}
            </select>
            <small class="form-hint">选择之前流程中打开页面的步骤，将返回到该页面</small>
          </div>
          <div class="form-group">
            <label>页面变量名:</label>
            <input type="text" name="pageVariable" value="${this.escapeHtml(step.config.pageVariable)}" readonly style="background-color: #f5f5f5;">
            <small class="form-hint">自动从选择的步骤中获取页面变量名</small>
          </div>
        `;
        break;

      case 'terminateWorkflow':
        formHtml += `
          <div class="form-group">
            <label>终止原因:</label>
            <select name="reason">
              <option value="manual" ${step.config.reason === 'manual' ? 'selected' : ''}>手动终止</option>
              <option value="error" ${step.config.reason === 'error' ? 'selected' : ''}>错误终止</option>
              <option value="condition" ${step.config.reason === 'condition' ? 'selected' : ''}>条件终止</option>
              <option value="timeout" ${step.config.reason === 'timeout' ? 'selected' : ''}>超时终止</option>
            </select>
            <small class="form-hint">选择终止工作流的原因类型</small>
          </div>
          <div class="form-group">
            <label>终止消息:</label>
            <textarea name="message" rows="3" placeholder="描述终止的原因和详细信息" style="
              width: 100%;
              min-height: 60px;
              resize: vertical;
              font-family: inherit;
              font-size: 14px;
              line-height: 1.4;
              padding: 8px;
              border: 1px solid #ddd;
              border-radius: 4px;
              box-sizing: border-box;
            ">${this.escapeHtml(step.config.message || '')}</textarea>
            <small class="form-hint">终止时显示的消息，支持变量：{{变量名}}</small>
          </div>
          <div class="form-group">
            <label>
              <input type="checkbox" name="saveResult" ${step.config.saveResult ? 'checked' : ''}>
              保存执行结果
            </label>
            <small class="form-hint">终止时是否保存当前的执行结果和日志</small>
          </div>
        `;
        break;

      case 'closePage':
        formHtml += `
          <div class="form-group">
            <label>页面对象:</label>
            <select name="pageVariable">
              ${pageVars.map(v => `<option value="${this.escapeHtml(v)}" ${v === step.config.pageVariable ? 'selected' : ''}>${this.escapeHtml(v)}</option>`).join('')}
            </select>
          </div>
          <div class="form-group">
            <label>
              <input type="checkbox" name="autoClose" ${step.config.autoClose ? 'checked' : ''}>
              工作流结束时自动关闭页面
            </label>
          </div>
        `;
        break;
        
      case 'enter':
        formHtml += `
          <div class="form-group">
            <label>元素选择器(可选):</label>
            <div class="selector-input-group">
              <input type="text" name="selector" value="${this.escapeHtml(step.config.selector)}" placeholder="留空则在当前焦点元素执行">
              <button type="button" class="element-picker-btn" data-page-var="${step.config.pageVariable || 'page1'}" data-target="selector">
                🎯 选择元素
              </button>
            </div>
            <small class="form-hint">留空则在当前焦点元素执行回车操作</small>
          </div>
          <div class="form-group">
            <label>页面对象:</label>
            <select name="pageVariable">
              ${pageVars.map(v => `<option value="${this.escapeHtml(v)}" ${v === step.config.pageVariable ? 'selected' : ''}>${this.escapeHtml(v)}</option>`).join('')}
            </select>
          </div>
        `;
        break;

      case 'log':
        formHtml += `
          <div class="form-group">
            <label>日志消息:</label>
            <input type="text" name="message" value="${this.escapeHtml(step.config.message)}" placeholder="输入日志消息或使用 {{变量名}}">
            ${this.generateVariableSelector('message', availableVars)}
          </div>
          <div class="form-group">
            <label>日志级别:</label>
            <select name="level">
              <option value="info" ${step.config.level === 'info' ? 'selected' : ''}>信息 (Info)</option>
              <option value="warn" ${step.config.level === 'warn' ? 'selected' : ''}>警告 (Warn)</option>
              <option value="error" ${step.config.level === 'error' ? 'selected' : ''}>错误 (Error)</option>
              <option value="debug" ${step.config.level === 'debug' ? 'selected' : ''}>调试 (Debug)</option>
            </select>
          </div>
          <div class="form-group">
            <label>要打印的变量 (可选):</label>
            <div class="variable-list">
              ${availableVars.map(varName => {
                const isSelected = step.config.variables && step.config.variables.includes(varName);
                return `
                  <label class="checkbox-label">
                    <input type="checkbox" name="variables" value="${this.escapeHtml(varName)}" ${isSelected ? 'checked' : ''}>
                    ${this.escapeHtml(varName)}
                  </label>
                `;
              }).join('')}
            </div>
            <small class="form-hint">选择要在日志中打印的变量，将显示变量名和对应的值</small>
          </div>
        `;
        break;





      case 'dingding':
        formHtml += `
          <div class="form-group">
            <label>Webhook地址:</label>
            <input type="text" name="webhook" value="${this.escapeHtml(step.config.webhook)}" placeholder="钉钉机器人Webhook地址">
            ${this.generateVariableSelector('webhook', availableVars)}
          </div>
          <div class="form-group">
            <label>安全设置密钥 (可选):</label>
            <input type="text" name="secret" value="${this.escapeHtml(step.config.secret)}" placeholder="钉钉机器人加签密钥">
            ${this.generateVariableSelector('secret', availableVars)}
          </div>
          <div class="form-group">
            <label>消息类型:</label>
            <select name="msgtype">
              <option value="text" ${step.config.msgtype === 'text' ? 'selected' : ''}>文本消息</option>
              <option value="markdown" ${step.config.msgtype === 'markdown' ? 'selected' : ''}>Markdown消息</option>
            </select>
          </div>
          <div class="form-group">
            <label>消息标题 (Markdown类型):</label>
            <input type="text" name="title" value="${this.escapeHtml(step.config.title)}" placeholder="消息标题">
            ${this.generateVariableSelector('title', availableVars)}
          </div>
          <div class="form-group">
            <label>消息内容:</label>
            <textarea name="message" rows="4" placeholder="消息内容，支持变量 {{变量名}}">${this.escapeHtml(step.config.message)}</textarea>
            ${this.generateVariableSelector('message', availableVars)}
          </div>
          <div class="form-group">
            <label>@指定人员手机号 (用逗号分隔):</label>
            <input type="text" name="atMobiles" value="${step.config.atMobiles ? step.config.atMobiles.join(',') : ''}" placeholder="13800138000,13900139000">
          </div>
          <div class="form-group">
            <label>
              <input type="checkbox" name="atAll" ${step.config.atAll ? 'checked' : ''}> @所有人
            </label>
          </div>
        `;
        break;
    }

    formHtml += `
        <div class="form-actions">
          <button type="button" class="save-config">保存</button>
          <button type="button" class="cancel-config">取消</button>
        </div>
      </form>
      
      <style>
        .available-vars {
          background-color: #f0f8ff;
          padding: 10px;
          border-radius: 4px;
          margin-bottom: 15px;
          font-size: 12px;
          color: #666;
        }
        .form-group {
          margin-bottom: 15px;
        }
        .form-group label {
          display: block;
          margin-bottom: 5px;
          font-weight: bold;
        }
        .form-group input,
        .form-group select,
        .form-group textarea {
          width: 100%;
          padding: 8px;
          border: 1px solid #ddd;
          border-radius: 4px;
        }
        .variable-selector {
          margin-top: 5px;
        }
        .variable-selector select {
          width: 100%;
          padding: 4px;
          font-size: 12px;
          background-color: #f9f9f9;
          border: 1px solid #e0e0e0;
        }
        .script-help {
          margin-top: 8px;
          padding: 12px;
          background-color: #f8f9fa;
          border: 1px solid #e9ecef;
          border-radius: 6px;
          font-size: 12px;
          line-height: 1.4;
        }
        .help-title {
          font-weight: bold;
          color: #495057;
          margin-bottom: 8px;
          font-size: 13px;
        }
        .help-content {
          color: #6c757d;
        }
        .help-section {
          margin-bottom: 8px;
        }
        .help-section:last-child {
          margin-bottom: 0;
        }
        .help-section strong {
          color: #495057;
          font-size: 12px;
        }
        .help-item {
          margin: 3px 0 3px 16px;
          font-size: 11px;
        }
        .help-item code {
          background-color: #e9ecef;
          padding: 1px 4px;
          border-radius: 3px;
          font-family: 'Courier New', monospace;
          font-size: 10px;
          color: #d63384;
        }
        .var-tag {
          display: inline-block;
          background-color: #e3f2fd;
          color: #1976d2;
          padding: 2px 6px;
          border-radius: 3px;
          font-size: 10px;
          font-family: 'Courier New', monospace;
          margin: 2px 3px 2px 0;
        }
        .no-vars {
          color: #999;
          font-style: italic;
          font-size: 11px;
        }
        .form-actions {
          margin-top: 20px;
          text-align: right;
        }
        .form-actions button {
          margin-left: 10px;
          padding: 8px 16px;
          border: none;
          border-radius: 4px;
          cursor: pointer;
        }
        .save-config {
          background-color: #1890ff;
          color: white;
        }
        .cancel-config {
          background-color: #f5f5f5;
          color: #333;
        }
      </style>
    `;
    
    return formHtml;
  }

  generateVariableSelector(fieldName, availableVars) {
    if (availableVars.length === 0) return '';

    const selectorId = `var-selector-${fieldName}-${Date.now()}`;

    // 延迟绑定事件，因为元素还没有添加到DOM
    setTimeout(() => {
      const selector = document.getElementById(selectorId);
      if (selector) {
        selector.addEventListener('change', (e) => {
          this.insertVariable(fieldName, e.target.value, e.target);
        });
      }
    }, 100);

    return `
      <div class="variable-selector">
        <select id="${selectorId}">
          <option value="">选择变量插入</option>
          ${availableVars.map(v => `<option value="{{${v}}}">{{${v}}}</option>`).join('')}
        </select>
      </div>
    `;
  }

  insertVariable(fieldName, variableText, selector) {
    if (!variableText) return;

    const input = document.querySelector(`input[name="${fieldName}"], textarea[name="${fieldName}"]`);
    if (input) {
      const cursorPos = input.selectionStart || 0;
      const textBefore = input.value.substring(0, cursorPos);
      const textAfter = input.value.substring(input.selectionEnd || cursorPos);
      input.value = textBefore + variableText + textAfter;

      // 如果是textarea，调整高度
      if (input.tagName.toLowerCase() === 'textarea') {
        this.adjustTextareaHeight(input);
      }

      // 重置选择器
      if (selector) {
        selector.selectedIndex = 0;
      }

      // 将光标移动到插入的变量之后
      const newCursorPos = cursorPos + variableText.length;
      input.setSelectionRange(newCursorPos, newCursorPos);
      input.focus();
    }
  }

  saveStepConfig(step, dialog) {
    const form = dialog.querySelector('.config-form');
    const formData = new FormData(form);

    // 更新步骤配置
    for (const [key, value] of formData.entries()) {
      if (key === 'description') {
        // description是步骤的顶级属性，不在config中
        console.log('🔍 [DEBUG] saveStepConfig - 保存描述:', value);
        step.description = value;
        console.log('🔍 [DEBUG] saveStepConfig - 步骤对象更新后:', step);
      } else if (key === 'data') {
        // 保持data字段为字符串格式，不强制解析为JSON
        step.config[key] = value;
      } else if (key === 'variables') {
        // 处理variables数组（多个复选框同名）
        if (!step.config.variables) {
          step.config.variables = [];
        }
        if (!step.config.variables.includes(value)) {
          step.config.variables.push(value);
        }
      } else {
        step.config[key] = value;
      }
    }

    // 处理variables复选框数组（需要重置后重新收集）
    if (step.type === 'log') {
      step.config.variables = [];
      const variableCheckboxes = form.querySelectorAll('input[name="variables"]:checked');
      variableCheckboxes.forEach(checkbox => {
        step.config.variables.push(checkbox.value);
      });
    }

    // 处理钉钉通知的特殊字段
    if (step.type === 'dingding') {
      // 处理atMobiles字段（逗号分隔的字符串转数组）
      if (step.config.atMobiles && typeof step.config.atMobiles === 'string') {
        step.config.atMobiles = step.config.atMobiles.split(',')
          .map(mobile => mobile.trim())
          .filter(mobile => mobile.length > 0);
      }
    }

    // 处理API调用的特殊字段
    if (step.type === 'api' || step.type === 'externalApi') {
      // 处理headers字段（JSON字符串转对象）
      if (step.config.headers && typeof step.config.headers === 'string') {
        try {
          step.config.headers = JSON.parse(step.config.headers);
        } catch (e) {
          console.warn('Headers JSON解析失败，使用空对象:', e);
          step.config.headers = {};
        }
      }

      // 确保headers是对象
      if (!step.config.headers || typeof step.config.headers !== 'object') {
        step.config.headers = {};
      }

      // 处理timeout字段（字符串转数字）
      if (step.type === 'externalApi' && step.config.timeout) {
        step.config.timeout = parseInt(step.config.timeout) || 30000;
      }
    }

    // 处理其他checkbox（FormData不包含未选中的checkbox）
    const checkboxes = form.querySelectorAll('input[type="checkbox"]:not([name="variables"])');
    checkboxes.forEach(checkbox => {
      step.config[checkbox.name] = checkbox.checked;
    });

    // 清理步骤名称（如果有名称字段的话）
    if (step.name) {
      step.name = this.cleanStepName(step.name);
    }

    // 重新渲染工作流以更新步骤显示
    this.renderWorkflow();
    this.updateJsonDisplay();
  }

  getAvailableVariables(stepId) {
    const variableSet = new Set(Object.keys(this.workflow.globalVars));

    // 添加前面步骤产生的变量
    const stepIndex = this.workflow.steps.findIndex(s => s.id === stepId);
    for (let i = 0; i < stepIndex; i++) {
      const step = this.workflow.steps[i];
      if (step.config.resultVariable) {
        variableSet.add(step.config.resultVariable);
      }
      if (step.config.pageVariable) {
        variableSet.add(step.config.pageVariable);
      }
    }

    return Array.from(variableSet);
  }

  getPageVariables(stepId) {
    const pageVarSet = new Set();

    // 添加默认的当前页面选项
    pageVarSet.add('current');

    // 查找前面步骤中的页面变量
    const stepIndex = this.workflow.steps.findIndex(s => s.id === stepId);
    for (let i = 0; i < stepIndex; i++) {
      const step = this.workflow.steps[i];
      if (step.type === 'openPage' && step.config.pageVariable) {
        pageVarSet.add(step.config.pageVariable);
      }
    }

    const pageVars = Array.from(pageVarSet);
    return pageVars;
  }





  async removeGlobalVar(name) {
    delete this.workflow.globalVars[name];

    // 同步删除到background script
    try {
      await chrome.runtime.sendMessage({
        action: 'removeGlobalVar',
        name: name
      });
    } catch (error) {
      console.error('删除全局变量失败:', error);
    }

    this.renderGlobalVarsTable();
    this.updateJsonDisplay();
  }

  async loadGlobalVars(retryCount = 3) {
    console.log('开始加载全局变量...');

    for (let i = 0; i < retryCount; i++) {
      try {
        // 优化：渐进式等待时间，第一次立即尝试，后续等待时间递增
        if (i > 0) {
          const waitTime = Math.min(500 * i, 2000); // 最多等待2秒
          console.log(`第${i + 1}次重试，等待${waitTime}ms...`);
          await new Promise(resolve => setTimeout(resolve, waitTime));
        }

        const response = await chrome.runtime.sendMessage({
          action: 'getGlobalVars'
        });

        console.log('🔍 [DEBUG] config.js收到的响应:', response);

        if (response && response.success) {
          this.workflow.globalVars = response.data || {};
          console.log(`全局变量加载成功 (第${i + 1}次尝试):`, Object.keys(this.workflow.globalVars).length, '个变量');
          console.log('🔍 [DEBUG] 加载的具体变量:', this.workflow.globalVars);
          this.renderGlobalVarsTable();
          this.updateJsonDisplay();

          // 优化：设置监听器接收变量更新通知（保持原始逻辑不变）
          this.setupGlobalVarChangeListener();
          return; // 成功加载，退出重试循环
        } else {
          console.warn(`加载全局变量失败，尝试 ${i + 1}/${retryCount}:`, response?.error || '未知错误');
        }
      } catch (error) {
        console.warn(`加载全局变量失败，尝试 ${i + 1}/${retryCount}:`, error.message);

        // 如果是最后一次尝试，记录错误但不抛出异常（保持原始逻辑）
        if (i === retryCount - 1) {
          console.error('所有重试都失败，使用空的全局变量对象');
          this.workflow.globalVars = {};
          this.renderGlobalVarsTable();
          this.updateJsonDisplay();

          // 即使失败也设置监听器，以便后续能接收更新
          this.setupGlobalVarChangeListener();
        }
      }
    }
  }





  updateJsonDisplay() {
    // 创建工作流数据用于显示，分离全局变量和工作流数据
    const workflowData = {
      name: this.workflow.name,
      steps: this.workflow.steps,
      connections: this.connections
    };

    const displayData = {
      workflow: workflowData,
      globalVars: this.workflow.globalVars
    };

    this.jsonContent.textContent = JSON.stringify(displayData, null, 2);
  }

  // 等待函数
  wait(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // 开始元素选择
  async startElementPicking(btn, modal) {
    const pageVar = btn.dataset.pageVar;
    const targetField = btn.dataset.target;
    const pickerMode = btn.dataset.pickerMode; // 'hover-trigger' 或 undefined

    try {
      // 禁用按钮并显示选择状态
      btn.disabled = true;
      btn.classList.add('picking');

      // 根据选择模式设置不同的提示文本
      if (pickerMode === 'hover-trigger') {
        btn.textContent = '🎯 选择触发元素...';
      } else {
        btn.textContent = '🎯 打开页面中...';
      }

      // 检查是否有页面对象配置
      if (!pageVar || pageVar === '') {
        throw new Error('请先在"页面对象"下拉框中选择一个页面变量。');
      }

      // 查找对应的打开网页步骤
      const openPageStep = this.workflow.steps.find(step =>
        step.type === 'openPage' && step.config.pageVariable === pageVar
      );

      if (!openPageStep) {
        throw new Error(`找不到页面变量"${pageVar}"对应的"打开网页"步骤。请先创建"打开网页"步骤并设置页面变量名为"${pageVar}"。`);
      }

      if (!openPageStep.config.url) {
        throw new Error(`页面变量"${pageVar}"对应的"打开网页"步骤未配置URL。请先配置网页地址。`);
      }

      // 主动打开页面
      btn.textContent = '🎯 正在打开页面...';
      const openResult = await chrome.runtime.sendMessage({
        action: 'openPageForPicker',
        url: openPageStep.config.url,
        pageVariable: pageVar
      });

      if (!openResult || !openResult.success) {
        throw new Error(`打开页面失败: ${openResult?.error || '未知错误'}`);
      }

      const tabId = openResult.tabId;

      // 等待页面加载完成
      btn.textContent = '🎯 等待页面加载...';
      await this.wait(2000); // 等待2秒让页面完全加载

      // 向目标页面发送开始选择元素的消息
      if (pickerMode === 'hover-trigger') {
        btn.textContent = '🎯 选择触发元素中...';
      } else {
        btn.textContent = '🎯 选择元素中...';
      }

      const pickResult = await chrome.tabs.sendMessage(tabId, {
        action: 'startElementPicking',
        pickerMode: pickerMode
      });

      if (pickResult && pickResult.success) {
        // 获取选择的元素选择器
        const selector = pickResult.selector;

        // 更新输入框的值
        const targetInput = modal.querySelector(`input[name="${targetField}"]`);
        if (targetInput) {
          targetInput.value = selector;
          targetInput.focus();

          // 触发输入事件以便其他监听器能响应
          targetInput.dispatchEvent(new Event('input', { bubbles: true }));
        }

        this.showExecutionStatus(`已选择元素: ${selector}`, 'success');
      } else {
        throw new Error(pickResult?.error || '元素选择失败');
      }

    } catch (error) {
      console.error('元素选择失败:', error);
      this.showExecutionStatus(`元素选择失败: ${error.message}`, 'error');
    } finally {
      // 恢复按钮状态
      btn.disabled = false;
      btn.classList.remove('picking');
      btn.textContent = '🎯 选择元素';
    }
  }

  async saveWorkflow() {
    // 弹出对话框让用户输入工作流名称
    const workflowName = await this.showPrompt('请输入工作流名称:', '保存工作流', this.workflow.name || `工作流_${new Date().toLocaleString()}`);
    if (!workflowName) return;

    // 询问用户是否要同时下载JSON文件
    const downloadFile = await this.showConfirm('是否同时下载工作流JSON文件到本地？\n\n点击"确定"将保存到数据库并下载文件\n点击"取消"将只保存到数据库');

    try {
      // 创建工作流数据副本，排除全局变量
      const workflowToSave = {
        name: workflowName,
        steps: this.workflow.steps,
        connections: this.connections
        // 不保存 globalVars，因为全局变量应该独立管理
      };

      // 保存到IndexedDB
      const savedWorkflow = await this.workflowDB.saveWorkflow(workflowToSave);
      this.workflow.id = savedWorkflow.id;
      this.workflow.name = savedWorkflow.name;

      // 根据用户选择决定是否下载文件
      if (downloadFile) {
        this.downloadWorkflowAsJson(workflowToSave);
        this.showExecutionStatus('工作流已保存到本地数据库并下载到文件', 'success');
      } else {
        this.showExecutionStatus('工作流已保存到本地数据库', 'success');
      }

      this.loadWorkflowList();
    } catch (error) {
      console.error('保存工作流失败:', error);
      this.showExecutionStatus('保存失败: ' + error.message, 'error');
    }
  }

  loadWorkflow() {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json';

    input.onchange = (e) => {
      const file = e.target.files[0];
      if (!file) return;

      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          const workflow = JSON.parse(e.target.result);
          const confirmed = await this.showConfirm('加载工作流将清空当前画布，确定继续吗？');
          if (confirmed) {
            // 只加载工作流的步骤和连接，保持全局变量不变
            this.workflow.name = workflow.name || '';
            this.workflow.steps = workflow.steps || [];
            this.connections = workflow.connections || [];
            // 保持 this.workflow.globalVars 不变

            this.renderWorkflow();
            this.updateJsonDisplay();
            this.showExecutionStatus('工作流已从文件加载', 'success');
          }
        } catch (error) {
          await this.showError('工作流文件格式错误: ' + error.message);
        }
      };
      reader.readAsText(file);
    };

    input.click();
  }

  // 导出当前工作流
  async exportCurrentWorkflow() {
    if (this.workflow.steps.length === 0) {
      await this.showAlert('当前工作流为空，无法导出');
      return;
    }

    // 获取工作流名称，如果没有则提示用户输入
    let workflowName = this.workflow.name;
    if (!workflowName) {
      workflowName = await this.showPrompt('请输入工作流名称:', '导出工作流', `工作流_${new Date().toLocaleString()}`);
      if (!workflowName) return;
    }

    // 创建导出数据
    const exportData = {
      name: workflowName,
      steps: this.workflow.steps,
      connections: this.connections
      // 不导出 globalVars，因为全局变量应该独立管理
    };

    // 下载文件
    this.downloadWorkflowAsJson(exportData);
    this.showExecutionStatus('工作流已导出', 'success');
  }

  // 下载工作流为JSON文件
  downloadWorkflowAsJson(workflowData) {
    // 创建格式化的JSON字符串
    const workflowJson = JSON.stringify(workflowData, null, 2);

    // 创建Blob对象
    const blob = new Blob([workflowJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    // 创建下载链接
    const a = document.createElement('a');
    a.href = url;

    // 生成文件名，确保文件名安全
    const safeName = workflowData.name.replace(/[<>:"/\\|?*]/g, '_');
    const timestamp = new Date().toISOString().slice(0, 19).replace(/:/g, '-');
    a.download = `${safeName}_${timestamp}.json`;

    // 触发下载
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);

    // 清理URL对象
    URL.revokeObjectURL(url);
  }

  renderWorkflow() {
    // 清空画布
    this.canvas.innerHTML = '';
    this.stepCounter = 0;

    // 重要：重新创建内容容器和设置画布高度
    this.updateCanvasHeight();

    // 保存当前连接信息
    const savedConnections = [...this.connections];

    // 重新渲染步骤，并更新位置
    this.workflow.steps.forEach((step, index) => {
      // 更新步骤位置为垂直列表布局
      const nodeHeight = 50; // 使用新的节点高度
      const margin = 3; // 使用新的间距
      const startX = 50;
      const startY = 50;

      step.position = {
        x: startX,
        y: startY + index * (nodeHeight + margin)
      };

      this.renderStep(step);
    });

    // 恢复连接信息并重新绘制
    this.connections = savedConnections;
    if (this.workflow.connections) {
      this.connections = this.workflow.connections;
    }

    this.connections.forEach(conn => {
      this.drawConnection(conn);
    });

    // 渲染全局变量（如果管理界面打开的话）
    this.renderGlobalVarsTable();

    console.log('🔍 [DEBUG] renderWorkflow完成 - 步骤数量:', this.workflow.steps.length);
    console.log('🔍 [DEBUG] renderWorkflow完成 - 画布滚动高度:', this.canvas.scrollHeight);
  }

  renderStep(step) {
    const stepNode = document.createElement('div');
    stepNode.className = 'step-node';
    stepNode.id = step.id;
    stepNode.dataset.type = step.type;

    // 使用步骤的位置信息
    const x = step.position?.x ?? 50;
    const y = step.position?.y ?? 50;

    // 计算步骤编号
    const stepNumber = this.workflow.steps.indexOf(step) + 1;

    // 生成步骤显示信息：优先显示用户描述，否则显示自动生成的详情
    console.log('🔍 [DEBUG] renderStep - 步骤数据:', step);
    console.log('🔍 [DEBUG] renderStep - 步骤描述:', step.description);
    console.log('🔍 [DEBUG] renderStep - 描述是否存在:', !!step.description);
    console.log('🔍 [DEBUG] renderStep - 描述trim后:', step.description && step.description.trim());

    const displayInfo = step.description && step.description.trim()
      ? step.description.trim()
      : this.generateStepDetails(step);

    console.log('🔍 [DEBUG] renderStep - 最终显示信息:', displayInfo);

    // 创建节点内容 - 单行紧凑显示
    stepNode.innerHTML = `
      <div style="display: flex; align-items: center; width: 100%; padding: 6px 12px; height: 100%;">
        <div class="drag-handle" style="margin-right: 8px; flex-shrink: 0;" title="拖拽重排">⋮⋮</div>
        <div style="background: #1890ff; color: white; border-radius: 50%; width: 24px; height: 24px; display: flex; align-items: center; justify-content: center; font-size: 12px; font-weight: bold; margin-right: 10px; flex-shrink: 0;">${stepNumber}</div>
        <div style="flex: 1; min-width: 0; display: flex; align-items: center;">
          <span style="font-size: 14px; font-weight: 600; color: #1890ff; margin-right: 8px; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 120px;">${this.escapeHtml(this.cleanStepName(step.name))}</span>
          <span style="font-size: 12px; color: #666; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; flex: 1;" title="${this.escapeHtml(displayInfo)}">${this.escapeHtml(displayInfo)}</span>
        </div>
      </div>
    `;

    // 添加样式（包含位置信息）- 改为水平条形
    stepNode.style.cssText = `
      position: absolute;
      left: ${x}px;
      top: ${y}px;
      width: 600px;
      height: 50px;
      background: linear-gradient(135deg, #f0f8ff 0%, #e6f7ff 100%);
      border: 2px solid #1890ff;
      border-radius: 8px;
      cursor: pointer;
      box-shadow: 0 2px 8px rgba(24, 144, 255, 0.15);
      user-select: none;
      z-index: 10;
      transition: all 0.2s ease;
      display: flex;
      align-items: center;
    `;

    // 添加删除按钮
    const deleteBtn = document.createElement('button');
    deleteBtn.innerHTML = '×';
    deleteBtn.style.cssText = `
      position: absolute;
      top: -8px;
      right: -8px;
      width: 20px;
      height: 20px;
      border-radius: 50%;
      background: #ff4d4f;
      color: white;
      border: none;
      cursor: pointer;
      font-size: 14px;
      font-weight: bold;
      display: none;
      z-index: 20;
    `;

    deleteBtn.addEventListener('click', async (e) => {
      e.stopPropagation();
      await this.deleteStep(step.id);
    });

    stepNode.appendChild(deleteBtn);

    // 鼠标悬停显示删除按钮
    stepNode.addEventListener('mouseenter', () => {
      deleteBtn.style.display = 'block';
    });

    stepNode.addEventListener('mouseleave', () => {
      deleteBtn.style.display = 'none';
    });

    // 事件监听
    stepNode.addEventListener('click', (e) => {
      e.stopPropagation();
      this.selectStep(step.id);
    });

    stepNode.addEventListener('dblclick', () => {
      this.configureStep(step.id);
    });

    // 添加拖拽重排功能
    this.setupStepDragReorder(stepNode, step);

    // 应用当前缩放级别
    stepNode.style.transform = `scale(${this.zoomLevel})`;
    stepNode.style.transformOrigin = 'center center';

    // 添加到画布内容容器
    const contentContainer = this.canvas.querySelector('.canvas-content') || this.canvas;
    contentContainer.appendChild(stepNode);

    // 更新计数器
    const stepNum = parseInt(step.id.split('_')[1]);
    if (stepNum > this.stepCounter) {
      this.stepCounter = stepNum;
    }
  }

  // 设置步骤拖拽重排功能
  setupStepDragReorder(stepNode, step) {
    // 使步骤节点可拖拽
    stepNode.draggable = true;

    stepNode.addEventListener('dragstart', (e) => {
      // 设置全局拖拽状态
      this.draggedStepId = step.id;

      // 设置拖拽数据
      e.dataTransfer.setData('text/plain', step.id);
      e.dataTransfer.effectAllowed = 'move';

      // 添加拖拽样式
      stepNode.classList.add('dragging');
      stepNode.style.opacity = '0.5';

      // 创建拖拽指示器
      this.createDragIndicator();
    });

    stepNode.addEventListener('dragend', () => {
      // 清除全局拖拽状态
      this.draggedStepId = null;

      // 恢复样式
      stepNode.classList.remove('dragging');
      stepNode.style.opacity = '1';

      // 移除指示器
      this.removeDragIndicator();
    });

    // 处理拖拽悬停
    stepNode.addEventListener('dragover', (e) => {
      e.preventDefault();
      e.dataTransfer.dropEffect = 'move';

      if (!this.draggedStepId || this.draggedStepId === step.id) return;

      // 计算插入位置
      const rect = stepNode.getBoundingClientRect();
      const midY = rect.top + rect.height / 2;
      const insertBefore = e.clientY < midY;

      this.showDropIndicator(stepNode, insertBefore);
    });

    // 处理放置
    stepNode.addEventListener('drop', (e) => {
      e.preventDefault();

      const draggedStepId = this.draggedStepId;
      if (!draggedStepId || draggedStepId === step.id) return;

      // 计算插入位置
      const rect = stepNode.getBoundingClientRect();
      const midY = rect.top + rect.height / 2;
      const insertBefore = e.clientY < midY;

      this.reorderSteps(draggedStepId, step.id, insertBefore);
    });
  }

  // 创建拖拽指示器
  createDragIndicator() {
    this.removeDragIndicator();

    const indicator = document.createElement('div');
    indicator.id = 'dragIndicator';
    indicator.style.cssText = `
      position: absolute;
      left: 50px;
      width: 600px;
      height: 3px;
      background: #1890ff;
      border-radius: 2px;
      z-index: 1000;
      pointer-events: none;
      opacity: 0;
      transition: opacity 0.2s ease;
    `;

    this.canvas.appendChild(indicator);
  }

  // 移除拖拽指示器
  removeDragIndicator() {
    const indicator = document.getElementById('dragIndicator');
    if (indicator) {
      indicator.remove();
    }
  }

  // 显示放置指示器
  showDropIndicator(targetNode, insertBefore) {
    const indicator = document.getElementById('dragIndicator');
    if (!indicator) return;

    const rect = targetNode.getBoundingClientRect();
    const canvasRect = this.canvas.getBoundingClientRect();

    const y = insertBefore
      ? rect.top - canvasRect.top - 2
      : rect.bottom - canvasRect.top + 2;

    indicator.style.top = y + 'px';
    indicator.style.opacity = '1';
  }

  // 重新排序步骤
  reorderSteps(draggedStepId, targetStepId, insertBefore) {
    const draggedIndex = this.workflow.steps.findIndex(s => s.id === draggedStepId);
    const targetIndex = this.workflow.steps.findIndex(s => s.id === targetStepId);

    if (draggedIndex === -1 || targetIndex === -1) {
      return;
    }

    // 移除被拖拽的步骤
    const draggedStep = this.workflow.steps.splice(draggedIndex, 1)[0];

    // 计算新的插入位置
    let newIndex = targetIndex;
    if (draggedIndex < targetIndex) {
      newIndex = targetIndex - 1;
    }

    if (!insertBefore) {
      newIndex += 1;
    }

    // 插入到新位置
    this.workflow.steps.splice(newIndex, 0, draggedStep);

    // 重新渲染工作流
    this.renderWorkflow();
    this.updateJsonDisplay();

    // 显示成功提示
    this.showExecutionStatus('步骤顺序已更新', 'success');
  }

  // 生成步骤详细信息
  generateStepDetails(step) {
    const config = step.config || {};

    switch (step.type) {
      case 'openPage':
        return `打开网页: ${this.truncateText(config.url || '未设置', 40)}`;

      case 'wait':
        return `等待时间: ${config.time || '0'}毫秒`;

      case 'click':
        return `点击元素: ${this.truncateText(config.selector || '未设置', 35)}`;

      case 'input':
        const inputText = config.text || '未设置';
        const inputSelector = config.selector || '未设置';
        return `输入"${this.truncateText(inputText, 15)}"到 ${this.truncateText(inputSelector, 20)}`;

      case 'extract':
        const extractAttr = config.attribute || 'textContent';
        const extractSelector = config.selector || '未设置';
        return `提取${extractAttr}从 ${this.truncateText(extractSelector, 25)}`;

      case 'script':
        const scriptCode = config.script || '未设置';
        return `执行脚本: ${this.truncateText(scriptCode, 30)}`;

      case 'api':
        const apiMethod = config.method || 'GET';
        const apiUrl = config.url || '未设置';
        const pageObj = config.pageVariable || 'current';
        return `域内${apiMethod}: ${this.truncateText(apiUrl, 25)} (${pageObj})`;

      case 'externalApi':
        const extMethod = config.method || 'GET';
        const extUrl = config.url || '未设置';
        const hasHeaders = config.headers && Object.keys(config.headers).length > 0;
        return `域外${extMethod}: ${this.truncateText(extUrl, 25)}${hasHeaders ? ' +Headers' : ''}`;

      case 'condition':
        const condLeftVal = config.leftValue || '?';
        const condOperator = config.operator || '==';
        const condRightVal = config.rightValue || '?';
        const condOperatorText = {
          '==': '等于', '!=': '不等于', '>': '大于', '<': '小于', '>=': '大于等于', '<=': '小于等于',
          'contains': '包含', 'not_contains': '不包含', 'starts_with': '开始于', 'ends_with': '结束于',
          'is_empty': '为空', 'is_not_empty': '不为空'
        }[condOperator] || condOperator;
        return `${this.truncateText(condLeftVal, 10)} ${condOperatorText} ${this.truncateText(condRightVal, 10)}`;

      case 'closePage':
        return `关闭页面: ${config.pageVariable || '当前页面'}`;

      case 'enter':
        return `按回车键: ${this.truncateText(config.selector || '当前焦点元素', 30)}`;

      case 'log':
        const logMessage = config.message || '空消息';
        const logLevel = config.level || 'info';
        const varCount = config.variables ? config.variables.length : 0;
        const levelText = { info: '信息', warn: '警告', error: '错误', debug: '调试' }[logLevel] || '信息';
        return `${levelText}日志: ${this.truncateText(logMessage, 25)}${varCount > 0 ? ` (+${varCount}个变量)` : ''}`;




      case 'dingding':
        const dingMessage = config.message || '未设置';
        const msgType = config.msgtype === 'markdown' ? 'MD' : '文本';
        const atInfo = config.atAll ? '@所有人' :
          (config.atMobiles && config.atMobiles.length > 0 ? `@${config.atMobiles.length}人` : '');
        return `钉钉通知(${msgType}): ${this.truncateText(dingMessage, 25)} ${atInfo}`;

      case 'returnToPage':
        if (config.targetStep) {
          // 找到目标步骤
          const targetStep = this.workflow.steps.find(s => s.id === config.targetStep);
          if (targetStep) {
            const stepName = this.cleanStepName(targetStep.name) || '未命名步骤';
            const stepIndex = this.workflow.steps.indexOf(targetStep) + 1;
            return `返回到步骤${stepIndex}: ${this.truncateText(stepName, 20)}`;
          }
        }
        return '返回到指定页面';

      case 'terminateWorkflow':
        const reasonText = {
          'manual': '手动终止',
          'error': '错误终止',
          'condition': '条件终止',
          'timeout': '超时终止'
        }[config.reason] || '终止流程';
        const message = config.message || '工作流已终止';
        return `${reasonText}: ${this.truncateText(message, 25)}`;

      default:
        return '未配置';
    }
  }

  // 截断文本并添加省略号
  truncateText(text, maxLength) {
    if (!text) return '未设置';
    if (text.length <= maxLength) return text;
    return text.substring(0, maxLength) + '...';
  }

  async executeWorkflow() {
    if (this.workflow.steps.length === 0) {
      await this.showAlert('请先配置工作流步骤');
      return;
    }

    // 检查工作流中实际使用的全局变量（包括所有子流程）
    console.log('🔍 [DEBUG] 开始检测全局变量使用情况...');
    const usedGlobalVars = await this.getUsedGlobalVarsAsync();
    if (Object.keys(usedGlobalVars).length > 0) {
      console.log('🔍 [DEBUG] 发现使用的全局变量:', Object.keys(usedGlobalVars));
      const confirmed = await this.showGlobalVarsConfirmation(usedGlobalVars);
      if (!confirmed) {
        return; // 用户取消执行
      }
    } else {
      console.log('🔍 [DEBUG] 未发现全局变量使用');
    }

    try {
      this.runBtn.disabled = true;
      this.runBtn.textContent = '执行中...';

      // 清空之前的日志并显示日志窗口
      this.clearLogs();
      this.showLogsPanel();
      this.updateLogStatus('执行中...');

      // 显示开始执行日志
      this.addLogEntry('info', 'Starting workflow execution', {
        stepCount: this.workflow.steps.length
      });

      // 设置实时日志监听器
      this.setupRealtimeLogListener();

      const response = await chrome.runtime.sendMessage({
        action: 'executeWorkflow',
        workflow: this.workflow
      });

      if (response.success) {
        this.addLogEntry('success', 'Workflow execution completed successfully', {
          duration: response.duration || 'unknown'
        });
        this.updateLogStatus('执行完成');
        this.showExecutionStatus('工作流执行完成', 'success');
      } else {
        this.addLogEntry('error', 'Workflow execution failed: ' + response.error);
        this.updateLogStatus('执行失败');
        this.showExecutionStatus('工作流执行失败: ' + response.error, 'error');

        // 错误情况下保持展开状态，方便查看错误信息
      }

      // 显示详细日志（如果还有遗漏的）
      if (response.logs) {
        response.logs.forEach(log => {
          this.addLogEntry(log.level.toLowerCase(), log.message, log.data);
        });
      }
    } catch (error) {
      this.addLogEntry('error', 'Execution failed: ' + error.message);
      this.showExecutionStatus('执行失败: ' + error.message, 'error');
    } finally {
      this.runBtn.disabled = false;
      this.runBtn.textContent = '执行工作流';
      // 清理实时日志监听器
      this.cleanupRealtimeLogListener();
    }
  }

  setupRealtimeLogListener() {
    // 先清理旧的监听器，防止重复添加
    this.cleanupRealtimeLogListener();

    // 监听来自background script的实时日志消息
    this.realtimeLogListener = (message) => {
      if (message.action === 'realtimeLog') {
        this.addLogEntry(
          message.level.toLowerCase(),
          message.message,
          message.data
        );
      }
    };

    chrome.runtime.onMessage.addListener(this.realtimeLogListener);
  }

  cleanupRealtimeLogListener() {
    if (this.realtimeLogListener) {
      chrome.runtime.onMessage.removeListener(this.realtimeLogListener);
      this.realtimeLogListener = null;
    }
  }

  clearLogs() {
    this.logsContent.innerHTML = '';
  }

  addLogEntry(level, message, data = null) {
    // 移除占位符
    const placeholder = this.logsContent.querySelector('.log-placeholder');
    if (placeholder) {
      placeholder.remove();
    }

    const logEntry = document.createElement('div');
    logEntry.className = `log-entry ${level}`;

    // Linux标准日志格式: [时间戳] [级别] 消息
    const now = new Date();
    const timestamp = now.toISOString().replace('T', ' ').substring(0, 19);
    const levelTag = level.toUpperCase().padEnd(5);

    // 构建主日志行
    let logLine = `[${timestamp}] [${levelTag}] ${message}`;

    // 如果有额外数据，添加到同一行（简化显示）
    if (data && typeof data === 'object') {
      const displayData = { ...data };
      delete displayData.timestamp; // 移除重复的时间戳

      if (Object.keys(displayData).length > 0) {
        // 显示关键信息
        const keyInfo = [];
        if (displayData.stepCount) keyInfo.push(`steps=${displayData.stepCount}`);
        if (displayData.duration) keyInfo.push(`duration=${displayData.duration}`);
        if (displayData.selector) keyInfo.push(`selector="${displayData.selector}"`);
        if (displayData.url) keyInfo.push(`url="${displayData.url}"`);
        if (displayData.time) keyInfo.push(`time=${displayData.time}ms`);
        if (displayData.status) keyInfo.push(`status=${displayData.status}`);

        // 处理API返回数据或其他复杂对象
        if (displayData.response || displayData.result || displayData.data) {
          const responseData = displayData.response || displayData.result || displayData.data;
          try {
            const responseStr = typeof responseData === 'string' ? responseData : JSON.stringify(responseData, null, 2);
            // 如果数据太长，截断显示
            if (responseStr.length > 200) {
              keyInfo.push(`data=${responseStr.substring(0, 200)}...`);
            } else {
              keyInfo.push(`data=${responseStr}`);
            }
          } catch (e) {
            keyInfo.push(`data=[object]`);
          }
        }

        if (keyInfo.length > 0) {
          logLine += ` [${keyInfo.join(', ')}]`;
        } else {
          // 如果没有特定字段，显示完整对象（截断）
          try {
            const fullDataStr = JSON.stringify(displayData, null, 2);
            if (fullDataStr.length > 300) {
              logLine += ` [${fullDataStr.substring(0, 300)}...]`;
            } else {
              logLine += ` [${fullDataStr}]`;
            }
          } catch (e) {
            logLine += ` [object data]`;
          }
        }
      }
    } else if (data && typeof data === 'string') {
      logLine += ` [${data}]`;
    }

    logEntry.textContent = logLine;
    this.logsContent.appendChild(logEntry);

    // 自动滚动到底部
    this.logsContent.scrollTop = this.logsContent.scrollHeight;
  }

  showExecutionStatus(message, type = 'info') {
    // 创建或更新状态显示区域
    let statusDiv = document.getElementById('executionStatus');
    if (!statusDiv) {
      statusDiv = document.createElement('div');
      statusDiv.id = 'executionStatus';
      statusDiv.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        padding: 10px 15px;
        border-radius: 4px;
        color: white;
        font-size: 14px;
        z-index: 1001;
        max-width: 300px;
      `;
      document.body.appendChild(statusDiv);
    }

    // 设置样式和内容
    statusDiv.textContent = message;
    switch (type) {
      case 'success':
        statusDiv.style.backgroundColor = '#52c41a';
        break;
      case 'error':
        statusDiv.style.backgroundColor = '#ff4d4f';
        break;
      default:
        statusDiv.style.backgroundColor = '#1890ff';
    }

    // 自动隐藏
    if (type !== 'info') {
      setTimeout(() => {
        if (statusDiv.parentNode) {
          statusDiv.parentNode.removeChild(statusDiv);
        }
      }, 5000);
    }
  }



  async clearCanvas() {
    const confirmed = await this.showConfirm('确定要清空画布吗？这将删除所有步骤和连接。');
    if (confirmed) {
      this.canvas.innerHTML = '';
      this.workflow.steps = [];
      this.connections = [];
      this.stepCounter = 0;
      this.selectedStep = null;
      this.isConnecting = false;
      this.connectionStart = null;

      // 重置连接按钮状态
      const connectBtn = document.getElementById('connectBtn');
      if (connectBtn) {
        connectBtn.textContent = '连接模式';
        connectBtn.style.color = '#333';
        connectBtn.style.fontWeight = 'normal';
      }

      this.canvas.style.cursor = '';
      this.updateJsonDisplay();

      // 显示清空成功提示
      this.showExecutionStatus('画布已清空', 'success');
    }
  }

  async loadWorkflowList() {
    // 这个方法现在主要用于工作流模态框
    return this.workflowDB.getWorkflows();
  }

  async renderWorkflowsModal() {
    try {
      const workflows = await this.workflowDB.getWorkflows();
      const container = document.getElementById('modalWorkflowsList');

      if (!container) return;

      container.innerHTML = '';

      if (workflows.length === 0) {
        container.innerHTML = `
          <div style="text-align: center; padding: 60px 20px; color: #666;">
            <div style="font-size: 48px; margin-bottom: 16px;">📋</div>
            <h3 style="margin: 0 0 8px 0; color: #333;">暂无保存的工作流</h3>
            <p style="margin: 0; font-size: 14px;">您可以在配置完工作流后点击"保存工作流"来保存</p>
          </div>
        `;
        return;
      }

      // 创建表格
      const table = document.createElement('table');
      table.className = 'vars-table';
      table.style.cssText = `
        width: 100%;
        border-collapse: collapse;
        font-size: 14px;
        background: white;
      `;

      // 创建表头
      const thead = document.createElement('thead');
      thead.innerHTML = `
        <tr style="background: #fafafa; border-bottom: 2px solid #e8e8e8;">
          <th style="padding: 12px; text-align: left; font-weight: 600; color: #333; width: 30%;">工作流名称</th>
          <th style="padding: 12px; text-align: left; font-weight: 600; color: #333; width: 20%;">创建时间</th>
          <th style="padding: 12px; text-align: left; font-weight: 600; color: #333; width: 15%;">步骤数</th>
          <th style="padding: 12px; text-align: center; font-weight: 600; color: #333; width: 35%;">操作</th>
        </tr>
      `;

      // 创建表体
      const tbody = document.createElement('tbody');

      // 按创建时间倒序排列
      workflows.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

      workflows.forEach((workflow, index) => {
        const row = document.createElement('tr');
        row.style.cssText = `
          border-bottom: 1px solid #f0f0f0;
          transition: background-color 0.2s;
        `;

        // 悬停效果
        row.addEventListener('mouseenter', () => {
          row.style.backgroundColor = '#f8f9fa';
        });
        row.addEventListener('mouseleave', () => {
          row.style.backgroundColor = 'transparent';
        });

        // 工作流名称
        const nameCell = document.createElement('td');
        nameCell.style.cssText = 'padding: 12px; font-weight: 500; color: #333;';
        nameCell.textContent = workflow.name;

        // 创建时间
        const dateCell = document.createElement('td');
        dateCell.style.cssText = 'padding: 12px; color: #666; font-size: 13px;';
        const date = new Date(workflow.createdAt);
        dateCell.textContent = date.toLocaleDateString() + ' ' + date.toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'});

        // 步骤数
        const stepsCell = document.createElement('td');
        stepsCell.style.cssText = 'padding: 12px; color: #666; text-align: center;';
        const stepCount = workflow.data?.steps?.length || 0;
        stepsCell.innerHTML = `<span style="background: #e6f7ff; color: #1890ff; padding: 2px 8px; border-radius: 12px; font-size: 12px;">${stepCount} 步</span>`;

        // 操作按钮
        const actionsCell = document.createElement('td');
        actionsCell.style.cssText = 'padding: 12px; text-align: center;';

        const actionsDiv = document.createElement('div');
        actionsDiv.style.cssText = 'display: flex; gap: 8px; justify-content: center;';

        // 加载按钮
        const loadBtn = document.createElement('button');
        loadBtn.className = 'var-btn var-primary-btn';
        loadBtn.textContent = '加载';
        loadBtn.style.cssText = `
          padding: 4px 12px;
          font-size: 12px;
          border: none;
          border-radius: 4px;
          cursor: pointer;
          background: #1890ff;
          color: white;
          transition: all 0.2s;
        `;
        loadBtn.addEventListener('mouseenter', () => {
          loadBtn.style.backgroundColor = '#40a9ff';
        });
        loadBtn.addEventListener('mouseleave', () => {
          loadBtn.style.backgroundColor = '#1890ff';
        });
        loadBtn.addEventListener('click', async (e) => {
          e.stopPropagation();
          await this.loadSavedWorkflow(workflow);
          // 关闭模态框
          const modalOverlay = document.querySelector('.modal-overlay');
          if (modalOverlay) {
            modalOverlay.remove();
          }
        });

        // 导出按钮
        const exportBtn = document.createElement('button');
        exportBtn.className = 'var-btn var-secondary-btn';
        exportBtn.textContent = '导出';
        exportBtn.style.cssText = `
          padding: 4px 12px;
          font-size: 12px;
          border: 1px solid #d9d9d9;
          border-radius: 4px;
          cursor: pointer;
          background: white;
          color: #666;
          transition: all 0.2s;
        `;
        exportBtn.addEventListener('mouseenter', () => {
          exportBtn.style.borderColor = '#1890ff';
          exportBtn.style.color = '#1890ff';
        });
        exportBtn.addEventListener('mouseleave', () => {
          exportBtn.style.borderColor = '#d9d9d9';
          exportBtn.style.color = '#666';
        });
        exportBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.exportWorkflow(workflow);
        });

        // 删除按钮
        const deleteBtn = document.createElement('button');
        deleteBtn.className = 'var-btn var-delete-btn';
        deleteBtn.textContent = '删除';
        deleteBtn.style.cssText = `
          padding: 4px 12px;
          font-size: 12px;
          border: 1px solid #ff4d4f;
          border-radius: 4px;
          cursor: pointer;
          background: white;
          color: #ff4d4f;
          transition: all 0.2s;
        `;
        deleteBtn.addEventListener('mouseenter', () => {
          deleteBtn.style.backgroundColor = '#ff4d4f';
          deleteBtn.style.color = 'white';
        });
        deleteBtn.addEventListener('mouseleave', () => {
          deleteBtn.style.backgroundColor = 'white';
          deleteBtn.style.color = '#ff4d4f';
        });
        deleteBtn.addEventListener('click', (e) => {
          e.stopPropagation();
          this.deleteSavedWorkflowFromModal(workflow.id);
        });

        actionsDiv.appendChild(loadBtn);
        actionsDiv.appendChild(exportBtn);
        actionsDiv.appendChild(deleteBtn);
        actionsCell.appendChild(actionsDiv);

        row.appendChild(nameCell);
        row.appendChild(dateCell);
        row.appendChild(stepsCell);
        row.appendChild(actionsCell);

        tbody.appendChild(row);
      });

      table.appendChild(thead);
      table.appendChild(tbody);
      container.appendChild(table);

    } catch (error) {
      console.error('渲染工作流列表失败:', error);
      const container = document.getElementById('modalWorkflowsList');
      if (container) {
        container.innerHTML = `
          <div style="text-align: center; padding: 60px 20px; color: #ff4d4f;">
            <div style="font-size: 48px; margin-bottom: 16px;">❌</div>
            <h3 style="margin: 0 0 8px 0;">加载工作流列表失败</h3>
            <p style="margin: 0; font-size: 14px; color: #666;">请刷新页面后重试</p>
          </div>
        `;
      }
    }
  }

  async loadSavedWorkflow(savedWorkflow) {
    const confirmed = await this.showConfirm('加载工作流将清空当前画布，确定继续吗？');
    if (confirmed) {
      // 清空当前画布（但不清空全局变量）
      this.canvas.innerHTML = '';
      this.workflow.steps = [];
      this.connections = [];
      this.stepCounter = 0;
      this.selectedStep = null;
      this.isConnecting = false;
      this.connectionStart = null;

      // 重置连接按钮状态
      const connectBtn = document.getElementById('connectBtn');
      if (connectBtn) {
        connectBtn.textContent = '连接模式';
        connectBtn.style.color = '#333';
        connectBtn.style.fontWeight = 'normal';
      }
      this.canvas.style.cursor = '';

      // 加载工作流数据（保持当前的全局变量不变）
      this.workflow.name = savedWorkflow.data.name;
      this.workflow.steps = savedWorkflow.data.steps || [];
      this.connections = savedWorkflow.data.connections || [];

      // 保持当前的全局变量不变，不从工作流中加载
      // this.workflow.globalVars 保持当前值

      // 重新渲染界面
      this.renderWorkflow();
      this.updateJsonDisplay();

      this.showExecutionStatus('工作流已加载', 'success');
    }
  }

  exportWorkflow(savedWorkflow) {
    // 创建导出数据，排除全局变量
    const exportData = {
      name: savedWorkflow.data.name,
      steps: savedWorkflow.data.steps,
      connections: savedWorkflow.data.connections
      // 不导出 globalVars
    };

    const workflowJson = JSON.stringify(exportData, null, 2);
    const blob = new Blob([workflowJson], { type: 'application/json' });
    const url = URL.createObjectURL(blob);

    const a = document.createElement('a');
    a.href = url;
    a.download = `${savedWorkflow.name}.json`;
    a.click();

    URL.revokeObjectURL(url);
    this.showExecutionStatus('工作流已导出', 'success');
  }

  async deleteSavedWorkflow(workflowId) {
    const confirmed = await this.showConfirm('确定要删除这个工作流吗？');
    if (confirmed) {
      try {
        await this.workflowDB.deleteWorkflow(workflowId);
        this.loadWorkflowList();
        this.showExecutionStatus('工作流已删除', 'success');
      } catch (error) {
        console.error('删除工作流失败:', error);
        this.showExecutionStatus('删除失败: ' + error.message, 'error');
      }
    }
  }
}



// 初始化配置页面
const workflowConfig = new WorkflowConfig();
