/*!
 * SIB Subscription - monthly "official accreditation" payment through Paddle (SANDBOX).
 *   SIBSub.init(supabase, { lang:'ar' })
 *   await SIBSub.renderMine(el, user)   // private box in the member's own profile; stays hidden if the admin has not accepted an official request
 * The payment result is confirmed on the server (paddle-webhook Edge Function), never from this page.
 */
(function (global) {
  'use strict';

  var CLIENT_TOKEN = 'test_2f2943b351958b2a08e9169c019';   // public client-side token (sandbox)
  var PRICE_ID = 'PUT_PRICE_ID_HERE';                        // Paddle price id, starts with pri_
  var ENV = 'sandbox';                                       // change to 'production' when going live

  var sb = null, lang = 'ar', ready = null;

  var T = {
    ar: {
      title: 'اشتراكي: الاعتماد الرسمي', price: '10 دولار شهريا (≈ 99 درهم)',
      awaiting: 'تم قبول طلبك. خلص الاشتراك الشهري باش تتفعل شارة الاعتماد الرسمي.',
      pay: 'خلص الآن', active: 'الاشتراك نشط', until: 'نشط حتى', past: 'وقع مشكل في الدفع. الشارة كتبقى حتى', pastEnd: 'وبعدها كتتخبا. حدّث وسيلة الدفع من رابط الإيميل ديال Paddle.',
      canceled: 'الاشتراك ملغى. الشارة كتبقى نشطة حتى', canceledOver: 'الاشتراك سالى. بغيتي تجدد؟', renew: 'اشترك من جديد',
      manage: 'لإلغاء الاشتراك أو تغيير وسيلة الدفع، استعمل الرابط اللي في إيميل Paddle.',
      waiting: 'كنتأكدو من الدفع...', error: 'وقع خطأ. عاود مرة أخرى.', notReady: 'الدفع غير جاهز دابا.'
    },
    en: {
      title: 'My subscription: official accreditation', price: '$10 per month (≈ 99 MAD)',
      awaiting: 'Your request was accepted. Pay the monthly subscription to activate the official accreditation badge.',
      pay: 'Pay now', active: 'Subscription active', until: 'Active until', past: 'There was a payment problem. Your badge stays until', pastEnd: 'then it is hidden. Update your payment method from the Paddle email link.',
      canceled: 'Subscription canceled. Your badge stays active until', canceledOver: 'Subscription ended. Renew?', renew: 'Subscribe again',
      manage: 'To cancel or change your payment method, use the link in the Paddle email.',
      waiting: 'Confirming the payment...', error: 'Something went wrong. Try again.', notReady: 'Payment is not ready yet.'
    }
  };
  function t(k) { return (T[lang] || T.en)[k] || T.en[k] || k; }

  function el(tag, attrs, text) {
    var n = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) { n.setAttribute(k, attrs[k]); });
    if (text != null) n.textContent = text;
    return n;
  }
  function fmt(d) { try { return new Date(d).toLocaleDateString(lang === 'ar' ? 'ar-MA-u-nu-latn' : lang); } catch (e) { return String(d).slice(0, 10); } }

  function injectCss() {
    if (document.getElementById('sib-sub-css')) return;
    var s = document.createElement('style');
    s.id = 'sib-sub-css';
    s.textContent =
      '.sib-sub{margin:0 0 16px;padding:16px;border:1px solid #cfe3e4;border-radius:18px;background:#fff;box-shadow:0 6px 18px rgba(11,91,99,.08)}' +
      '.sib-sub h3{margin:0 0 6px;color:#0a4f57;font-size:1.05rem}' +
      '.sib-sub p{margin:6px 0;line-height:1.6;color:#10263d}.sib-sub .m{color:#4b6a70;font-size:.9rem}' +
      '.sib-sub .pr{font-weight:700;color:#0f7480}' +
      '.sib-sub button{margin-top:8px;padding:12px 18px;border:0;border-radius:12px;background:#0f7480;color:#fff;font:inherit;font-weight:700;cursor:pointer}' +
      '.sib-sub button:disabled{opacity:.6}';
    document.head.appendChild(s);
  }

  function loadPaddle() {
    if (ready) return ready;
    ready = new Promise(function (resolve, reject) {
      function boot() {
        try {
          if (ENV === 'sandbox') global.Paddle.Environment.set('sandbox');
          global.Paddle.Initialize({ token: CLIENT_TOKEN });
          resolve(global.Paddle);
        } catch (e) { reject(e); }
      }
      if (global.Paddle) return boot();
      var s = document.createElement('script');
      s.src = 'https://cdn.paddle.com/paddle/v2/paddle.js';
      s.onload = boot; s.onerror = function () { reject(new Error('paddle.js failed')); };
      document.head.appendChild(s);
    });
    return ready;
  }

  async function readRow(userId) {
    var r = await sb.from('sib_subscriptions').select('status, current_period_end, grace_until').eq('user_id', userId).maybeSingle();
    return r && r.data ? r.data : null;
  }

  async function renderMine(container, user) {
    if (!sb || !container || !user) return;
    injectCss();
    var row;
    try { row = await readRow(user.id); } catch (e) { row = null; }
    container.replaceChildren();
    if (!row) { container.hidden = true; return; }
    container.hidden = false;

    var now = Date.now();
    var box = el('div', { class: 'sib-sub' });
    box.appendChild(el('h3', {}, t('title')));
    var canPay = false;
    if (row.status === 'awaiting_payment') {
      box.appendChild(el('p', {}, t('awaiting'))); canPay = true;
    } else if (row.status === 'active') {
      box.appendChild(el('p', {}, '✓ ' + t('active') + (row.current_period_end ? ' · ' + t('until') + ' ' + fmt(row.current_period_end) : '')));
      box.appendChild(el('p', { class: 'm' }, t('manage')));
    } else if (row.status === 'past_due') {
      box.appendChild(el('p', {}, '⚠ ' + t('past') + ' ' + (row.grace_until ? fmt(row.grace_until) : '') + ' ' + t('pastEnd')));
    } else if (row.status === 'canceled' && row.current_period_end && new Date(row.current_period_end).getTime() > now) {
      box.appendChild(el('p', {}, t('canceled') + ' ' + fmt(row.current_period_end)));
      canPay = false;
    } else {
      box.appendChild(el('p', {}, t('canceledOver'))); canPay = true;
    }
    if (canPay) {
      box.appendChild(el('p', { class: 'pr' }, t('price')));
      var btn = el('button', { type: 'button' }, row.status === 'awaiting_payment' ? t('pay') : t('renew'));
      btn.addEventListener('click', function () { startCheckout(btn, container, user); });
      box.appendChild(btn);
    }
    container.appendChild(box);
  }

  async function startCheckout(btn, container, user) {
    if (!PRICE_ID || PRICE_ID.indexOf('pri_') !== 0) { global.alert(t('notReady')); return; }
    btn.disabled = true;
    try {
      var P = await loadPaddle();
      P.Update({
        eventCallback: function (e) {
          if (e && e.name === 'checkout.completed') waitForActivation(container, user);
        }
      });
      P.Checkout.open({
        items: [{ priceId: PRICE_ID, quantity: 1 }],
        customer: user.email ? { email: user.email } : undefined,
        customData: { user_id: user.id },
        settings: { displayMode: 'overlay', locale: lang === 'fr' ? 'fr' : 'en' }
      });
    } catch (e) { global.alert(t('error')); }
    btn.disabled = false;
  }

  // the webhook updates the row a moment after payment: check a few times, then redraw
  async function waitForActivation(container, user) {
    container.replaceChildren(el('div', { class: 'sib-sub' }, t('waiting')));
    for (var i = 0; i < 15; i++) {
      await new Promise(function (r) { setTimeout(r, 2000); });
      var row = null;
      try { row = await readRow(user.id); } catch (e) { row = null; }
      if (row && row.status === 'active') break;
    }
    await renderMine(container, user);
  }

  global.SIBSub = {
    init: function (client, o) { sb = client; lang = (o && o.lang) || 'ar'; },
    renderMine: renderMine
  };
})(window);
