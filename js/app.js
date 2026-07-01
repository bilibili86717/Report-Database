/**
 * 三方检验报告查询系统 - 主应用逻辑
 * 以报告（文件编号）为单位展示，包含多个试验项目
 */

const state = {
    data: null,
    filteredReports: [],
    currentPage: 1,
    pageSize: 12,
    sortField: 'id',
    sortOrder: 'asc',
    viewMode: 'card',
    filterCollapsed: false,
    filters: {
        search: '',
        productStructures: [],
        sampleNames: [],
        testItems: [],
        testCategories: [],
        fileNumbers: [],
        expiryStart: '',
        expiryEnd: '',
        expired: false,
        expiring: false
    }
};

const elements = {};

document.addEventListener('DOMContentLoaded', init);

function init() {
    getElements();
    bindEvents();
    loadData();
    registerServiceWorker();
    handleInstallPrompt();
    monitorNetworkStatus();
}

function getElements() {
    elements.searchInput = document.getElementById('searchInput');
    elements.btnClear = document.getElementById('btnClear');
    elements.filterExpiryStart = document.getElementById('filterExpiryStart');
    elements.filterExpiryEnd = document.getElementById('filterExpiryEnd');
    elements.btnExpired = document.getElementById('btnExpired');
    elements.btnExpiring = document.getElementById('btnExpiring');
    elements.pageSize = document.getElementById('pageSize');
    elements.btnExport = document.getElementById('btnExport');
    elements.cardGrid = document.getElementById('cardGrid');
    elements.tableView = document.getElementById('tableView');
    elements.tableBody = document.getElementById('tableBody');
    elements.pagination = document.getElementById('pagination');
    elements.resultCount = document.getElementById('resultCount');
    elements.detailModal = document.getElementById('detailModal');
    elements.detailContent = document.getElementById('detailContent');
    elements.detailTitle = document.getElementById('detailTitle');
    elements.btnCloseModal = document.getElementById('btnCloseModal');
    elements.loading = document.getElementById('loading');
    elements.offlineBanner = document.getElementById('offlineBanner');
    elements.statsPanel = document.getElementById('statsPanel');
    elements.btnStats = document.getElementById('btnStats');
    elements.btnCloseStats = document.getElementById('btnCloseStats');
    elements.dataVersion = document.getElementById('dataVersion');
    elements.statTotal = document.getElementById('statTotal');
    elements.statProducts = document.getElementById('statProducts');
    elements.statSamples = document.getElementById('statSamples');
    elements.statTests = document.getElementById('statTests');
    elements.statTestItems = document.getElementById('statTestItems');
    elements.statExpired = document.getElementById('statExpired');
    elements.statExpiring = document.getElementById('statExpiring');
    elements.btnInstall = document.getElementById('btnInstall');
    elements.btnViewCard = document.getElementById('btnViewCard');
    elements.btnViewTable = document.getElementById('btnViewTable');
    elements.filterHeader = document.getElementById('filterHeader');
    elements.filterBody = document.getElementById('filterBody');
    elements.filterSection = document.querySelector('.filter-section');
    elements.filterCount = document.getElementById('filterCount');
    elements.chipProductStructure = document.getElementById('chipProductStructure');
    elements.chipSampleName = document.getElementById('chipSampleName');
    elements.chipTestItem = document.getElementById('chipTestItem');
    elements.chipTestCategory = document.getElementById('chipTestCategory');
    elements.chipFileNumber = document.getElementById('chipFileNumber');
    elements.searchTestItem = document.getElementById('searchTestItem');
    elements.searchFileNumber = document.getElementById('searchFileNumber');
}

function bindEvents() {
    elements.searchInput.addEventListener('input', debounce(handleSearch, 300));
    elements.btnClear.addEventListener('click', clearFilters);
    elements.filterExpiryStart.addEventListener('change', handleFilterChange);
    elements.filterExpiryEnd.addEventListener('change', handleFilterChange);
    elements.btnExpired.addEventListener('click', toggleQuickFilter('expired'));
    elements.btnExpiring.addEventListener('click', toggleQuickFilter('expiring'));
    elements.pageSize.addEventListener('change', handlePageSizeChange);
    elements.btnExport.addEventListener('click', exportToExcel);

    document.querySelectorAll('.sortable').forEach(th => {
        th.addEventListener('click', () => handleSort(th.dataset.sort));
    });

    elements.btnCloseModal.addEventListener('click', closeModal);
    elements.detailModal.addEventListener('click', (e) => {
        if (e.target === elements.detailModal) closeModal();
    });

    elements.btnStats.addEventListener('click', toggleStatsPanel);
    elements.btnCloseStats.addEventListener('click', () => {
        elements.statsPanel.style.display = 'none';
    });

    elements.btnInstall.addEventListener('click', installPWA);
    elements.btnViewCard.addEventListener('click', () => switchView('card'));
    elements.btnViewTable.addEventListener('click', () => switchView('table'));
    elements.filterHeader.addEventListener('click', toggleFilter);

    document.querySelectorAll('.filter-group-header').forEach(header => {
        header.addEventListener('click', (e) => {
            if (e.target.closest('.chip-clear-btn')) return;
            const targetId = header.dataset.target;
            toggleChipGroup(targetId);
        });
    });

    if (elements.searchTestItem) {
        elements.searchTestItem.addEventListener('input', debounce(() => filterChips('testItem'), 200));
    }
    if (elements.searchFileNumber) {
        elements.searchFileNumber.addEventListener('input', debounce(() => filterChips('fileNumber'), 200));
    }
}

function loadData() {
    showLoading(true);
    try {
        if (window.REPORT_DATA) {
            state.data = window.REPORT_DATA;
        } else {
            fetch('data/data.json').then(r => r.json()).then(d => {
                state.data = d;
                initAfterLoad();
            }).catch(err => {
                console.error('数据加载失败:', err);
                alert('数据加载失败，请刷新页面重试');
            });
            return;
        }
        initAfterLoad();
    } catch (error) {
        console.error('数据加载错误:', error);
        alert('数据加载失败，请刷新页面重试');
    }
    showLoading(false);
}

function initAfterLoad() {
    populateFilters();
    elements.dataVersion.textContent = `v${state.data.version}`;
    updateStats();
    updateFilterCount();
    updateAllChipCounts();

    // 数量多的组默认折叠
    ['chipTestItem', 'chipTestCategory', 'chipFileNumber'].forEach(id => {
        const group = document.getElementById(id)?.closest('.filter-group');
        if (group) group.classList.add('collapsed');
    });

    applyFilters();
    showLoading(false);
}

function populateFilters() {
    const { filters } = state.data;
    populateChips(elements.chipProductStructure, filters.productStructures, 'productStructure');
    populateChips(elements.chipSampleName, filters.sampleNames, 'sampleName');
    populateChips(elements.chipTestItem, filters.testItemNames, 'testItem');
    populateChips(elements.chipTestCategory, filters.testCategories, 'testCategory');
    populateChips(elements.chipFileNumber, filters.fileNumbers, 'fileNumber');
}

function populateChips(container, options, type) {
    if (!container) return;

    container.innerHTML = options.map(option => `
        <span class="chip" data-type="${type}" data-value="${escapeHtml(option)}">${escapeHtml(option)}</span>
    `).join('');

    container.querySelectorAll('.chip').forEach(chip => {
        chip.addEventListener('click', () => toggleChip(chip, type));
    });
}

function toggleChip(chip, type) {
    const value = chip.dataset.value;
    const isActive = chip.classList.contains('active');
    const filterKey = getFilterKey(type);

    if (isActive) {
        state.filters[filterKey] = state.filters[filterKey].filter(v => v !== value);
    } else {
        state.filters[filterKey].push(value);
    }

    chip.classList.toggle('active');
    state.currentPage = 1;
    updateFilterCount();
    updateChipCount(type);
    applyFilters();
}

function getFilterKey(type) {
    const map = {
        'productStructure': 'productStructures',
        'sampleName': 'sampleNames',
        'testItem': 'testItems',
        'testCategory': 'testCategories',
        'fileNumber': 'fileNumbers'
    };
    return map[type] || type;
}

function filterChips(type) {
    const searchInput = type === 'testItem' ? elements.searchTestItem : elements.searchFileNumber;
    const container = type === 'testItem' ? elements.chipTestItem : elements.chipFileNumber;

    if (!searchInput || !container) return;

    const keyword = searchInput.value.toLowerCase().trim();
    container.querySelectorAll('.chip').forEach(chip => {
        const value = chip.dataset.value.toLowerCase();
        chip.style.display = value.includes(keyword) ? '' : 'none';
    });
}

function clearChipGroup(type) {
    event.stopPropagation();
    const filterKey = getFilterKey(type);
    state.filters[filterKey] = [];

    const containerId = 'chip' + type.charAt(0).toUpperCase() + type.slice(1);
    const container = document.getElementById(containerId);
    if (container) {
        container.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
    }

    state.currentPage = 1;
    updateFilterCount();
    updateChipCount(type);
    applyFilters();
}

function updateChipCount(type) {
    const filterKey = getFilterKey(type);
    const countEl = document.getElementById(type + 'Count') ||
                    document.getElementById(type.charAt(0).toLowerCase() + type.slice(1) + 'Count');
    if (countEl) {
        countEl.textContent = `已选 ${state.filters[filterKey].length}`;
    }
}

function updateAllChipCounts() {
    ['productStructure', 'sampleName', 'testItem', 'testCategory', 'fileNumber'].forEach(type => {
        updateChipCount(type);
    });
}

function toggleChipGroup(targetId) {
    const group = document.getElementById(targetId)?.closest('.filter-group');
    if (group) group.classList.toggle('collapsed');
}

function handleSearch() {
    state.filters.search = elements.searchInput.value.trim().toLowerCase();
    state.currentPage = 1;
    updateFilterCount();
    applyFilters();
}

function handleFilterChange() {
    state.filters.expiryStart = elements.filterExpiryStart.value;
    state.filters.expiryEnd = elements.filterExpiryEnd.value;
    state.currentPage = 1;
    updateFilterCount();
    applyFilters();
}

function toggleQuickFilter(filterName) {
    return function() {
        const btn = this;
        const isActive = btn.classList.contains('active');
        elements.btnExpired.classList.remove('active');
        elements.btnExpiring.classList.remove('active');
        state.filters.expired = false;
        state.filters.expiring = false;

        if (!isActive) {
            btn.classList.add('active');
            state.filters[filterName] = true;
        }
        state.currentPage = 1;
        updateFilterCount();
        applyFilters();
    };
}

function clearFilters() {
    elements.searchInput.value = '';
    elements.filterExpiryStart.value = '';
    elements.filterExpiryEnd.value = '';
    elements.btnExpired.classList.remove('active');
    elements.btnExpiring.classList.remove('active');

    if (elements.searchTestItem) elements.searchTestItem.value = '';
    if (elements.searchFileNumber) elements.searchFileNumber.value = '';

    ['chipProductStructure', 'chipSampleName', 'chipTestItem', 'chipTestCategory', 'chipFileNumber'].forEach(id => {
        const container = document.getElementById(id);
        if (container) container.querySelectorAll('.chip').forEach(c => {
            c.classList.remove('active');
            c.style.display = '';
        });
    });

    state.filters = {
        search: '',
        productStructures: [],
        sampleNames: [],
        testItems: [],
        testCategories: [],
        fileNumbers: [],
        expiryStart: '',
        expiryEnd: '',
        expired: false,
        expiring: false
    };
    state.currentPage = 1;
    updateFilterCount();
    updateAllChipCounts();
    applyFilters();
}

function toggleFilter() {
    state.filterCollapsed = !state.filterCollapsed;
    if (state.filterCollapsed) {
        elements.filterSection.classList.add('collapsed');
    } else {
        elements.filterSection.classList.remove('collapsed');
    }
}

function updateFilterCount() {
    let count = 0;
    if (state.filters.search) count++;
    count += state.filters.productStructures.length;
    count += state.filters.sampleNames.length;
    count += state.filters.testItems.length;
    count += state.filters.testCategories.length;
    count += state.filters.fileNumbers.length;
    if (state.filters.expiryStart || state.filters.expiryEnd) count++;
    if (state.filters.expired) count++;
    if (state.filters.expiring) count++;
    elements.filterCount.textContent = `${count}个筛选`;
}

function applyFilters() {
    let reports = [...state.data.reports];
    const today = new Date();
    const threeMonthsLater = new Date(today.getTime() + 90 * 24 * 60 * 60 * 1000);

    // 全文搜索
    if (state.filters.search) {
        const search = state.filters.search;
        reports = reports.filter(r => {
            const testItemsStr = r.testItems.map(t => t.name + t.data + t.standard + t.info).join(' ').toLowerCase();
            return r.productStructure.toLowerCase().includes(search) ||
                   r.sampleName.toLowerCase().includes(search) ||
                   r.fileNumber.toLowerCase().includes(search) ||
                   r.testCategory.toLowerCase().includes(search) ||
                   testItemsStr.includes(search);
        });
    }

    // 产品结构多选
    if (state.filters.productStructures.length > 0) {
        reports = reports.filter(r => state.filters.productStructures.includes(r.productStructure));
    }

    // 样品名称多选
    if (state.filters.sampleNames.length > 0) {
        reports = reports.filter(r => state.filters.sampleNames.includes(r.sampleName));
    }

    // 试验项目多选
    if (state.filters.testItems.length > 0) {
        reports = reports.filter(r =>
            r.testItems.some(t => state.filters.testItems.includes(t.name))
        );
    }

    // 项目分类多选
    if (state.filters.testCategories.length > 0) {
        reports = reports.filter(r => state.filters.testCategories.includes(r.testCategory));
    }

    // 文件编号多选
    if (state.filters.fileNumbers.length > 0) {
        reports = reports.filter(r => state.filters.fileNumbers.includes(r.fileNumber));
    }

    // 有效日期范围
    if (state.filters.expiryStart) {
        reports = reports.filter(r => r.expiryDate && r.expiryDate >= state.filters.expiryStart);
    }
    if (state.filters.expiryEnd) {
        reports = reports.filter(r => r.expiryDate && r.expiryDate <= state.filters.expiryEnd);
    }

    // 过期筛选
    if (state.filters.expired) {
        reports = reports.filter(r => r.expiryDate && new Date(r.expiryDate) < today);
    }

    // 即将过期筛选
    if (state.filters.expiring) {
        reports = reports.filter(r => {
            if (!r.expiryDate) return false;
            const expiry = new Date(r.expiryDate);
            return expiry >= today && expiry <= threeMonthsLater;
        });
    }

    // 排序
    reports.sort((a, b) => {
        let aVal = a[state.sortField];
        let bVal = b[state.sortField];
        if (!aVal) aVal = '';
        if (!bVal) bVal = '';
        if (typeof aVal === 'string') {
            aVal = aVal.toLowerCase();
            bVal = bVal.toLowerCase();
        }
        let result = aVal < bVal ? -1 : (aVal > bVal ? 1 : 0);
        return state.sortOrder === 'asc' ? result : -result;
    });

    state.filteredReports = reports;
    renderResults();
    renderPagination();
}

function handleSort(field) {
    if (state.sortField === field) {
        state.sortOrder = state.sortOrder === 'asc' ? 'desc' : 'asc';
    } else {
        state.sortField = field;
        state.sortOrder = 'asc';
    }
    document.querySelectorAll('.sortable').forEach(th => {
        th.classList.remove('asc', 'desc');
        if (th.dataset.sort === field) {
            th.classList.add(state.sortOrder);
        }
    });
    applyFilters();
}

function handlePageSizeChange() {
    state.pageSize = parseInt(elements.pageSize.value);
    state.currentPage = 1;
    renderResults();
    renderPagination();
}

function goToPage(page) {
    state.currentPage = page;
    renderResults();
    renderPagination();
}

function switchView(view) {
    state.viewMode = view;
    if (view === 'card') {
        elements.cardGrid.style.display = 'grid';
        elements.tableView.style.display = 'none';
        elements.btnViewCard.classList.add('active');
        elements.btnViewTable.classList.remove('active');
    } else {
        elements.cardGrid.style.display = 'none';
        elements.tableView.style.display = 'block';
        elements.btnViewCard.classList.remove('active');
        elements.btnViewTable.classList.add('active');
    }
    renderResults();
}

function renderResults() {
    if (state.viewMode === 'card') {
        renderCards();
    } else {
        renderTable();
    }
    elements.resultCount.textContent = state.filteredReports.length;
}

function renderCards() {
    const { filteredReports, currentPage, pageSize } = state;
    const start = (currentPage - 1) * pageSize;
    const pageReports = filteredReports.slice(start, start + pageSize);
    const today = new Date();
    const threeMonthsLater = new Date(today.getTime() + 90 * 24 * 60 * 60 * 1000);

    elements.cardGrid.innerHTML = pageReports.map(report => {
        let cardClass = '';
        let badgeText = '有效';
        if (report.expiryDate) {
            const expiry = new Date(report.expiryDate);
            if (expiry < today) {
                cardClass = 'expired';
                badgeText = '已过期';
            } else if (expiry <= threeMonthsLater) {
                cardClass = 'expiring';
                badgeText = '即将过期';
            }
        }

        const tagList = report.testItems.slice(0, 4).map(t =>
            `<span class="report-card-tag">${escapeHtml(t.name)}</span>`
        ).join('');
        const moreTags = report.testItems.length > 4 ?
            `<span class="report-card-tag">+${report.testItems.length - 4}</span>` : '';

        return `
            <div class="report-card ${cardClass}" data-id="${report.id}">
                <div class="report-card-header">
                    <div class="report-card-file">${escapeHtml(report.fileNumber)}</div>
                    <span class="report-card-badge">${badgeText}</span>
                </div>
                <div class="report-card-product" title="${escapeHtml(report.productStructure)}">
                    ${escapeHtml(report.productStructure)}
                </div>
                <div class="report-card-meta">
                    <span>${escapeHtml(report.sampleName)}</span>
                    ${report.testCategory ? `<span title="${escapeHtml(report.testCategory)}">${truncate(report.testCategory, 12)}</span>` : ''}
                </div>
                <div class="report-card-tags">${tagList}${moreTags}</div>
                <div class="report-card-footer">
                    <span>有效期至 ${report.expiryDate || '未知'}</span>
                    <span class="report-card-count">${report.testItemCount} 项试验</span>
                </div>
            </div>
        `;
    }).join('');

    elements.cardGrid.querySelectorAll('.report-card').forEach(card => {
        card.addEventListener('click', () => showDetail(parseInt(card.dataset.id)));
    });
}

function renderTable() {
    const { filteredReports, currentPage, pageSize } = state;
    const start = (currentPage - 1) * pageSize;
    const pageReports = filteredReports.slice(start, start + pageSize);
    const today = new Date();
    const threeMonthsLater = new Date(today.getTime() + 90 * 24 * 60 * 60 * 1000);

    elements.tableBody.innerHTML = pageReports.map(report => {
        let rowClass = '';
        let expiryClass = '';
        if (report.expiryDate) {
            const expiry = new Date(report.expiryDate);
            if (expiry < today) {
                rowClass = 'expired';
                expiryClass = 'expired';
            } else if (expiry <= threeMonthsLater) {
                rowClass = 'expiring';
                expiryClass = 'expiring';
            }
        }

        return `
            <tr class="${rowClass}" data-id="${report.id}">
                <td>${report.id}</td>
                <td title="${escapeHtml(report.productStructure)}">${truncate(report.productStructure, 50)}</td>
                <td>${escapeHtml(report.sampleName)}</td>
                <td class="file-number">${escapeHtml(report.fileNumber)}</td>
                <td>${report.testItemCount}</td>
                <td>${report.issueDate || '-'}</td>
                <td class="expiry-cell ${expiryClass}">${report.expiryDate || '-'}</td>
                <td title="${escapeHtml(report.testCategory)}">${truncate(report.testCategory, 20)}</td>
            </tr>
        `;
    }).join('');

    elements.tableBody.querySelectorAll('tr').forEach(tr => {
        tr.addEventListener('click', () => showDetail(parseInt(tr.dataset.id)));
    });
}

function renderPagination() {
    const { filteredReports, currentPage, pageSize } = state;
    const totalPages = Math.ceil(filteredReports.length / pageSize);
    if (totalPages <= 1) {
        elements.pagination.innerHTML = '';
        return;
    }

    let html = `<button ${currentPage === 1 ? 'disabled' : ''} onclick="goToPage(${currentPage - 1})">上一页</button>`;
    const maxVisible = 5;
    let start = Math.max(1, currentPage - Math.floor(maxVisible / 2));
    let end = Math.min(totalPages, start + maxVisible - 1);
    if (end - start < maxVisible - 1) start = Math.max(1, end - maxVisible + 1);

    if (start > 1) {
        html += `<button onclick="goToPage(1)">1</button>`;
        if (start > 2) html += `<span class="pagination-info">...</span>`;
    }

    for (let i = start; i <= end; i++) {
        html += `<button class="${i === currentPage ? 'active' : ''}" onclick="goToPage(${i})">${i}</button>`;
    }

    if (end < totalPages) {
        if (end < totalPages - 1) html += `<span class="pagination-info">...</span>`;
        html += `<button onclick="goToPage(${totalPages})">${totalPages}</button>`;
    }

    html += `<button ${currentPage === totalPages ? 'disabled' : ''} onclick="goToPage(${currentPage + 1})">下一页</button>`;
    elements.pagination.innerHTML = html;
}

function showDetail(id) {
    const report = state.data.reports.find(r => r.id === id);
    if (!report) return;

    const today = new Date();
    const expiry = report.expiryDate ? new Date(report.expiryDate) : null;
    const isExpired = expiry && expiry < today;
    const isExpiring = expiry && expiry >= today && expiry <= new Date(today.getTime() + 90 * 24 * 60 * 60 * 1000);

    let expiryClass = '';
    let expiryStatus = '';
    if (isExpired) {
        expiryClass = 'expired';
        expiryStatus = '<span style="color:#f44336;font-weight:bold"> (已过期)</span>';
    } else if (isExpiring) {
        expiryClass = 'expiring';
        expiryStatus = '<span style="color:#ff9800;font-weight:bold"> (即将过期)</span>';
    }

    elements.detailTitle.textContent = report.fileNumber;

    const testItemsHtml = report.testItems.map((item, idx) => `
        <tr>
            <td class="col-name">${idx + 1}. ${escapeHtml(item.name)}</td>
            <td class="col-data">${escapeHtml(item.data) || '-'}</td>
            <td class="col-standard">${escapeHtml(item.standard) || '-'}</td>
            <td class="col-info">${escapeHtml(item.info) || '-'}</td>
        </tr>
    `).join('');

    elements.detailContent.innerHTML = `
        <div class="detail-section">
            <div class="detail-section-title">报告基本信息</div>
            <div class="detail-info-grid">
                <div class="detail-info-item">
                    <span class="info-label">文件编号</span>
                    <span class="info-value highlight">${escapeHtml(report.fileNumber)}</span>
                </div>
                <div class="detail-info-item">
                    <span class="info-label">样品名称</span>
                    <span class="info-value">${escapeHtml(report.sampleName)}</span>
                </div>
                <div class="detail-info-item">
                    <span class="info-label">产品结构</span>
                    <span class="info-value">${escapeHtml(report.productStructure)}</span>
                </div>
                <div class="detail-info-item">
                    <span class="info-label">项目分类</span>
                    <span class="info-value">${escapeHtml(report.testCategory) || '无'}</span>
                </div>
                <div class="detail-info-item">
                    <span class="info-label">发放日期</span>
                    <span class="info-value">${report.issueDate || '-'}</span>
                </div>
                <div class="detail-info-item">
                    <span class="info-label">有效日期</span>
                    <span class="info-value ${expiryClass}">${report.expiryDate || '-'}${expiryStatus}</span>
                </div>
                <div class="detail-info-item">
                    <span class="info-label">试验项目数</span>
                    <span class="info-value">${report.testItemCount} 项</span>
                </div>
            </div>
        </div>
        <div class="detail-section">
            <div class="detail-section-title">试验项目明细 (${report.testItemCount}项)</div>
            <div style="overflow-x:auto;">
                <table class="test-items-table">
                    <thead>
                        <tr>
                            <th class="col-name">试验项目</th>
                            <th class="col-data">实验数据</th>
                            <th class="col-standard">试验标准</th>
                            <th class="col-info">试验信息</th>
                        </tr>
                    </thead>
                    <tbody>${testItemsHtml}</tbody>
                </table>
            </div>
        </div>
        <div class="detail-tip">
            <p>文件编号：<strong>${escapeHtml(report.fileNumber)}</strong></p>
            <p>请在企业微信微盘中搜索上述文件编号，找到对应的PDF报告文件查看原文。</p>
        </div>
    `;

    elements.detailModal.classList.add('active');
}

function closeModal() {
    elements.detailModal.classList.remove('active');
}

function toggleStatsPanel() {
    const isVisible = elements.statsPanel.style.display !== 'none';
    elements.statsPanel.style.display = isVisible ? 'none' : 'block';
}

function updateStats() {
    const { reports, stats } = state.data;
    const today = new Date();
    const threeMonthsLater = new Date(today.getTime() + 90 * 24 * 60 * 60 * 1000);

    let expired = 0, expiring = 0;
    reports.forEach(r => {
        if (r.expiryDate) {
            const expiry = new Date(r.expiryDate);
            if (expiry < today) expired++;
            else if (expiry <= threeMonthsLater) expiring++;
        }
    });

    elements.statTotal.textContent = state.data.totalReports;
    elements.statProducts.textContent = stats.productStructureCount;
    elements.statSamples.textContent = stats.sampleNameCount;
    elements.statTests.textContent = stats.testItemNameCount;
    elements.statTestItems.textContent = state.data.totalTestItems;
    elements.statExpired.textContent = expired;
    elements.statExpiring.textContent = expiring;
}

function exportToExcel() {
    const { filteredReports } = state;
    if (filteredReports.length === 0) {
        alert('没有数据可导出');
        return;
    }

    const headers = ['序号', '文件编号', '产品结构', '样品名称', '项目分类', '试验项目数', '发放日期', '有效日期', '试验项目列表'];
    const rows = filteredReports.map(r => [
        r.id, r.fileNumber, r.productStructure, r.sampleName,
        r.testCategory, r.testItemCount, r.issueDate, r.expiryDate,
        r.testItems.map(t => t.name).join('、')
    ]);

    let csv = '\uFEFF' + headers.join(',') + '\n';
    rows.forEach(row => {
        const processedRow = row.map(cell => {
            if (!cell) return '';
            cell = String(cell).replace(/"/g, '""');
            if (cell.includes(',') || cell.includes('\n') || cell.includes('"')) {
                cell = '"' + cell + '"';
            }
            return cell;
        });
        csv += processedRow.join(',') + '\n';
    });

    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `三方报告_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    URL.revokeObjectURL(url);
}

function registerServiceWorker() {
    if ('serviceWorker' in navigator) {
        navigator.serviceWorker.register('sw.js')
            .then(() => console.log('Service Worker 注册成功'))
            .catch(err => console.error('Service Worker 注册失败:', err));
    }
}

let deferredPrompt = null;

function handleInstallPrompt() {
    window.addEventListener('beforeinstallprompt', (e) => {
        e.preventDefault();
        deferredPrompt = e;
        elements.btnInstall.style.display = 'inline-flex';
    });
}

function installPWA() {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    deferredPrompt.userChoice.then(choice => {
        if (choice.outcome === 'accepted') console.log('用户接受安装');
        deferredPrompt = null;
        elements.btnInstall.style.display = 'none';
    });
}

function monitorNetworkStatus() {
    window.addEventListener('online', () => elements.offlineBanner.style.display = 'none');
    window.addEventListener('offline', () => elements.offlineBanner.style.display = 'block');
    if (!navigator.onLine) elements.offlineBanner.style.display = 'block';
}

function showLoading(show) {
    elements.loading.style.display = show ? 'flex' : 'none';
}

function escapeHtml(text) {
    if (!text) return '';
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

function truncate(text, max) {
    if (!text || text.length <= max) return text || '';
    return text.substring(0, max) + '...';
}

function debounce(func, wait) {
    let timeout;
    return function(...args) {
        clearTimeout(timeout);
        timeout = setTimeout(() => func.apply(this, args), wait);
    };
}

window.goToPage = goToPage;
window.clearChipGroup = clearChipGroup;