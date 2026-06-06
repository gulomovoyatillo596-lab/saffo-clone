document.addEventListener('DOMContentLoaded', () => {

    /* ==========================================================================
       0. MULTI-LANGUAGE SUPPORT (i18n)
       ========================================================================== */
    const langSwitcher = document.getElementById('lang-switcher');
    let currentLang = localStorage.getItem('saffo_lang') || 'uz';

    // Set initial select value
    if (langSwitcher) {
        langSwitcher.value = currentLang;
    }

    function applyTranslations(lang) {
        if (!translations[lang]) return;
        
        const dict = translations[lang];
        
        // Update inner text
        document.querySelectorAll('[data-i18n]').forEach(el => {
            const key = el.getAttribute('data-i18n');
            if (dict[key]) {
                el.textContent = dict[key];
            }
        });

        // Update placeholders
        document.querySelectorAll('[data-i18n-ph]').forEach(el => {
            const key = el.getAttribute('data-i18n-ph');
            if (dict[key]) {
                el.setAttribute('placeholder', dict[key]);
            }
        });
    }

    // Fetch default lang from server if not set locally
    if (!localStorage.getItem('saffo_lang')) {
        fetch('/api/settings')
        .then(res => res.json())
        .then(data => {
            if (data.default_lang) {
                currentLang = data.default_lang;
                if (langSwitcher) langSwitcher.value = currentLang;
                localStorage.setItem('saffo_lang', currentLang);
                applyTranslations(currentLang);
            }
            // Apply hero background if set in admin
            if (data.hero_bg) {
                applyHeroBg(data.hero_bg);
            }
        })
        .catch(err => console.warn('Could not fetch default lang, using uz'));
    } else {
        // Still fetch settings for hero_bg even if lang is already saved
        fetch('/api/settings')
        .then(res => res.json())
        .then(data => {
            if (data.hero_bg) applyHeroBg(data.hero_bg);
        })
        .catch(() => {});
    }

    function applyHeroBg(url) {
        const heroSection = document.querySelector('.hero-section');
        if (heroSection && url) {
            heroSection.style.backgroundImage = `url('${url}')`;
        }
    }

    // Initial apply
    applyTranslations(currentLang);

    if (langSwitcher) {
        langSwitcher.addEventListener('change', (e) => {
            const selectedLang = e.target.value;
            currentLang = selectedLang;
            localStorage.setItem('saffo_lang', currentLang);
            applyTranslations(currentLang);
            // Re-render products in new language
            if (window._loadedProducts) {
                renderProductCards(window._loadedProducts, currentLang);
            }
        });
    }

    /* ==========================================================================
       0.5 DYNAMIC PRODUCTS LOADING
       ========================================================================== */
    function getProductText(product, field) {
        return product[field + '_' + currentLang] || product[field + '_uz'] || '';
    }

    const btnLabels = { uz: 'Buyurtma berish', ru: 'Заказать', en: 'Order Now' };

    function renderProductCards(products, lang) {
        const grid = document.getElementById('products-grid');
        if (!grid) return;
        grid.innerHTML = '';

        if (!products || products.length === 0) {
            grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:40px;color:#718096;">Mahsulotlar topilmadi.</div>';
            return;
        }

        const btnLabel = btnLabels[lang] || btnLabels.uz;

        products.forEach(p => {
            const desc = p['desc_' + lang] || p['desc_uz'] || '';
            const price = p['price_' + lang] || p['price_uz'] || '';
            const badge = p['badge_' + lang] || p['badge_uz'] || '';
            const img = p.image_url || 'assets/bottle.png';

            const card = document.createElement('div');
            card.className = 'product-card';
            card.innerHTML = `
                ${badge ? `<div class="product-badge">${badge}</div>` : ''}
                <div class="product-img-holder">
                    <img src="${img}" alt="${p.name}" class="product-img">
                </div>
                <div class="product-details">
                    <h3>${p.name}</h3>
                    <p class="product-desc">${desc}</p>
                    <div class="product-price">${price}</div>
                    <a href="#contact" class="btn btn-outline btn-block buy-now-btn" data-product="${p.name}">${btnLabel}</a>
                </div>
            `;

            // Smooth scroll + set product in form on click
            card.querySelector('.buy-now-btn').addEventListener('click', function(e) {
                const productSelect = document.getElementById('form-product');
                if (productSelect) {
                    // Try to match option
                    for (let opt of productSelect.options) {
                        if (opt.value === p.name) {
                            productSelect.value = p.name;
                            break;
                        }
                    }
                }
            });

            grid.appendChild(card);
        });

        // ===== 3D TILT + RIPPLE EFFECT =====
        applyCardEffects();
    }

    function applyCardEffects() {
        document.querySelectorAll('.product-card').forEach(card => {

            // --- 3D TILT on mouse move ---
            card.addEventListener('mousemove', (e) => {
                const rect = card.getBoundingClientRect();
                const x = e.clientX - rect.left;
                const y = e.clientY - rect.top;
                const cx = rect.width / 2;
                const cy = rect.height / 2;

                // Max tilt: 12 degrees
                const rotateX = ((y - cy) / cy) * -10;
                const rotateY = ((x - cx) / cx) * 10;

                card.style.transform = `perspective(1000px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) translateZ(8px)`;
                card.style.transition = 'transform 0.1s ease';

                // Dynamic shine spot
                const shine = card.querySelector('.card-shine');
                if (shine) {
                    const xPct = (x / rect.width) * 100;
                    const yPct = (y / rect.height) * 100;
                    shine.style.background = `radial-gradient(circle at ${xPct}% ${yPct}%, rgba(255,255,255,0.18) 0%, transparent 60%)`;
                }
            });

            card.addEventListener('mouseleave', () => {
                card.style.transform = 'perspective(1000px) rotateX(0deg) rotateY(0deg) translateZ(0px)';
                card.style.transition = 'transform 0.6s cubic-bezier(0.16, 1, 0.3, 1), box-shadow 0.4s ease, border-color 0.4s ease';
            });

            card.addEventListener('mouseenter', () => {
                card.style.transition = 'transform 0.1s ease, box-shadow 0.4s ease, border-color 0.4s ease';
            });

            // Add shine layer if not already present
            if (!card.querySelector('.card-shine')) {
                const shine = document.createElement('div');
                shine.className = 'card-shine';
                shine.style.cssText = `
                    position: absolute;
                    inset: 0;
                    border-radius: 24px;
                    pointer-events: none;
                    z-index: 10;
                    transition: background 0.1s ease;
                `;
                card.appendChild(shine);
            }

            // --- RIPPLE on click ---
            card.addEventListener('click', (e) => {
                const rect = card.getBoundingClientRect();
                const ripple = document.createElement('span');
                ripple.className = 'ripple';
                const size = Math.max(rect.width, rect.height);
                ripple.style.cssText = `
                    width: ${size}px;
                    height: ${size}px;
                    left: ${e.clientX - rect.left - size / 2}px;
                    top: ${e.clientY - rect.top - size / 2}px;
                `;
                card.appendChild(ripple);
                ripple.addEventListener('animationend', () => ripple.remove());
            });
        });
    }

    function updateOrderFormOptions(products, lang) {
        const select = document.getElementById('form-product');
        if (!select) return;
        
        const dict = translations[lang] || translations.uz;
        select.innerHTML = `<option value="General Query">${dict.form_opt1 || 'Umumiy ma\'lumot olish'}</option>`;
        
        products.forEach(p => {
            const opt = document.createElement('option');
            opt.value = p.name;
            opt.textContent = p.name;
            select.appendChild(opt);
        });
    }

    // Load products from server
    fetch('/api/products')
    .then(res => res.json())
    .then(products => {
        window._loadedProducts = products;
        renderProductCards(products, currentLang);
        updateOrderFormOptions(products, currentLang);
    })
    .catch(err => {
        console.warn('Products could not be loaded:', err);
        const grid = document.getElementById('products-grid');
        if (grid) grid.innerHTML = '<div style="grid-column:1/-1;text-align:center;padding:40px;color:#718096;">Mahsulotlarni yuklashda xatolik. Serverni ishga tushiring.</div>';
    });

    /* ==========================================================================
       1. HEADER SCROLL EFFECT
       ========================================================================== */
    const header = document.querySelector('.site-header');
    
    const checkHeaderScroll = () => {
        if (window.scrollY > 50) {
            header.classList.add('scrolled');
        } else {
            header.classList.remove('scrolled');
        }
    };
    
    window.addEventListener('scroll', checkHeaderScroll);
    checkHeaderScroll(); // Run once at start


    /* ==========================================================================
       2. MOBILE MENU TOGGLE
       ========================================================================== */
    const menuToggle = document.getElementById('menu-toggle');
    const mainNav = document.getElementById('main-nav');
    const navLinks = document.querySelectorAll('.nav-link');

    const toggleMenu = () => {
        menuToggle.classList.toggle('open');
        mainNav.classList.toggle('open');
        
        // Prevent body scrolling when mobile menu is open
        if (mainNav.classList.contains('open')) {
            document.body.style.overflow = 'hidden';
        } else {
            document.body.style.overflow = '';
        }
    };

    menuToggle.addEventListener('click', toggleMenu);

    // Close menu when clicking a link
    navLinks.forEach(link => {
        link.addEventListener('click', () => {
            if (mainNav.classList.contains('open')) {
                toggleMenu();
            }
        });
    });


    /* ==========================================================================
       3. ACTIVE LINK TRACKING ON SCROLL
       ========================================================================== */
    const sections = document.querySelectorAll('section[id], header[id]');
    
    const trackActiveLink = () => {
        const scrollPosition = window.scrollY + 200; // Offset for header
        
        sections.forEach(section => {
            const sectionTop = section.offsetTop;
            const sectionHeight = section.offsetHeight;
            const sectionId = section.getAttribute('id');
            
            if (scrollPosition >= sectionTop && scrollPosition < sectionTop + sectionHeight) {
                navLinks.forEach(link => {
                    link.classList.remove('active');
                    if (link.getAttribute('href') === `#${sectionId}`) {
                        link.classList.add('active');
                    }
                });
            }
        });
    };
    
    window.addEventListener('scroll', trackActiveLink);


    /* ==========================================================================
       4. SCROLL REVEAL ANIMATIONS (INTERSECTION OBSERVER)
       ========================================================================== */
    const revealElements = document.querySelectorAll('.reveal, .reveal-left, .reveal-right');
    
    const revealObserver = new IntersectionObserver((entries, observer) => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.add('active');
                observer.unobserve(entry.target); // Trigger only once
            }
        });
    }, {
        threshold: 0.15,
        rootMargin: '0px 0px -50px 0px'
    });
    
    revealElements.forEach(element => {
        revealObserver.observe(element);
    });


    /* ==========================================================================
       5. STATISTICS COUNTERS ANIMATION
       ========================================================================== */
    const statTrees = document.getElementById('stat-trees');
    const statWater = document.getElementById('stat-water');
    const missionSection = document.getElementById('mission');
    let countersStarted = false;

    const animateCounter = (element, target, duration = 2000, suffix = '') => {
        let startTime = null;
        
        const step = (currentTime) => {
            if (!startTime) startTime = currentTime;
            const progress = Math.min((currentTime - startTime) / duration, 1);
            
            // Easing out function
            const easeProgress = 1 - Math.pow(1 - progress, 3);
            const value = Math.floor(easeProgress * target);
            
            element.textContent = value.toLocaleString() + suffix;
            
            if (progress < 1) {
                window.requestAnimationFrame(step);
            } else {
                element.textContent = target.toLocaleString() + suffix;
            }
        };
        
        window.requestAnimationFrame(step);
    };

    const statsObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
            if (entry.isIntersecting && !countersStarted) {
                countersStarted = true;
                // Animate to actual values: e.g. 12,450 trees and 18 cleaned water reservoirs
                animateCounter(statTrees, 12450, 2500, '+');
                animateCounter(statWater, 18, 2000, '+');
            }
        });
    }, {
        threshold: 0.3
    });

    if (missionSection) {
        statsObserver.observe(missionSection);
    }


    /* ==========================================================================
       6. PRODUCT SELECT AND SCROLL
       ========================================================================== */
    const buyButtons = document.querySelectorAll('.buy-now-btn');
    const productSelect = document.getElementById('form-product');

    buyButtons.forEach(button => {
        button.addEventListener('click', (e) => {
            e.preventDefault();
            const product = button.getAttribute('data-product');
            
            // Set select option matching product name
            if (productSelect && product) {
                for (let i = 0; i < productSelect.options.length; i++) {
                    if (productSelect.options[i].value === product) {
                        productSelect.selectedIndex = i;
                        break;
                    }
                }
            }
            
            // Smooth scroll to form section
            const contactSection = document.getElementById('contact');
            if (contactSection) {
                const offsetTop = contactSection.offsetTop - 80; // Account for header height
                window.scrollTo({
                    top: offsetTop,
                    behavior: 'smooth'
                });
            }
        });
    });


    /* ==========================================================================
       6.5 AUTHENTICATION & USER PROFILE
       ========================================================================== */
    const authBtn = document.getElementById('auth-btn');
    const authBtnText = document.getElementById('auth-btn-text');
    const authModal = document.getElementById('auth-modal');
    const authCloseBtn = document.getElementById('auth-close-btn');
    
    const loginView = document.getElementById('login-view');
    const registerView = document.getElementById('register-view');
    const showRegisterLink = document.getElementById('show-register');
    const showLoginLink = document.getElementById('show-login');
    
    const loginForm = document.getElementById('login-form');
    const registerForm = document.getElementById('register-form');
    
    const profileModal = document.getElementById('profile-modal');
    const profileCloseBtn = document.getElementById('profile-close-btn');
    const logoutBtn = document.getElementById('logout-btn');
    const userOrdersList = document.getElementById('user-orders-list');
    
    let currentUser = JSON.parse(localStorage.getItem('saffo_user')) || null;
    
    function updateAuthState() {
        if (currentUser) {
            authBtnText.textContent = currentUser.name.split(' ')[0] || 'Kabinet';
            // Auto fill order form
            if (nameInput) nameInput.value = currentUser.name;
            if (phoneInput) phoneInput.value = currentUser.phone;
        } else {
            authBtnText.textContent = 'Kirish';
            if (nameInput) nameInput.value = '';
            if (phoneInput) phoneInput.value = '+998 ';
        }
    }
    
    // Toggle Modals
    if (authBtn) {
        authBtn.addEventListener('click', () => {
            if (currentUser) {
                openProfile();
            } else {
                authModal.classList.add('open');
                document.body.style.overflow = 'hidden';
            }
        });
    }
    
    if (authCloseBtn) {
        authCloseBtn.addEventListener('click', () => {
            authModal.classList.remove('open');
            document.body.style.overflow = '';
        });
    }
    
    if (profileCloseBtn) {
        profileCloseBtn.addEventListener('click', () => {
            profileModal.classList.remove('open');
            document.body.style.overflow = '';
        });
    }
    
    // Toggle Login / Register Views
    if (showRegisterLink) {
        showRegisterLink.addEventListener('click', (e) => {
            e.preventDefault();
            loginView.style.display = 'none';
            registerView.style.display = 'block';
        });
    }
    
    if (showLoginLink) {
        showLoginLink.addEventListener('click', (e) => {
            e.preventDefault();
            registerView.style.display = 'none';
            loginView.style.display = 'block';
        });
    }
    
    // Login Submission
    if (loginForm) {
        loginForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const phone = document.getElementById('login-phone').value;
            const password = document.getElementById('login-password').value;
            const btn = document.getElementById('login-submit-btn');
            const errorMsg = document.getElementById('login-error-msg');
            
            btn.textContent = 'Kutib turing...';
            btn.disabled = true;
            
            fetch('/api/auth/login', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ phone, password })
            })
            .then(res => res.json())
            .then(data => {
                btn.textContent = 'Tizimga kirish';
                btn.disabled = false;
                if (data.status === 'success') {
                    currentUser = data.user;
                    localStorage.setItem('saffo_user', JSON.stringify(currentUser));
                    updateAuthState();
                    authModal.classList.remove('open');
                    document.body.style.overflow = '';
                } else {
                    errorMsg.textContent = data.message;
                    errorMsg.style.display = 'block';
                }
            })
            .catch(err => {
                btn.textContent = 'Tizimga kirish';
                btn.disabled = false;
                errorMsg.textContent = 'Server bilan ulanishda xatolik';
                errorMsg.style.display = 'block';
            });
        });
    }
    
    // Register Submission
    if (registerForm) {
        registerForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const name = document.getElementById('reg-name').value;
            const phone = document.getElementById('reg-phone').value;
            const password = document.getElementById('reg-password').value;
            const btn = document.getElementById('reg-submit-btn');
            const errorMsg = document.getElementById('reg-error-msg');
            
            btn.textContent = 'Kutib turing...';
            btn.disabled = true;
            
            fetch('/api/auth/register', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ name, phone, password })
            })
            .then(res => res.json())
            .then(data => {
                btn.textContent = 'Ro\'yxatdan o\'tish';
                btn.disabled = false;
                if (data.status === 'success') {
                    currentUser = data.user;
                    localStorage.setItem('saffo_user', JSON.stringify(currentUser));
                    updateAuthState();
                    authModal.classList.remove('open');
                    document.body.style.overflow = '';
                } else {
                    errorMsg.textContent = data.message;
                    errorMsg.style.display = 'block';
                }
            })
            .catch(err => {
                btn.textContent = 'Ro\'yxatdan o\'tish';
                btn.disabled = false;
                errorMsg.textContent = 'Server bilan ulanishda xatolik';
                errorMsg.style.display = 'block';
            });
        });
    }
    
    // Logout
    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            currentUser = null;
            localStorage.removeItem('saffo_user');
            updateAuthState();
            profileModal.classList.remove('open');
            document.body.style.overflow = '';
        });
    }
    
    // Open Profile & Load Orders
    function openProfile() {
        document.getElementById('profile-name').textContent = currentUser.name;
        document.getElementById('profile-phone').textContent = currentUser.phone;
        document.getElementById('profile-initial').textContent = currentUser.name.charAt(0).toUpperCase();
        
        profileModal.classList.add('open');
        document.body.style.overflow = 'hidden';
        
        userOrdersList.innerHTML = '<div style="text-align: center; padding: 40px; color: #718096;">Yuklanmoqda...</div>';
        
        fetch(`/api/user/orders?user_id=${currentUser.id}`)
        .then(res => res.json())
        .then(orders => {
            if (orders.length === 0) {
                userOrdersList.innerHTML = '<div style="text-align: center; padding: 40px; color: #718096;">Hozircha buyurtmalar yo\'q.</div>';
                return;
            }
            userOrdersList.innerHTML = '';
            orders.forEach(order => {
                const isCompleted = order.status === 'Completed';
                const statusColor = isCompleted ? '#38a169' : '#d69e2e';
                const statusBg = isCompleted ? '#f0fff4' : '#fffff0';
                const statusText = isCompleted ? 'Bajarildi' : 'Kutilmoqda';
                const icon = isCompleted 
                    ? '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><polyline points="20 6 9 17 4 12"></polyline></svg>'
                    : '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>';
                
                const card = document.createElement('div');
                card.style.cssText = `
                    background: white; border: 1px solid #e2e8f0; border-radius: 12px; padding: 20px;
                    display: flex; flex-direction: column; gap: 12px; position: relative;
                `;
                
                card.innerHTML = `
                    <div style="display: flex; justify-content: space-between; align-items: flex-start;">
                        <div>
                            <span style="font-size: 0.8rem; color: #a0aec0; font-weight: 600;">ID: ${order.id}</span>
                            <h4 style="font-size: 1.1rem; color: var(--primary-color); margin-top: 4px;">${order.product}</h4>
                        </div>
                        <div style="background: ${statusBg}; color: ${statusColor}; padding: 6px 12px; border-radius: 20px; font-size: 0.85rem; font-weight: 600; display: flex; align-items: center; gap: 6px;">
                            ${icon} ${statusText}
                        </div>
                    </div>
                    ${order.message ? `<p style="font-size: 0.9rem; color: #4a5568; background: #f7fafc; padding: 10px; border-radius: 8px;">${order.message}</p>` : ''}
                    <div style="font-size: 0.8rem; color: #a0aec0; display: flex; align-items: center; gap: 4px;">
                        <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2"><rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect><line x1="16" y1="2" x2="16" y2="6"></line><line x1="8" y1="2" x2="8" y2="6"></line><line x1="3" y1="10" x2="21" y2="10"></line></svg>
                        ${order.date}
                    </div>
                `;
                userOrdersList.appendChild(card);
            });
        })
        .catch(err => {
            userOrdersList.innerHTML = '<div style="text-align: center; padding: 40px; color: #e53e3e;">Xatolik yuz berdi.</div>';
        });
    }

    /* ==========================================================================
       7. CONTACT FORM VALIDATION & SIMULATED SUBMISSION
       ========================================================================== */
    const form = document.getElementById('order-form');
    const nameInput = document.getElementById('form-name');
    const phoneInput = document.getElementById('form-phone');
    
    // Initial Auth State Update
    updateAuthState();
    
    const submitBtn = document.getElementById('submit-btn');
    const successModal = document.getElementById('success-modal');
    
    // Auto-format phone input while typing (+998...)
    phoneInput.addEventListener('input', (e) => {
        let value = e.target.value;
        
        // If empty, pre-fill with +998
        if (value === '') {
            e.target.value = '+998 ';
            return;
        }
        
        // Remove non-digit characters except +
        let numbers = value.replace(/[^\d+]/g, '');
        
        // Force prefix +998
        if (!numbers.startsWith('+998') && numbers.startsWith('998')) {
            numbers = '+' + numbers;
        } else if (!numbers.startsWith('+998')) {
            numbers = '+998' + numbers.replace('+', '');
        }
        
        // Format layout: +998 (XX) XXX-XX-XX
        let formatted = '+998 ';
        let digits = numbers.substring(4); // Exclude +998
        
        if (digits.length > 0) {
            formatted += '(' + digits.substring(0, 2);
        }
        if (digits.length > 2) {
            formatted += ') ' + digits.substring(2, 5);
        }
        if (digits.length > 5) {
            formatted += '-' + digits.substring(5, 7);
        }
        if (digits.length > 7) {
            formatted += '-' + digits.substring(7, 9);
        }
        
        e.target.value = formatted.substring(0, 19); // Max length check
    });

    phoneInput.addEventListener('focus', (e) => {
        if (e.target.value === '') {
            e.target.value = '+998 ';
        }
    });

    const showError = (inputElement, errorElementId) => {
        const group = inputElement.parentElement;
        group.classList.add('invalid');
    };

    const clearError = (inputElement) => {
        const group = inputElement.parentElement;
        group.classList.remove('invalid');
    };

    const validateForm = () => {
        let isValid = true;
        
        // Name validation (minimum 2 letters)
        if (nameInput.value.trim().length < 2) {
            showError(nameInput);
            isValid = false;
        } else {
            clearError(nameInput);
        }
        
        // Phone validation (+998 (XX) XXX-XX-XX has exactly 19 characters)
        const phoneRegex = /^\+998\s\(\d{2}\)\s\d{3}-\d{2}-\d{2}$/;
        if (!phoneRegex.test(phoneInput.value)) {
            showError(phoneInput);
            isValid = false;
        } else {
            clearError(phoneInput);
        }
        
        return isValid;
    };

    // Remove validation states on input change
    nameInput.addEventListener('input', () => clearError(nameInput));
    phoneInput.addEventListener('input', () => clearError(phoneInput));

    // Submit handler
    form.addEventListener('submit', (e) => {
        e.preventDefault();
        
        if (!validateForm()) return;
        
        // Add loading state
        submitBtn.classList.add('loading');
        submitBtn.disabled = true;
        
        // Generate unique order ID
        const orderId = 'SF-' + Math.floor(100000 + Math.random() * 900000);
        
        // Form values including metadata
        const newOrder = {
            id: orderId,
            name: nameInput.value.trim(),
            phone: phoneInput.value,
            product: document.getElementById('form-product').value,
            message: document.getElementById('form-message').value.trim(),
            date: new Date().toLocaleString('uz-UZ'),
            status: 'Pending',
            user_id: currentUser ? currentUser.id : null
        };

        // Send order to backend API
        fetch('/api/orders', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(newOrder)
        })
        .then(response => {
            if (!response.ok) throw new Error('API server error');
            return response.json();
        })
        .then(data => {
            console.log('Order saved to Database:', data);
            completeOrderSubmission();
        })
        .catch(err => {
            console.warn('Backend server not running, falling back to LocalStorage:', err);
            // LocalStorage Fallback
            try {
                const existingOrders = JSON.parse(localStorage.getItem('saffo_orders')) || [];
                existingOrders.unshift(newOrder);
                localStorage.setItem('saffo_orders', JSON.stringify(existingOrders));
            } catch (localErr) {
                console.error("LocalStorage write error:", localErr);
            }
            completeOrderSubmission();
        });

        function completeOrderSubmission() {
            // Remove loading state
            submitBtn.classList.remove('loading');
            submitBtn.disabled = false;
            
            // Show Success Modal
            successModal.classList.add('open');
            document.body.style.overflow = 'hidden'; // Freeze background scrolling
            
            // Reset form
            form.reset();
            phoneInput.value = '+998 ';
        }
    });


    /* ==========================================================================
       8. SUCCESS MODAL DIALOG CONTROLLER
       ========================================================================== */
    const modalCloseBtn = document.getElementById('modal-close-btn');
    const modalOkBtn = document.getElementById('modal-ok-btn');

    const closeModal = () => {
        successModal.classList.remove('open');
        document.body.style.overflow = ''; // Restore scrolling
    };

    modalCloseBtn.addEventListener('click', closeModal);
    modalOkBtn.addEventListener('click', closeModal);
    
    // Close when clicking overlay background
    successModal.addEventListener('click', (e) => {
        if (e.target === successModal) {
            closeModal();
        }
    });

    // Close on escape key
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && successModal.classList.contains('open')) {
            closeModal();
        }
    });
});
