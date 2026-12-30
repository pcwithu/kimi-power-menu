/* kimi-power-menu v1.0.0
 * Adds a power menu (reload page / restart / quit) to the Kimi Code sidebar.
 * Injected into resources/desktop-dist/boot.js. No dependencies.
 */
;(function () {
  'use strict'
  if (window.__kimiPowerMenu) return

  var VERSION = '1.0.0'
  var BTN_ID = 'kimi-power-menu-btn'
  var LAYER_ID = 'kimi-power-menu-layer'
  var TOAST_ID = 'kimi-power-menu-toast'
  var STYLE_ID = 'kimi-power-menu-style'

  var ICON_POWER = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v9"/><path d="M6.6 6.6a8 8 0 1 0 10.8 0"/></svg>'
  var ICON_RELOAD = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12a9 9 0 1 1-2.64-6.36"/><path d="M21 3v6h-6"/></svg>'
  var ICON_RESTART = '<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 2.64-6.36"/><path d="M3 3v6h6"/></svg>'

  var PAGE_CSS = [
    '#' + BTN_ID + '{width:var(--icon-button-sm,26px);height:var(--icon-button-sm,26px);flex:none;display:inline-flex;align-items:center;justify-content:center;padding:0;border:0;border-radius:var(--radius-sm,6px);background:transparent;color:var(--color-text-faint,rgba(128,128,128,.7));cursor:pointer;transition:background-color .15s ease,color .15s ease}',
    '#' + BTN_ID + ':hover{background:var(--color-hover,rgba(128,128,128,.12));color:var(--color-accent,#4d6bfe)}',
    '#' + BTN_ID + ':focus-visible{outline:2px solid var(--color-accent,#4d6bfe);outline-offset:1px}',
    '#' + BTN_ID + ' svg{width:var(--p-ic-md,16px);height:var(--p-ic-md,16px);display:block}',
  ].join('\n')

  var SHADOW_CSS = [
    ':host{all:initial}',
    '.kpm-layer{position:absolute;inset:0;pointer-events:auto;font-family:var(--font-ui,system-ui,-apple-system,"Segoe UI","Microsoft YaHei",sans-serif);font-size:13px;line-height:1.4;color:var(--color-text,CanvasText);-webkit-font-smoothing:antialiased}',
    '.kpm-backdrop{position:absolute;inset:0}',
    '.kpm-menu{position:absolute;min-width:184px;padding:4px;border-radius:var(--radius-lg,12px);background:var(--color-menu-bg,Canvas);border:1px solid var(--color-line,rgba(128,128,128,.2));box-shadow:var(--shadow-menu,0 6px 18px rgba(0,0,0,.16));box-sizing:border-box;display:flex;flex-direction:column;gap:1px}',
    '.kpm-item{display:flex;align-items:center;gap:8px;width:100%;padding:8px 10px;border:0;border-radius:8px;background:transparent;color:inherit;font:inherit;text-align:left;cursor:pointer;white-space:nowrap;box-sizing:border-box}',
    '.kpm-item:hover:not(:disabled){background:var(--color-hover,rgba(128,128,128,.12))}',
    '.kpm-item:focus-visible{outline:2px solid var(--color-accent,#4d6bfe);outline-offset:-2px}',
    '.kpm-item:disabled{opacity:.42;cursor:default}',
    '.kpm-item svg{flex:none;width:16px;height:16px;opacity:.82}',
    '.kpm-item--danger:hover:not(:disabled){color:#e5484d}',
    '.kpm-sep{height:1px;margin:4px 2px;background:var(--color-line,rgba(128,128,128,.2))}',
    '.kpm-dialog-backdrop{position:absolute;inset:0;background:rgba(0,0,0,.32);display:flex;align-items:center;justify-content:center}',
    '.kpm-dialog{width:320px;max-width:calc(100vw - 48px);padding:18px 18px 14px;border-radius:var(--radius-lg,12px);background:var(--color-menu-bg,Canvas);border:1px solid var(--color-line,rgba(128,128,128,.2));box-shadow:var(--shadow-menu,0 6px 18px rgba(0,0,0,.2));box-sizing:border-box}',
    '.kpm-dialog h3{margin:0 0 8px;font-size:14px;font-weight:600}',
    '.kpm-dialog p{margin:0 0 16px;font-size:13px;line-height:1.5;color:var(--color-text-muted,rgba(128,128,128,.95))}',
    '.kpm-actions{display:flex;justify-content:flex-end;gap:8px}',
    '.kpm-btn{padding:6px 14px;border-radius:8px;border:1px solid var(--color-line,rgba(128,128,128,.28));background:transparent;color:inherit;font:inherit;cursor:pointer}',
    '.kpm-btn:hover{background:var(--color-hover,rgba(128,128,128,.12))}',
    '.kpm-btn--primary{background:var(--color-accent,#4d6bfe);border-color:transparent;color:#fff}',
    '.kpm-btn--primary:hover{background:var(--color-accent,#4d6bfe);filter:brightness(1.08)}',
  ].join('\n')

  var TOAST_CSS = [
    ':host{all:initial}',
    '.kpm-toast{position:fixed;left:50%;bottom:28px;transform:translateX(-50%);padding:8px 14px;border-radius:999px;background:var(--color-menu-bg,Canvas);border:1px solid var(--color-line,rgba(128,128,128,.2));box-shadow:var(--shadow-menu,0 6px 18px rgba(0,0,0,.18));font-family:var(--font-ui,system-ui,-apple-system,"Segoe UI","Microsoft YaHei",sans-serif);font-size:13px;line-height:1.4;color:var(--color-text,CanvasText);white-space:nowrap;opacity:0;transition:opacity .18s ease;pointer-events:none}',
    '.kpm-toast.kpm-show{opacity:1}',
  ].join('\n')

  var state = { menuOpen: false, dialogOpen: false }
  var rafPending = false
  var toastTimer = 0
  var observer = null

  function bridge() {
    var d = window.kimiDesktop
    return d && typeof d.powerMenu === 'function' ? d : null
  }

  function el(tag, cls) {
    var node = document.createElement(tag)
    if (cls) node.className = cls
    return node
  }

  function onKey(e) {
    if (e.key !== 'Escape') return
    if (state.dialogOpen) {
      e.preventDefault()
      e.stopPropagation()
      closeDialog()
    } else if (state.menuOpen) {
      e.preventDefault()
      e.stopPropagation()
      closeMenu()
    }
  }

  /* ---------- style ---------- */

  function ensureStyle() {
    if (document.getElementById(STYLE_ID)) return
    var st = document.createElement('style')
    st.id = STYLE_ID
    st.textContent = PAGE_CSS
    ;(document.head || document.documentElement).appendChild(st)
  }

  /* ---------- layer ---------- */

  function ensureLayer() {
    var host = document.getElementById(LAYER_ID)
    if (host && host.shadowRoot) return host
    host = document.createElement('div')
    host.id = LAYER_ID
    host.style.cssText = 'position:fixed;inset:0;z-index:2147483000;pointer-events:none'
    var sr = host.attachShadow({ mode: 'open' })
    var st = document.createElement('style')
    st.textContent = SHADOW_CSS
    sr.appendChild(st)
    document.body.appendChild(host)
    return host
  }

  function clearLayer(host) {
    var sr = host.shadowRoot
    while (sr.children.length > 1) sr.removeChild(sr.lastElementChild)
  }

  /* ---------- button ---------- */

  function ensureButton() {
    var footer = document.querySelector('.side-footer')
    if (!footer) return
    var btn = document.getElementById(BTN_ID)
    if (btn) {
      if (btn.isConnected) return
      btn.remove()
    }
    btn = document.createElement('button')
    btn.id = BTN_ID
    btn.type = 'button'
    btn.className = 'kpm-power-btn'
    btn.title = '电源菜单'
    btn.setAttribute('aria-label', '电源菜单')
    btn.setAttribute('aria-haspopup', 'menu')
    btn.innerHTML = ICON_POWER
    btn.addEventListener('click', function (e) {
      e.preventDefault()
      e.stopPropagation()
      if (state.menuOpen) closeMenu()
      else openMenu()
    })
    var settings = footer.querySelector('.side-footer-settings')
    if (settings && settings.parentNode) settings.parentNode.insertBefore(btn, settings)
    else footer.appendChild(btn)
  }

  function schedule() {
    if (rafPending) return
    rafPending = true
    requestAnimationFrame(function () {
      rafPending = false
      ensureButton()
    })
  }

  /* ---------- menu ---------- */

  function openMenu() {
    var host = ensureLayer()
    var sr = host.shadowRoot
    clearLayer(host)
    state.menuOpen = true

    var layer = el('div', 'kpm-layer')
    var backdrop = el('div', 'kpm-backdrop')
    backdrop.addEventListener('mousedown', function (e) {
      if (e.target !== backdrop) return
      e.preventDefault()
      closeMenu()
    })
    layer.appendChild(backdrop)

    var hasBridge = !!bridge()
    var menu = el('div', 'kpm-menu')
    menu.setAttribute('role', 'menu')
    menu.style.visibility = 'hidden'

    menu.appendChild(menuItem(ICON_RELOAD, '刷新页面', function () {
      closeMenu()
      location.reload()
    }, false, false))

    menu.appendChild(menuItem(ICON_RESTART, '重启 Kimi Code', function () {
      closeMenu()
      openDialog()
    }, !hasBridge, false))

    menu.appendChild(menuItem(ICON_POWER, '关闭 Kimi Code', function () {
      closeMenu()
      doQuit()
    }, !hasBridge, true))

    layer.appendChild(menu)
    sr.appendChild(layer)

    var btn = document.getElementById(BTN_ID)
    var rect = btn ? btn.getBoundingClientRect() : { left: 16, top: 16, bottom: 16 }
    var w = menu.offsetWidth
    var h = menu.offsetHeight
    var left = Math.min(Math.max(8, rect.left), window.innerWidth - w - 8)
    var top = rect.top - h - 8
    if (top < 8) top = Math.min(rect.bottom + 8, window.innerHeight - h - 8)
    menu.style.left = left + 'px'
    menu.style.top = top + 'px'
    menu.style.visibility = ''

    document.addEventListener('keydown', onKey, true)
    var first = menu.querySelector('.kpm-item:not(:disabled)')
    if (first) first.focus()
  }

  function menuItem(icon, label, onClick, disabled, danger) {
    var item = document.createElement('button')
    item.type = 'button'
    item.className = 'kpm-item' + (danger ? ' kpm-item--danger' : '')
    item.setAttribute('role', 'menuitem')
    item.innerHTML = icon
    var span = document.createElement('span')
    span.textContent = label
    item.appendChild(span)
    if (disabled) {
      item.disabled = true
      item.title = '仅 Kimi Code 桌面版支持'
    }
    item.addEventListener('click', function (e) {
      e.preventDefault()
      e.stopPropagation()
      if (disabled) return
      onClick()
    })
    return item
  }

  function closeMenu() {
    if (!state.menuOpen) return
    state.menuOpen = false
    var host = document.getElementById(LAYER_ID)
    if (host) clearLayer(host)
    document.removeEventListener('keydown', onKey, true)
  }

  /* ---------- dialog ---------- */

  function openDialog() {
    var host = ensureLayer()
    var sr = host.shadowRoot
    clearLayer(host)
    state.dialogOpen = true

    var layer = el('div', 'kpm-layer')
    var backdrop = el('div', 'kpm-dialog-backdrop')
    backdrop.addEventListener('mousedown', function (e) {
      if (e.target !== backdrop) return
      e.preventDefault()
      closeDialog()
    })

    var box = el('div', 'kpm-dialog')
    box.setAttribute('role', 'dialog')
    box.setAttribute('aria-modal', 'true')
    box.setAttribute('aria-label', '重启 Kimi Code')
    var h3 = document.createElement('h3')
    h3.textContent = '重启 Kimi Code'
    var p = document.createElement('p')
    p.textContent = '重启会中断正在进行的任务，确定要重启吗？'
    var actions = el('div', 'kpm-actions')
    var cancel = el('button', 'kpm-btn')
    cancel.type = 'button'
    cancel.textContent = '取消'
    cancel.addEventListener('click', function (e) {
      e.preventDefault()
      e.stopPropagation()
      closeDialog()
    })
    var ok = el('button', 'kpm-btn kpm-btn--primary')
    ok.type = 'button'
    ok.textContent = '重启'
    ok.addEventListener('click', function (e) {
      e.preventDefault()
      e.stopPropagation()
      closeDialog()
      doRestart()
    })
    actions.appendChild(cancel)
    actions.appendChild(ok)
    box.appendChild(h3)
    box.appendChild(p)
    box.appendChild(actions)
    backdrop.appendChild(box)
    layer.appendChild(backdrop)
    sr.appendChild(layer)

    document.addEventListener('keydown', onKey, true)
    ok.focus()
  }

  function closeDialog() {
    if (!state.dialogOpen) return
    state.dialogOpen = false
    var host = document.getElementById(LAYER_ID)
    if (host) clearLayer(host)
    document.removeEventListener('keydown', onKey, true)
  }

  /* ---------- actions ---------- */

  function doRestart() {
    var b = bridge()
    if (!b) return
    try { b.powerMenu('restart') } catch (e) { console.error('[kimi-power-menu] restart failed', e) }
    toast('正在重启 Kimi Code…', 4000)
  }

  function doQuit() {
    var b = bridge()
    if (!b) return
    try { b.powerMenu('quit') } catch (e) { console.error('[kimi-power-menu] quit failed', e) }
    toast('正在关闭 Kimi Code…', 4000)
  }

  /* ---------- toast ---------- */

  function toast(text, ms) {
    var host = document.getElementById(TOAST_ID)
    if (!host) {
      host = document.createElement('div')
      host.id = TOAST_ID
      host.style.cssText = 'position:fixed;inset:0;z-index:2147483001;pointer-events:none'
      var sr = host.attachShadow({ mode: 'open' })
      var st = document.createElement('style')
      st.textContent = TOAST_CSS
      var t = el('div', 'kpm-toast')
      sr.appendChild(st)
      sr.appendChild(t)
      document.body.appendChild(host)
    }
    var node = host.shadowRoot.querySelector('.kpm-toast')
    node.textContent = text
    node.classList.add('kpm-show')
    if (toastTimer) clearTimeout(toastTimer)
    toastTimer = setTimeout(function () {
      node.classList.remove('kpm-show')
      toastTimer = 0
    }, ms || 2500)
  }

  /* ---------- init ---------- */

  function init() {
    ensureStyle()
    ensureButton()
    if (typeof MutationObserver === 'function' && !observer) {
      observer = new MutationObserver(schedule)
      observer.observe(document.documentElement, { childList: true, subtree: true })
    }
    window.addEventListener('resize', function () {
      if (state.menuOpen) closeMenu()
      if (state.dialogOpen) closeDialog()
    })
  }

  window.__kimiPowerMenu = {
    version: VERSION,
    open: openMenu,
    close: closeMenu,
    toast: toast,
    _state: state,
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init)
  } else {
    init()
  }
})()
