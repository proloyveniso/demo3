(function(){
'use strict';

/* ── Mobile nav ──────────────────────────────────── */
var toggle = document.querySelector('.nav__toggle');
var mobile = document.getElementById('nav-mobile');
if (toggle && mobile) {
  toggle.addEventListener('click', function(){
    var open = mobile.classList.toggle('is-open');
    toggle.setAttribute('aria-expanded', String(open));
    toggle.textContent = open ? 'Close' : 'Menu';
  });
  mobile.querySelectorAll('a').forEach(function(a){
    a.addEventListener('click', function(){
      mobile.classList.remove('is-open');
      toggle.setAttribute('aria-expanded', 'false');
      toggle.textContent = 'Menu';
    });
  });
}

/* ── Theme toggle ────────────────────────────────── */
/* Dark is the default. The <head> script applies a saved "light" choice
   before first paint; this wires the header button and keeps it in sync. */
var root = document.documentElement;
var themeMeta = document.querySelector('meta[name="theme-color"]');
function applyTheme(light){
  if (light) root.setAttribute('data-theme', 'light'); else root.removeAttribute('data-theme');
  if (themeMeta) themeMeta.setAttribute('content', light ? '#ffffff' : '#111111');
  document.querySelectorAll('.theme-toggle').forEach(function(b){
    var label = light ? 'Switch to dark theme' : 'Switch to light theme';
    b.setAttribute('aria-pressed', String(light));
    b.setAttribute('aria-label', label);
    b.setAttribute('title', label);
  });
  try { document.dispatchEvent(new CustomEvent('veniso:theme', {detail: {light: light}})); } catch (e) {}
}
applyTheme(root.getAttribute('data-theme') === 'light');
document.querySelectorAll('.theme-toggle').forEach(function(b){
  b.addEventListener('click', function(){
    var light = root.getAttribute('data-theme') !== 'light';
    applyTheme(light);
    try { localStorage.setItem('veniso-theme', light ? 'light' : 'dark'); } catch (e) {}
  });
});
/* keep several open tabs in step */
window.addEventListener('storage', function(e){
  if (e.key === 'veniso-theme') applyTheme(e.newValue === 'light');
});

/* ── Nav scrolled state ──────────────────────────── */
var nav = document.getElementById('site-nav');
function onScroll(){
  if(nav) nav.classList.toggle('scrolled', window.scrollY > 40);
  var prog = document.getElementById('progress');
  if(prog){
    var scrolled = window.scrollY;
    var total = document.documentElement.scrollHeight - window.innerHeight;
    var pct = total > 0 ? (scrolled / total * 100) : 0;
    prog.style.width = pct + '%';
    prog.setAttribute('aria-valuenow', Math.round(pct));
  }
}
window.addEventListener('scroll', onScroll, {passive:true});
onScroll();

/* ── Reveal on scroll ────────────────────────────── */
if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
  var io = new IntersectionObserver(function(entries){
    entries.forEach(function(en){
      if (en.isIntersecting) {
        en.target.classList.add('is-in');
        io.unobserve(en.target);
      }
    });
  }, {threshold: 0.1, rootMargin: '0px 0px -36px 0px'});
  document.querySelectorAll('.reveal').forEach(function(el){ io.observe(el); });
} else {
  document.querySelectorAll('.reveal').forEach(function(el){ el.classList.add('is-in'); });
}

/* ── Counter animation ───────────────────────────── */
/* Counts up to the number already written in the element, then puts the
   original text back, so "15Bn+", "49,247" and "99.99%" all end exactly right. */
function animateCount(el){
  var final = el.textContent;
  var m = final.match(/^([^0-9]*)([0-9][0-9,]*(?:\.[0-9]+)?)(.*)$/);
  if(!m) return;
  var prefix = m[1], numText = m[2], suffix = m[3];
  var target = parseFloat(numText.replace(/,/g, ''));
  if(!target) return;
  var decimals = numText.indexOf('.') !== -1 ? numText.split('.')[1].length : 0;
  var commas = numText.indexOf(',') !== -1;
  var duration = 1600, startTime = null;
  function fmt(v){
    var s = v.toFixed(decimals);
    return commas ? Number(s).toLocaleString('en-US', {minimumFractionDigits: decimals, maximumFractionDigits: decimals}) : s;
  }
  function step(ts){
    if(!startTime) startTime = ts;
    var p = Math.min((ts - startTime) / duration, 1);
    var eased = 1 - Math.pow(1 - p, 3);
    el.textContent = prefix + fmt(target * eased) + suffix;
    if(p < 1) requestAnimationFrame(step);
    else el.textContent = final;
  }
  requestAnimationFrame(step);
}

var countEls = document.querySelectorAll('[data-count]');
var reduceMotion = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
if ('IntersectionObserver' in window && !reduceMotion) {
  var counterIO = new IntersectionObserver(function(entries){
    entries.forEach(function(en){
      if(en.isIntersecting){
        animateCount(en.target);
        counterIO.unobserve(en.target);
      }
    });
  }, {threshold: 0.5});
  countEls.forEach(function(el){ counterIO.observe(el); });
}

/* ── Footer year ─────────────────────────────────── */
var yr = document.getElementById('year');
if(yr) yr.textContent = new Date().getFullYear();

/* ── Contact form (from version 2) ─────────────── */
  /* ---------- Contact form ---------- */
  var form = document.getElementById('contact-form');
  if (form) {

  /*
   * FORM SERVICE: GitHub Pages cannot receive form posts.
   * Paste the endpoint of a form service here (for example Formspree,
   * Basin, Getform or your own API) to post enquiries straight to your inbox.
   * While it is empty, the form opens the visitor's email app with the
   * enquiry filled in, addressed to the address below.
   */
  var FORM_ENDPOINT = '';           // e.g. 'https://formspree.io/f/xxxxxxx'
  var SALES_EMAIL = 'business@veniso.com';

  // Pre-tick a product when arriving from a product page: contact.html?product=mtruss
  var params = new URLSearchParams(window.location.search);
  var preset = params.get('product');
  if (preset) {
    var box = form.querySelector('input[name="products"][value="' + preset.replace(/[^a-z0-9-]/gi, '') + '"]');
    if (box) box.checked = true;
  }

  var status = document.getElementById('form-status');
  function show(msg, ok) {
    status.textContent = msg;
    status.className = 'form-status ' + (ok ? 'ok' : 'err');
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!form.checkValidity()) { form.reportValidity(); return; }
    if (form.website && form.website.value) return; // honeypot

    var data = new FormData(form);
    var products = data.getAll('products');
    var lines = [
      'Name: ' + data.get('name'),
      'Work email: ' + data.get('email'),
      'Company / operator: ' + data.get('company'),
      'Country: ' + (data.get('country') || '-'),
      'Role: ' + (data.get('role') || '-'),
      'Interested in: ' + (products.length ? products.join(', ') : 'Not sure yet'),
      'Timeline: ' + (data.get('timeline') || '-'),
      '',
      data.get('message') || ''
    ];

    if (FORM_ENDPOINT) {
      var btn = form.querySelector('button[type="submit"]');
      btn.disabled = true;
      fetch(FORM_ENDPOINT, {
        method: 'POST',
        headers: { 'Accept': 'application/json' },
        body: data
      }).then(function (r) {
        if (!r.ok) throw new Error('bad status');
        form.reset();
        show('Thanks. Your enquiry has been sent to the VENISO team.', true);
      }).catch(function () {
        show('Something went wrong sending the form. Please email ' + SALES_EMAIL + ' instead.', false);
      }).then(function () { btn.disabled = false; });
      return;
    }

    var subject = 'Website enquiry: ' + (products.length ? products.join(', ') : 'General') + ' (' + data.get('company') + ')';
    window.location.href = 'mailto:' + SALES_EMAIL +
      '?subject=' + encodeURIComponent(subject) +
      '&body=' + encodeURIComponent(lines.join('\n'));
    show('Your email app should open with the enquiry filled in. If it does not, please write to ' + SALES_EMAIL + '.', true);
  });
  }

})();
