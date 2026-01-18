// Side Panel Logic

const elements = {
    openTabsList: document.getElementById('open-tabs-list'),
    frozenList: document.getElementById('frozen-list'),
    refreshBtn: document.getElementById('refresh-btn'),
    aiOrganizeBtn: document.getElementById('ai-organize-btn'),
    modal: document.getElementById('modal'),
    workspaceNameInput: document.getElementById('workspace-name-input'),
    modalSave: document.getElementById('modal-save'),
    modalCancel: document.getElementById('modal-cancel'),
    // New Elements
    addGroupBtn: document.getElementById('add-group-btn'),
    manageRulesBtn: document.getElementById('manage-rules-btn'),
    rulesArea: document.getElementById('rules-area'),
    newCatName: document.getElementById('new-cat-name'),
    newCatKeys: document.getElementById('new-cat-keys'),
    saveRuleBtn: document.getElementById('save-rule-btn'),
    customRulesList: document.getElementById('custom-rules-list')
};

// "Smart" Heuristics Dictionary
const CATEGORIES = {
    'Coding': ['github', 'stackoverflow', 'dev.to', 'localhost', 'docs', 'api', 'css', 'js', 'python'],
    'Work': ['jira', 'slack', 'notion', 'linear', 'zoom', 'teams', 'office', 'salesforce'],
    'Social': ['twitter', 'x.com', 'instagram', 'facebook', 'linkedin', 'reddit', 'tiktok'],
    'Video': ['youtube', 'twitch', 'vimeo', 'netflix', 'hulu'],
    'Shopping': ['amazon', 'ebay', 'shopify', 'store', 'cart', 'checkout'],
    'Email': ['gmail', 'outlook', 'protonmail']
};

let currentFrozen = [];

// Init
async function init() {
    await loadFrozenWorkspaces();
    await loadCustomRules();
    await refreshOpenTabs();
}

// ----------------------
// Open Tabs Management
// ----------------------

async function refreshOpenTabs() {
    elements.openTabsList.innerHTML = '<div class="spinner"></div>';
    const tabs = await chrome.tabs.query({ currentWindow: true });

    elements.openTabsList.innerHTML = '';

    const groups = await chrome.tabGroups.query({ windowId: chrome.windows.WINDOW_ID_CURRENT });

    if (groups.length > 0) {
        for (const group of groups) {
            const groupTabs = tabs.filter(t => t.groupId === group.id);
            renderWorkspaceCard(group.title || "Untitled Group", groupTabs, false, group.id);
        }
    }

    const ungroupedTabs = tabs.filter(t => t.groupId === chrome.tabGroups.TAB_GROUP_ID_NONE);
    if (ungroupedTabs.length > 0) {
        renderWorkspaceCard("Unsorted Tabs", ungroupedTabs, false, null);
    }
}

function renderWorkspaceCard(title, tabs, isFrozen, id) {
    const card = document.createElement('div');
    card.className = 'workspace-card';

    const favicons = tabs.slice(0, 7).map(t => {
        const url = t.favIconUrl || 'data:image/svg+xml,<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="gray"><circle cx="12" cy="12" r="10"/></svg>';
        return `<div class="tab-dot" style="background-image: url('${url}')"></div>`;
    }).join('');

    const count = tabs.length;
    const icon = isFrozen ? '❄️' : '📂';

    let actions = '';
    if (isFrozen) {
        actions = `
      <button class="card-btn open" title="Restore">⚡ Restore</button>
      <button class="card-btn delete" title="Delete">🗑️</button>
    `;
    } else {
        actions = `
      <button class="card-btn freeze" title="Deep Freeze (Save & Close)">❄️ Freeze</button>
    `;
    }

    card.innerHTML = `
    <div class="card-header">
      <span class="folder-icon">${icon}</span>
      <span class="workspace-title">${title} <span style="opacity:0.5; font-size:12px">(${count})</span></span>
      <div class="card-actions">
        ${actions}
      </div>
    </div>
    <div class="tab-preview">
      ${favicons}
      ${count > 7 ? '<span style="font-size:12px; opacity:0.5">+' + (count - 7) + '</span>' : ''}
    </div>
  `;

    if (isFrozen) {
        card.querySelector('.open').addEventListener('click', () => thawWorkspace(id));
        card.querySelector('.delete').addEventListener('click', () => deleteFrozen(id));
    } else {
        if (card.querySelector('.freeze')) {
            card.querySelector('.freeze').addEventListener('click', () => freezeWorkspace(id));
        }
    }

    const container = isFrozen ? elements.frozenList : elements.openTabsList;
    container.appendChild(card);
}

// ----------------------
// Manual Creation Logic
// ----------------------

function openCreateModal() {
    elements.modal.classList.remove('hidden');
    elements.workspaceNameInput.focus();
}

function closeCreateModal() {
    elements.modal.classList.add('hidden');
    elements.workspaceNameInput.value = '';
}

async function handleCreateGroup() {
    const name = elements.workspaceNameInput.value.trim();
    if (!name) return;

    const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (activeTab) {
        const groupId = await chrome.tabs.group({ tabIds: [activeTab.id] });
        await chrome.tabGroups.update(groupId, { title: name });
        refreshOpenTabs();
    }
    closeCreateModal();
}

// ----------------------
// Custom Rules Logic
// ----------------------

async function loadCustomRules() {
    const res = await chrome.storage.local.get('customRules');
    if (res.customRules) {
        Object.assign(CATEGORIES, res.customRules);
        renderCustomRules(res.customRules);
    }
}

async function addCustomRule() {
    const name = elements.newCatName.value.trim();
    const keys = elements.newCatKeys.value.split(',').map(k => k.trim()).filter(k => k);

    if (!name || keys.length === 0) return;

    // Update memory
    CATEGORIES[name] = keys;

    // Update storage
    const res = await chrome.storage.local.get('customRules');
    const rules = res.customRules || {};
    rules[name] = keys;
    await chrome.storage.local.set({ customRules: rules });

    renderCustomRules(rules);
    elements.newCatName.value = '';
    elements.newCatKeys.value = '';
}

function renderCustomRules(rules) {
    elements.customRulesList.innerHTML = '';
    for (const [name, keys] of Object.entries(rules)) {
        const tag = document.createElement('span');
        tag.style.cssText = 'background: rgba(255,255,255,0.1); padding: 2px 6px; border-radius:4px; font-size:10px; color: var(--text-w);';
        tag.textContent = `${name}: ${keys.length} keys`;
        elements.customRulesList.appendChild(tag);
    }
}

function toggleRules() {
    elements.rulesArea.classList.toggle('hidden');
}

// ----------------------
// AI Organization
// ----------------------

async function smartGroupTabs() {
    const btn = elements.aiOrganizeBtn;
    btn.innerHTML = '<span class="spinner-small"></span> Thinking...';
    btn.disabled = true;

    await new Promise(r => setTimeout(r, 800));

    const tabs = await chrome.tabs.query({ currentWindow: true, groupId: chrome.tabGroups.TAB_GROUP_ID_NONE });

    const assignments = {};

    tabs.forEach(tab => {
        let assigned = false;
        const url = tab.url.toLowerCase();

        for (const [cat, keywords] of Object.entries(CATEGORIES)) {
            if (keywords.some(k => url.includes(k.toLowerCase()))) {
                if (!assignments[cat]) assignments[cat] = [];
                assignments[cat].push(tab.id);
                assigned = true;
                break;
            }
        }

        if (!assigned) {
            if (!assignments['General']) assignments['General'] = [];
            assignments['General'].push(tab.id);
        }
    });

    for (const [cat, tabIds] of Object.entries(assignments)) {
        if (tabIds.length > 0) {
            const groupId = await chrome.tabs.group({ tabIds });
            await chrome.tabGroups.update(groupId, { title: cat });
        }
    }

    btn.innerHTML = '<span class="sparkle">✨</span> Auto-Group';
    btn.disabled = false;
    refreshOpenTabs();
}

// ----------------------
// Deep Freeze Logic
// ----------------------

async function freezeWorkspace(groupId) {
    if (!groupId || groupId === chrome.tabGroups.TAB_GROUP_ID_NONE) return;

    const group = await chrome.tabGroups.get(groupId);
    const tabs = await chrome.tabs.query({ groupId });

    const workspaceData = {
        title: group.title,
        color: group.color,
        timestamp: Date.now(),
        tabs: tabs.map(t => ({ url: t.url, title: t.title, favIconUrl: t.favIconUrl }))
    };

    currentFrozen.push(workspaceData);
    await saveFrozenWorkspaces();
    await chrome.tabs.remove(tabs.map(t => t.id));

    refreshOpenTabs();
    renderFrozenList();
}

async function thawWorkspace(index) {
    const workspace = currentFrozen[index];
    if (!workspace) return;

    const tabIds = [];
    for (const t of workspace.tabs) {
        const tab = await chrome.tabs.create({ url: t.url, active: false });
        tabIds.push(tab.id);
    }

    const groupId = await chrome.tabs.group({ tabIds });
    await chrome.tabGroups.update(groupId, {
        title: workspace.title || "Restored",
        color: workspace.color || "blue"
    });

    currentFrozen.splice(index, 1);
    await saveFrozenWorkspaces();

    refreshOpenTabs();
    renderFrozenList();
}

async function deleteFrozen(index) {
    if (confirm("Delete this workspace forever?")) {
        currentFrozen.splice(index, 1);
        await saveFrozenWorkspaces();
        renderFrozenList();
    }
}

async function loadFrozenWorkspaces() {
    const result = await chrome.storage.local.get("frozenWorkspaces");
    if (result.frozenWorkspaces) {
        currentFrozen = result.frozenWorkspaces;
    }
    renderFrozenList();
}

async function saveFrozenWorkspaces() {
    await chrome.storage.local.set({ frozenWorkspaces: currentFrozen });
}

function renderFrozenList() {
    elements.frozenList.innerHTML = '';
    currentFrozen.forEach((ws, idx) => {
        renderWorkspaceCard(ws.title, ws.tabs, true, idx);
    });
}

// ----------------------
// Listeners
// ----------------------

elements.refreshBtn.addEventListener('click', refreshOpenTabs);
elements.aiOrganizeBtn.addEventListener('click', smartGroupTabs);

// Modal
elements.addGroupBtn.addEventListener('click', openCreateModal);
elements.modalCancel.addEventListener('click', closeCreateModal);
elements.modalSave.addEventListener('click', handleCreateGroup);

// Rules
elements.manageRulesBtn.addEventListener('click', toggleRules);
elements.saveRuleBtn.addEventListener('click', addCustomRule);

// Auto-refresh hooks
chrome.tabs.onUpdated.addListener(refreshOpenTabs);
chrome.tabs.onRemoved.addListener(refreshOpenTabs);
chrome.tabGroups.onUpdated.addListener(refreshOpenTabs);

// Start
init();
