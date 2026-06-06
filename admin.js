document.addEventListener('DOMContentLoaded', () => {

    /* ==========================================================================
       1. LOGIN WALL SECURITY CONTROL
       ========================================================================== */
    const loginWrapper = document.getElementById('login-wrapper');
    const dashboardLayout = document.getElementById('dashboard-layout');
    const loginForm = document.getElementById('login-form');
    const usernameInput = document.getElementById('username');
    const passwordInput = document.getElementById('password');
    const loginError = document.getElementById('login-error');
    const btnLogout = document.getElementById('btn-logout');

    const checkLoginStatus = () => {
        const isLogged = sessionStorage.getItem('saffo_admin_logged') === 'true';
        if (isLogged) {
            loginWrapper.style.display = 'none';
            dashboardLayout.style.display = 'flex';
            initDashboard();
        } else {
            loginWrapper.style.display = 'flex';
            dashboardLayout.style.display = 'none';
        }
    };

    loginForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const username = usernameInput.value.trim();
        const password = passwordInput.value.trim();

        // Hardcoded admin credentials
        if (username === 'admin' && password === 'admin123') {
            sessionStorage.setItem('saffo_admin_logged', 'true');
            loginError.style.display = 'none';
            loginForm.reset();
            checkLoginStatus();
        } else {
            loginError.style.display = 'block';
        }
    });

    btnLogout.addEventListener('click', () => {
        sessionStorage.removeItem('saffo_admin_logged');
        checkLoginStatus();
    });

    // Run login check
    checkLoginStatus();


    /* ==========================================================================
       2. LOCALSTORAGE FALLBACK DATA INITIALIZATION
       ========================================================================== */
    function initializeMockOrders() {
        const existing = localStorage.getItem('saffo_orders');
        if (!existing || JSON.parse(existing).length === 0) {
            const mockOrders = [
                {
                    id: 'SF-482103',
                    name: 'Alisher Karimov',
                    phone: '+998 (90) 123-45-67',
                    product: 'Saffo 1.5L',
                    message: 'Katta oilaviy tadbir uchun 10 ta blok suv kerak. LocalStorage zaxirasidan olingan.',
                    date: '03.06.2026, 15:30:10',
                    status: 'Pending'
                }
            ];
            localStorage.setItem('saffo_orders', JSON.stringify(mockOrders));
        }
    }


    /* ==========================================================================
       3. DASHBOARD LOGIC (ORDERS MANAGEMENT WITH DATABASE API)
       ========================================================================== */
    let ordersList = [];
    let deleteTargetId = null;

    const tbody = document.getElementById('orders-tbody');
    const searchInput = document.getElementById('search-input');
    const filterStatus = document.getElementById('filter-status');
    const btnClearAll = document.getElementById('btn-clear-all');
    
    // Stats elements
    const statsTotal = document.getElementById('stats-total');
    const statsPending = document.getElementById('stats-pending');
    const statsCompleted = document.getElementById('stats-completed');
    const statsVolume = document.getElementById('stats-volume');

    // Confirm dialog elements
    const confirmOverlay = document.getElementById('confirm-overlay');
    const btnConfirmCancel = document.getElementById('btn-confirm-cancel');
    const btnConfirmOk = document.getElementById('btn-confirm-ok');
    const confirmMessage = document.getElementById('confirm-message');

    function initDashboard() {
        // Set date
        const options = { year: 'numeric', month: 'long', day: 'numeric' };
        document.getElementById('current-date').textContent = new Date().toLocaleDateString('uz-UZ', options);

        initializeMockOrders();
        loadOrders();
        initTabsAndSettings();
    }
    
    /* ==========================================================================
       3.5 TABS AND SETTINGS LOGIC
       ========================================================================== */
    function initTabsAndSettings() {
        const menuItems = document.querySelectorAll('.menu-item');
        const statsGrid = document.querySelector('.stats-grid');
        const controlsPanel = document.querySelector('.controls-panel');
        const ordersPanel = document.querySelector('.orders-panel');
        const settingsPanel = document.getElementById('settings-panel');
        const productsPanel = document.getElementById('products-panel');
        const mainHeaderTitle = document.querySelector('.header-title h1');
        
        const defaultLangSelect = document.getElementById('setting-default-lang');
        const btnSaveSettings = document.getElementById('btn-save-settings');

        function hideAll() {
            statsGrid.style.display = 'none';
            controlsPanel.style.display = 'none';
            ordersPanel.style.display = 'none';
            settingsPanel.style.display = 'none';
            productsPanel.style.display = 'none';
        }

        menuItems.forEach(item => {
            item.addEventListener('click', () => {
                menuItems.forEach(i => i.classList.remove('active'));
                item.classList.add('active');
                const tab = item.getAttribute('data-tab');

                hideAll();

                if (tab === 'settings') {
                    settingsPanel.style.display = 'block';
                    mainHeaderTitle.textContent = 'Tizim Sozlamalari';
                    loadSettings();
                } else if (tab === 'products') {
                    productsPanel.style.display = 'block';
                    mainHeaderTitle.textContent = 'Mahsulotlar Boshqaruvi';
                    loadProducts();
                } else {
                    statsGrid.style.display = 'grid';
                    controlsPanel.style.display = 'flex';
                    ordersPanel.style.display = 'block';
                    mainHeaderTitle.textContent = 'Buyurtmalar Boshqaruvi';
                }
            });
        });

        const heroBgInput      = document.getElementById('setting-hero-bg');
        const heroBgLocalInput = document.getElementById('setting-hero-bg-local');
        const bgPreview        = document.getElementById('bg-preview');
        const btnPreviewBg     = document.getElementById('btn-preview-bg');

        function loadSettings() {
            fetch('/api/settings')
            .then(res => { if(!res.ok) throw new Error("API error"); return res.json(); })
            .then(data => {
                if (data.default_lang) defaultLangSelect.value = data.default_lang;
                // Hero background
                const savedBg = data.hero_bg || '';
                if (savedBg) {
                    // Determine if URL or local path
                    if (savedBg.startsWith('http') || savedBg.startsWith('//')) {
                        heroBgInput.value = savedBg;
                    } else {
                        heroBgLocalInput.value = savedBg;
                    }
                    bgPreview.style.backgroundImage = `url('${savedBg}')`;
                }
            })
            .catch(err => console.warn('Could not load settings', err));
        }

        // Preview button
        if (btnPreviewBg) {
            btnPreviewBg.addEventListener('click', () => {
                const url   = heroBgInput.value.trim();
                const local = heroBgLocalInput.value.trim();
                const chosen = url || local;
                if (!chosen) {
                    btnPreviewBg.textContent = 'URL kiriting!';
                    setTimeout(() => btnPreviewBg.textContent = "Ko'rib chiqish (Preview)", 2000);
                    return;
                }
                bgPreview.style.backgroundImage = `url('${chosen}')`;
                bgPreview.style.backgroundSize = 'cover';
                bgPreview.style.backgroundPosition = 'center';
                btnPreviewBg.textContent = '✅ Ko\'rinish yangilandi!';
                setTimeout(() => btnPreviewBg.textContent = "Ko'rib chiqish (Preview)", 2000);
            });
        }

        if(btnSaveSettings) {
            btnSaveSettings.addEventListener('click', () => {
                const urlVal   = heroBgInput   ? heroBgInput.value.trim()   : '';
                const localVal = heroBgLocalInput ? heroBgLocalInput.value.trim() : '';
                const heroBgVal = urlVal || localVal || '';

                const settings = {
                    default_lang: defaultLangSelect.value
                };
                if (heroBgVal) settings.hero_bg = heroBgVal;

                const originalText = btnSaveSettings.textContent;
                btnSaveSettings.textContent = '⏳ Saqlanmoqda...';
                btnSaveSettings.disabled = true;

                fetch('/api/settings', {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify(settings)
                })
                .then(res => res.json())
                .then(() => {
                    btnSaveSettings.textContent = '✅ Saqlandi!';
                    btnSaveSettings.disabled = false;
                    setTimeout(() => btnSaveSettings.textContent = originalText, 2500);
                })
                .catch(err => {
                    alert('Xatolik: ' + err);
                    btnSaveSettings.textContent = originalText;
                    btnSaveSettings.disabled = false;
                });
            });
        }
    }

    /* ==========================================================================
       3.6 PRODUCTS CRUD LOGIC
       ========================================================================== */
    let editingProductId = null;

    function loadProducts() {
        fetch('/api/products')
        .then(res => res.json())
        .then(products => renderProducts(products))
        .catch(err => console.warn('Products load error:', err));
    }

    function renderProducts(products) {
        const tbody = document.getElementById('products-tbody');
        tbody.innerHTML = '';
        if (!products || products.length === 0) {
            tbody.innerHTML = '<tr class="empty-row"><td colspan="6">Hech qanday mahsulot yo\'q.</td></tr>';
            return;
        }
        products.forEach(p => {
            const tr = document.createElement('tr');
            tr.innerHTML = `
                <td style="font-weight:600;">${escapeHTML(p.name)}</td>
                <td style="max-width:200px; white-space:normal; word-break:break-word; font-size:0.85rem;">${escapeHTML(p.desc_uz || '-')}</td>
                <td><span style="background:#ebf8ff; color:#2b6cb0; padding:3px 10px; border-radius:12px; font-size:0.8rem;">${escapeHTML(p.price_uz || '-')}</span></td>
                <td>${p.badge_uz ? `<span style="background:#fef3c7; color:#92400e; padding:3px 10px; border-radius:12px; font-size:0.8rem;">${escapeHTML(p.badge_uz)}</span>` : '-'}</td>
                <td><img src="${escapeHTML(p.image_url || 'assets/bottle.png')}" style="width:36px; height:60px; object-fit:contain;"></td>
                <td>
                    <button class="btn btn-secondary btn-sm" style="margin-right:6px;" data-edit-id="${escapeHTML(p.id)}">Tahrirlash</button>
                    <button class="btn-delete" data-del-id="${escapeHTML(p.id)}" title="O'chirish">
                        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
                    </button>
                </td>
            `;
            tr.querySelector('[data-edit-id]').addEventListener('click', () => openProductModal(p));
            tr.querySelector('[data-del-id]').addEventListener('click', () => deleteProduct(p.id));
            tbody.appendChild(tr);
        });
    }

    function openProductModal(product = null) {
        const modal = document.getElementById('product-modal');
        const title = document.getElementById('product-modal-title');
        const nameInput = document.getElementById('prod-name');

        if (product) {
            editingProductId = product.id;
            title.textContent = 'Mahsulotni tahrirlash';
            nameInput.value = product.name || '';
            nameInput.readOnly = true;
            nameInput.style.background = '#f7fafc';
            document.getElementById('prod-desc-uz').value = product.desc_uz || '';
            document.getElementById('prod-desc-ru').value = product.desc_ru || '';
            document.getElementById('prod-desc-en').value = product.desc_en || '';
            document.getElementById('prod-price-uz').value = product.price_uz || '';
            document.getElementById('prod-price-ru').value = product.price_ru || '';
            document.getElementById('prod-price-en').value = product.price_en || '';
            document.getElementById('prod-badge-uz').value = product.badge_uz || '';
            document.getElementById('prod-badge-ru').value = product.badge_ru || '';
            document.getElementById('prod-badge-en').value = product.badge_en || '';
            document.getElementById('prod-image').value = product.image_url || '';
        } else {
            editingProductId = null;
            title.textContent = "Yangi mahsulot qo'shish";
            nameInput.readOnly = false;
            nameInput.style.background = '';
            ['prod-name','prod-desc-uz','prod-desc-ru','prod-desc-en',
             'prod-price-uz','prod-price-ru','prod-price-en',
             'prod-badge-uz','prod-badge-ru','prod-badge-en','prod-image']
            .forEach(id => { document.getElementById(id).value = ''; });
        }
        modal.classList.add('open');
    }

    function closeProductModal() {
        document.getElementById('product-modal').classList.remove('open');
        editingProductId = null;
    }

    function saveProduct() {
        const name = document.getElementById('prod-name').value.trim();
        if (!name) { alert("Mahsulot nomini kiriting!"); return; }

        const payload = {
            name,
            desc_uz: document.getElementById('prod-desc-uz').value.trim(),
            desc_ru: document.getElementById('prod-desc-ru').value.trim(),
            desc_en: document.getElementById('prod-desc-en').value.trim(),
            price_uz: document.getElementById('prod-price-uz').value.trim(),
            price_ru: document.getElementById('prod-price-ru').value.trim(),
            price_en: document.getElementById('prod-price-en').value.trim(),
            badge_uz: document.getElementById('prod-badge-uz').value.trim(),
            badge_ru: document.getElementById('prod-badge-ru').value.trim(),
            badge_en: document.getElementById('prod-badge-en').value.trim(),
            image_url: document.getElementById('prod-image').value.trim() || 'assets/bottle.png'
        };

        const isEdit = !!editingProductId;
        const url = isEdit ? `/api/products/${encodeURIComponent(editingProductId)}` : '/api/products';
        const method = isEdit ? 'PUT' : 'POST';

        fetch(url, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload) })
        .then(res => res.json())
        .then(data => {
            if (data.status === 'success' || data.id) {
                closeProductModal();
                loadProducts();
            } else {
                alert('Xatolik: ' + (data.message || 'Noma\'lum xatolik'));
            }
        })
        .catch(err => alert('Xatolik: ' + err));
    }

    function deleteProduct(id) {
        if (!confirm(`"${id}" mahsulotini o'chirishni tasdiqlaysizmi?`)) return;
        fetch(`/api/products/${encodeURIComponent(id)}`, { method: 'DELETE' })
        .then(res => res.json())
        .then(() => loadProducts())
        .catch(err => alert('Xatolik: ' + err));
    }

    // Product modal event listeners (set once)
    document.getElementById('btn-add-product').addEventListener('click', () => openProductModal());
    document.getElementById('btn-product-cancel').addEventListener('click', closeProductModal);
    document.getElementById('btn-product-save').addEventListener('click', saveProduct);
    document.getElementById('product-modal').addEventListener('click', (e) => {
        if (e.target === document.getElementById('product-modal')) closeProductModal();
    });

    // Load orders from Server API (SQLite database) or fallback to LocalStorage
    function loadOrders() {
        fetch('/api/orders')
        .then(response => {
            if (!response.ok) throw new Error('API server error');
            return response.json();
        })
        .then(data => {
            ordersList = data;
            calculateStats();
            renderOrders(ordersList);
        })
        .catch(err => {
            console.warn('Backend database not reachable, using LocalStorage fallback:', err);
            ordersList = JSON.parse(localStorage.getItem('saffo_orders')) || [];
            calculateStats();
            renderOrders(ordersList);
        });
    }

    // Helper to calculate statistics
    function calculateStats() {
        let total = ordersList.length;
        let pending = 0;
        let completed = 0;
        let totalVolume = 0;

        ordersList.forEach(order => {
            if (order.status === 'Pending') pending++;
            if (order.status === 'Completed') completed++;

            // Calculate Volume
            if (order.product === 'Saffo 0.5L') {
                totalVolume += 0.5;
            } else if (order.product === 'Saffo 1.0L') {
                totalVolume += 1.0;
            } else if (order.product === 'Saffo 1.5L') {
                totalVolume += 1.5;
            }
        });

        // Set text content
        statsTotal.textContent = total;
        statsPending.textContent = pending;
        statsCompleted.textContent = completed;
        statsVolume.textContent = totalVolume.toFixed(1) + ' L';
    }

    function renderOrders(ordersToRender) {
        tbody.innerHTML = '';

        if (ordersToRender.length === 0) {
            tbody.innerHTML = `
                <tr class="empty-row">
                    <td colspan="8">Mos keluvchi buyurtmalar topilmadi.</td>
                </tr>
            `;
            return;
        }

        ordersToRender.forEach(order => {
            const tr = document.createElement('tr');
            tr.setAttribute('data-id', order.id);

            const statusClass = order.status === 'Pending' ? 'pending' : 'completed';

            tr.innerHTML = `
                <td style="font-weight: 600; color: #718096;">${order.id}</td>
                <td style="font-weight: 600;">${escapeHTML(order.name)}</td>
                <td><a href="tel:${order.phone}" style="color: #3182ce; font-weight: 500;">${order.phone}</a></td>
                <td><span class="product-badge-text" style="font-weight: 500; font-size: 0.85rem;">${order.product}</span></td>
                <td style="max-width: 250px; white-space: normal; word-break: break-word;">${escapeHTML(order.message || '-')}</td>
                <td style="font-size: 0.8rem; color: #718096;">${order.date}</td>
                <td>
                    <select class="status-select ${statusClass}">
                        <option value="Pending" ${order.status === 'Pending' ? 'selected' : ''}>Kutilmoqda</option>
                        <option value="Completed" ${order.status === 'Completed' ? 'selected' : ''}>Bajarildi</option>
                    </select>
                </td>
                <td>
                    <button class="btn-delete" title="O'chirish" data-id="${order.id}">
                        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2">
                            <polyline points="3 6 5 6 21 6"></polyline>
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                            <line x1="10" y1="11" x2="10" y2="17"></line>
                            <line x1="14" y1="11" x2="14" y2="17"></line>
                        </svg>
                    </button>
                </td>
            `;

            // Dropdown change handler
            const selectEl = tr.querySelector('.status-select');
            selectEl.addEventListener('change', (e) => {
                updateOrderStatus(order.id, e.target.value);
            });

            // Delete click handler
            const deleteBtn = tr.querySelector('.btn-delete');
            deleteBtn.addEventListener('click', () => {
                promptDelete(order.id);
            });

            tbody.appendChild(tr);
        });
    }

    function escapeHTML(str) {
        return str
            .replace(/&/g, "&amp;")
            .replace(/</g, "&lt;")
            .replace(/>/g, "&gt;")
            .replace(/"/g, "&quot;")
            .replace(/'/g, "&#039;");
    }

    // Update status in Database via PUT request
    function updateOrderStatus(id, newStatus) {
        fetch(`/api/orders/${id}`, {
            method: 'PUT',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({ status: newStatus })
        })
        .then(response => {
            if (!response.ok) throw new Error('API update error');
            return response.json();
        })
        .then(data => {
            console.log('Status updated in DB:', data);
            loadOrders();
        })
        .catch(err => {
            console.warn('Database update failed, updating LocalStorage instead:', err);
            // LocalStorage fallback
            ordersList = ordersList.map(order => {
                if (order.id === id) {
                    return { ...order, status: newStatus };
                }
                return order;
            });
            localStorage.setItem('saffo_orders', JSON.stringify(ordersList));
            calculateStats();
            applyFilterAndSearch();
        });
    }

    // Prompt Delete modal
    function promptDelete(id) {
        deleteTargetId = id;
        confirmMessage.textContent = `Buyurtma ID: ${id} bo'lgan buyurtmani o'chirmoqchimisiz? Ushbu amal ma'lumotlar bazasidan o'chiriladi.`;
        confirmOverlay.classList.add('open');
    }

    btnConfirmCancel.addEventListener('click', () => {
        confirmOverlay.classList.remove('open');
        deleteTargetId = null;
    });

    // Delete confirmation handler (calls DELETE or clear POST)
    btnConfirmOk.addEventListener('click', () => {
        if (deleteTargetId && deleteTargetId !== 'ALL') {
            const targetId = deleteTargetId;
            fetch(`/api/orders/${targetId}`, {
                method: 'DELETE'
            })
            .then(response => {
                if (!response.ok) throw new Error('API delete error');
                return response.json();
            })
            .then(data => {
                console.log('Order deleted from DB:', data);
                closeConfirmModal();
                loadOrders();
            })
            .catch(err => {
                console.warn('Database delete failed, using LocalStorage:', err);
                ordersList = ordersList.filter(order => order.id !== targetId);
                localStorage.setItem('saffo_orders', JSON.stringify(ordersList));
                closeConfirmModal();
                loadOrders();
            });
        } else if (deleteTargetId === 'ALL') {
            fetch('/api/clear', {
                method: 'POST'
            })
            .then(response => {
                if (!response.ok) throw new Error('API clear error');
                return response.json();
            })
            .then(data => {
                console.log('All orders cleared from DB:', data);
                closeConfirmModal();
                loadOrders();
            })
            .catch(err => {
                console.warn('Database clear failed, clearing LocalStorage:', err);
                ordersList = [];
                localStorage.setItem('saffo_orders', JSON.stringify(ordersList));
                closeConfirmModal();
                loadOrders();
            });
        }
    });

    function closeConfirmModal() {
        confirmOverlay.classList.remove('open');
        deleteTargetId = null;
    }

    // Clear All click
    btnClearAll.addEventListener('click', () => {
        deleteTargetId = 'ALL';
        confirmMessage.textContent = "Barcha buyurtmalarni ma'lumotlar bazasidan butunlay o'chirib tashlamoqchimisiz? Ushbu amal qaytarilmaydi.";
        confirmOverlay.classList.add('open');
    });

    confirmOverlay.addEventListener('click', (e) => {
        if (e.target === confirmOverlay) {
            closeConfirmModal();
        }
    });


    /* ==========================================================================
       4. FILTER AND SEARCH CONTROL LOGIC
       ========================================================================== */
    function applyFilterAndSearch() {
        const query = searchInput.value.toLowerCase().trim();
        const status = filterStatus.value;

        const filtered = ordersList.filter(order => {
            const matchStatus = (status === 'All') || (order.status === status);

            const cleanPhone = order.phone.replace(/[^\d+]/g, '');
            const cleanQuery = query.replace(/[^\d+]/g, '');
            
            const matchQuery = 
                order.name.toLowerCase().includes(query) ||
                order.phone.includes(query) ||
                (cleanQuery !== '' && cleanPhone.includes(cleanQuery));

            return matchStatus && matchQuery;
        });

        renderOrders(filtered);
    }

    searchInput.addEventListener('input', applyFilterAndSearch);
    filterStatus.addEventListener('change', applyFilterAndSearch);
});
