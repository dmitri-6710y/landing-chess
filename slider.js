(function() {
    class Slider {
        constructor(container, options = {}) {
            if (!container) throw new Error('Контейнер слайдера не найден');
            this.container = container;
            this.options = Object.assign({
                itemsPerView: 1,
                threshold: 0.2,
                autoSlide: false,
                interval: 5000,
                loop: false,
                pagerType: 'numbers',
                pagerElement: null
            }, options);
            
            this.track = null;
            this.slides = [];
            this.slidesCount = 0;
            this.pagesCount = 0;
            this.currentPage = 0;
            this.currentTranslate = 0;
            this.containerWidth = 0;
            this.slideStep = 0;
            
            this.isDragging = false;
            this.dragStartX = 0;
            this.dragDelta = 0;
            
            this.pager = this.options.pagerElement;
            this.currentPageSpan = null;
            this.totalPageSpan = null;
            this.leftArrow = null;
            this.rightArrow = null;
            this.dotItems = [];
            this.dotsContainer = null;
            
            this.autoSlideTimer = null;
            
            this.desktopItemsPerView = this.options.itemsPerView;
            this.responsiveItemsPerView = null;
            this.mobileBreakpoint = null;
            if (container.dataset.itemsPerViewMobile) {
                this.responsiveItemsPerView = parseInt(container.dataset.itemsPerViewMobile, 10);
                this.mobileBreakpoint = parseInt(container.dataset.mobileBreakpoint, 10) || 1262;
            }
            
            this.init();
        }
        
        init() {
            this.buildStructure();
            this.collectSlides();
            if (this.slidesCount === 0) return;
            
            this.applyResponsiveItemsPerView();
            this.initPager();
            this.computePages();
            this.updateSlideStep();
            this.updateSlidesWidth();
            
            if (this.options.pagerType === 'dots' && this.pager) {
                this.initDotsPager();
            }
            
            this.goToPage(this.currentPage, false);
            this.bindEvents();
            this.bindResize();
            if (this.options.autoSlide) this.startAutoSlide();
            this.updatePagerUI();
        }
        
        buildStructure() {
            let existingTrack = this.container.querySelector('.slider-track');
            if (!existingTrack) {
                const track = document.createElement('div');
                track.className = 'slider-track';
                while (this.container.firstChild) {
                    track.appendChild(this.container.firstChild);
                }
                this.container.appendChild(track);
                this.track = track;
            } else {
                this.track = existingTrack;
            }
            Array.from(this.track.children).forEach(child => {
                if (!child.classList.contains('slider-slide')) {
                    child.classList.add('slider-slide');
                }
            });
            this.container.classList.add('slider-container');
        }
        
        collectSlides() {
            this.slides = Array.from(this.track.children).filter(c => c.classList.contains('slider-slide'));
            this.slidesCount = this.slides.length;
        }
        
        applyResponsiveItemsPerView() {
            if (!this.responsiveItemsPerView) return;
            const isMobile = window.innerWidth < this.mobileBreakpoint;
            const newItemsPerView = isMobile ? this.responsiveItemsPerView : this.desktopItemsPerView;
            if (this.options.itemsPerView !== newItemsPerView) {
                this.options.itemsPerView = newItemsPerView;
                this.currentPage = 0;
                if (this.slidesCount) {
                    this.computePages();
                    this.updateSlidesWidth();
                    if (this.options.pagerType === 'dots') {
                        this.initDotsPager();
                    }
                    this.goToPage(0, false);
                    this.updatePagerUI();
                }
            }
        }
        
        updateSlideStep() {
            if (!this.slides.length) return;
            const firstSlide = this.slides[0];
            const style = getComputedStyle(firstSlide);
            const marginRight = parseFloat(style.marginRight) || 0;
            const trackStyle = getComputedStyle(this.track);
            const gap = parseFloat(trackStyle.gap) || 0;
            const slideWidth = firstSlide.getBoundingClientRect().width;
            this.slideStep = slideWidth + Math.max(marginRight, gap);
        }
        
        computePages() {
            this.pagesCount = Math.ceil(this.slidesCount / this.options.itemsPerView);
            if (!this.options.loop && this.currentPage >= this.pagesCount) {
                this.currentPage = Math.max(0, this.pagesCount - 1);
            }
            if (this.totalPageSpan) this.totalPageSpan.innerText = this.pagesCount;
        }
        
        updateSlidesWidth() {
            this.containerWidth = this.container.clientWidth;
            if (this.containerWidth === 0) return;
            const slideWidthRaw = this.containerWidth / this.options.itemsPerView;
            this.slides.forEach(slide => {
                slide.style.flex = `0 0 ${slideWidthRaw}px`;
                slide.style.width = `${slideWidthRaw}px`;
            });
            this.updateSlideStep();
            this.track.style.minWidth = `${this.slideStep * this.slidesCount}px`;
        }
        
        getPageOffset() {
            return this.slideStep * this.options.itemsPerView;
        }
        
        goToPage(page, withAnimation = true) {
            if (!this.options.loop) {
                page = Math.min(Math.max(0, page), this.pagesCount - 1);
            } else {
                page = ((page % this.pagesCount) + this.pagesCount) % this.pagesCount;
            }
            if (page === this.currentPage && Math.abs(this.currentTranslate + page * this.getPageOffset()) < 0.1) return;
            
            this.currentPage = page;
            const newTranslate = -page * this.getPageOffset();
            this.currentTranslate = newTranslate;
            
            this.track.style.transition = withAnimation ? 'transform 0.4s cubic-bezier(0.2, 0.9, 0.4, 1.1)' : 'none';
            this.track.style.transform = `translateX(${newTranslate}px)`;
            if (!withAnimation) this.track.offsetHeight;
            if (withAnimation) setTimeout(() => { if (this.track) this.track.style.transition = ''; }, 450);
            
            this.updatePagerUI();
            this.resetAutoSlideTimer();
        }
        
        nextPage() {
            if (this.options.loop) {
                this.goToPage(this.currentPage + 1, true);
            } else {
                if (this.currentPage < this.pagesCount - 1) this.goToPage(this.currentPage + 1, true);
            }
        }
        
        prevPage() {
            if (this.options.loop) {
                this.goToPage(this.currentPage - 1, true);
            } else {
                if (this.currentPage > 0) this.goToPage(this.currentPage - 1, true);
            }
        }
        
        initPager() {
            if (!this.pager) return;
            
            this.leftArrow = this.pager.querySelector('.pager-left-arrow');
            this.rightArrow = this.pager.querySelector('.pager-right-arrow');
            
            if (this.options.pagerType === 'numbers') {
                this.currentPageSpan = this.pager.querySelector('.current-page');
                this.totalPageSpan = this.pager.querySelector('.page-count');
                if (this.totalPageSpan) this.totalPageSpan.innerText = this.pagesCount;
            }
            
            if (this.leftArrow) {
                const newLeft = this.leftArrow.cloneNode(true);
                this.leftArrow.parentNode.replaceChild(newLeft, this.leftArrow);
                this.leftArrow = newLeft;
                this.leftArrow.addEventListener('click', (e) => {
                    e.preventDefault();
                    this.prevPage();
                });
            }
            if (this.rightArrow) {
                const newRight = this.rightArrow.cloneNode(true);
                this.rightArrow.parentNode.replaceChild(newRight, this.rightArrow);
                this.rightArrow = newRight;
                this.rightArrow.addEventListener('click', (e) => {
                    e.preventDefault();
                    this.nextPage();
                });
            }
        }
        
        initDotsPager() {
            if (!this.pager) return;
            let dotsContainer = this.pager.querySelector('.pager-dots-container');
            if (!dotsContainer) {
                dotsContainer = document.createElement('div');
                dotsContainer.className = 'pager-dots-container';
                const leftArrow = this.pager.querySelector('.pager-left-arrow');
                const rightArrow = this.pager.querySelector('.pager-right-arrow');
                if (leftArrow && rightArrow) {
                    leftArrow.insertAdjacentElement('afterend', dotsContainer);
                } else {
                    this.pager.appendChild(dotsContainer);
                }
            }
            this.dotsContainer = dotsContainer;
            this.generateDots();
        }
        
        generateDots() {
            if (!this.dotsContainer) return;
            this.dotsContainer.innerHTML = '';
            this.dotItems = [];
            for (let i = 0; i < this.pagesCount; i++) {
                const dot = document.createElement('div');
                dot.classList.add('pager-dot');
                if (i === this.currentPage) dot.classList.add('active');
                dot.addEventListener('click', (e) => {
                    e.preventDefault();
                    this.goToPage(i, true);
                });
                this.dotsContainer.appendChild(dot);
                this.dotItems.push(dot);
            }
        }
        
        updatePagerUI() {
            if (!this.pager) return;
            if (this.options.pagerType === 'dots') {
                if (this.dotItems.length !== this.pagesCount) {
                    this.generateDots();
                } else {
                    this.dotItems.forEach((dot, idx) => {
                        if (idx === this.currentPage) dot.classList.add('active');
                        else dot.classList.remove('active');
                    });
                }
                if (!this.options.loop) {
                    if (this.leftArrow) {
                        if (this.currentPage === 0) this.leftArrow.classList.add('disabled');
                        else this.leftArrow.classList.remove('disabled');
                    }
                    if (this.rightArrow) {
                        if (this.currentPage === this.pagesCount - 1) this.rightArrow.classList.add('disabled');
                        else this.rightArrow.classList.remove('disabled');
                    }
                } else {
                    if (this.leftArrow) this.leftArrow.classList.remove('disabled');
                    if (this.rightArrow) this.rightArrow.classList.remove('disabled');
                }
            } else {
                if (this.currentPageSpan) this.currentPageSpan.innerText = this.currentPage + 1;
                if (this.totalPageSpan) this.totalPageSpan.innerText = this.pagesCount;
                if (!this.options.loop) {
                    if (this.leftArrow) {
                        if (this.currentPage === 0) this.leftArrow.classList.add('disabled');
                        else this.leftArrow.classList.remove('disabled');
                    }
                    if (this.rightArrow) {
                        if (this.currentPage === this.pagesCount - 1) this.rightArrow.classList.add('disabled');
                        else this.rightArrow.classList.remove('disabled');
                    }
                } else {
                    if (this.leftArrow) this.leftArrow.classList.remove('disabled');
                    if (this.rightArrow) this.rightArrow.classList.remove('disabled');
                }
            }
        }
        
        bindEvents() {
            this.track.addEventListener('mousedown', this.onDragStart.bind(this));
            window.addEventListener('mousemove', this.onDragMove.bind(this));
            window.addEventListener('mouseup', this.onDragEnd.bind(this));
            this.track.addEventListener('touchstart', this.onTouchStart.bind(this), { passive: false });
            window.addEventListener('touchmove', this.onTouchMove.bind(this), { passive: false });
            window.addEventListener('touchend', this.onTouchEnd.bind(this));
            this.track.addEventListener('dragstart', (e) => e.preventDefault());
        }
        
        onDragStart(e) {
            if (this.pagesCount <= 1) return;
            e.preventDefault();
            this.isDragging = true;
            this.dragStartX = e.clientX;
            this.track.style.transition = 'none';
            this.track.style.cursor = 'grabbing';
            document.body.style.userSelect = 'none';
        }
        
        onDragMove(e) {
            if (!this.isDragging) return;
            e.preventDefault();
            const deltaX = e.clientX - this.dragStartX;
            let newTranslate = this.currentTranslate + deltaX;
            if (!this.options.loop) {
                const maxRight = 0;
                const maxLeft = -(this.pagesCount - 1) * this.getPageOffset();
                newTranslate = Math.min(maxRight, Math.max(maxLeft, newTranslate));
            }
            this.track.style.transform = `translateX(${newTranslate}px)`;
            this.dragDelta = deltaX;
        }
        
        onDragEnd(e) {
            if (!this.isDragging) {
                if (this.track) this.track.style.cursor = 'grab';
                return;
            }
            this.isDragging = false;
            document.body.style.userSelect = '';
            const movedPercent = Math.abs(this.dragDelta) / this.getPageOffset();
            if (movedPercent >= this.options.threshold) {
                if (this.dragDelta > 0) this.prevPage();
                else if (this.dragDelta < 0) this.nextPage();
                else this.goToPage(this.currentPage, true);
            } else {
                this.goToPage(this.currentPage, true);
            }
            this.track.style.cursor = 'grab';
            this.dragDelta = 0;
        }
        
        onTouchStart(e) {
            if (this.pagesCount <= 1) return;
            const touch = e.touches[0];
            this.dragStartX = touch.clientX;
            this.isDragging = true;
            this.track.style.transition = 'none';
            e.preventDefault();
        }
        
        onTouchMove(e) {
            if (!this.isDragging) return;
            const touch = e.touches[0];
            const deltaX = touch.clientX - this.dragStartX;
            let newTranslate = this.currentTranslate + deltaX;
            if (!this.options.loop) {
                const maxRight = 0;
                const maxLeft = -(this.pagesCount - 1) * this.getPageOffset();
                newTranslate = Math.min(maxRight, Math.max(maxLeft, newTranslate));
            }
            this.track.style.transform = `translateX(${newTranslate}px)`;
            this.dragDelta = deltaX;
            e.preventDefault();
        }
        
        onTouchEnd(e) {
            if (!this.isDragging) {
                if (this.track) this.track.style.cursor = 'grab';
                return;
            }
            this.isDragging = false;
            const movedPercent = Math.abs(this.dragDelta) / this.getPageOffset();
            if (movedPercent >= this.options.threshold) {
                if (this.dragDelta > 0) this.prevPage();
                else if (this.dragDelta < 0) this.nextPage();
                else this.goToPage(this.currentPage, true);
            } else {
                this.goToPage(this.currentPage, true);
            }
            this.dragDelta = 0;
            if (this.track) this.track.style.cursor = 'grab';
        }
        
        bindResize() {
            let resizeTimer;
            window.addEventListener('resize', () => {
                if (resizeTimer) clearTimeout(resizeTimer);
                resizeTimer = setTimeout(() => {
                    if (!this.container) return;
                    const oldItems = this.options.itemsPerView;
                    this.applyResponsiveItemsPerView();
                    const itemsChanged = (oldItems !== this.options.itemsPerView);
                    this.updateSlidesWidth();
                    this.computePages();
                    if (itemsChanged && this.options.pagerType === 'dots') {
                        this.initDotsPager();
                    } else if (this.options.pagerType === 'numbers' && this.totalPageSpan) {
                        this.totalPageSpan.innerText = this.pagesCount;
                    }
                    if (!this.options.loop && this.currentPage >= this.pagesCount) {
                        this.currentPage = Math.max(0, this.pagesCount - 1);
                    }
                    this.goToPage(this.currentPage, false);
                    this.updatePagerUI();
                }, 100);
            });
        }
        
        startAutoSlide() {
            if (this.autoSlideTimer) clearInterval(this.autoSlideTimer);
            this.autoSlideTimer = setInterval(() => {
                if (this.options.loop) {
                    this.nextPage();
                } else {
                    if (this.currentPage < this.pagesCount - 1) this.nextPage();
                }
            }, this.options.interval);
        }
        
        resetAutoSlideTimer() {
            if (this.options.autoSlide && this.autoSlideTimer) {
                clearInterval(this.autoSlideTimer);
                this.startAutoSlide();
            }
        }
    }
    
    function initAllSliders() {
        document.querySelectorAll('[id^="slider-"]').forEach(container => {
            if (container.dataset.sliderInited === 'true') return;
            const sliderId = container.id;
            const baseId = sliderId.replace('slider-', '');
            const pager = document.getElementById(`pager-${baseId}`);
            const itemsPerView = parseInt(container.dataset.itemsPerView, 10) || 1;
            const loop = container.dataset.loop === 'true';
            const autoSlide = container.dataset.autoSlide === 'true';
            const interval = parseInt(container.dataset.interval, 10) || 5000;
            const pagerType = container.dataset.pagerType === 'dots' ? 'dots' : 'numbers';
            
            new Slider(container, {
                itemsPerView,
                loop,
                autoSlide,
                interval,
                pagerType,
                pagerElement: pager || null
            });
            container.dataset.sliderInited = 'true';
        });
    }
    
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initAllSliders);
    } else {
        initAllSliders();
    }
})();
