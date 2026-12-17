/* message.js: sends the message form to the owner's own mail script, and says what happened */
(function () {
  'use strict';
  document.querySelectorAll('.write-me').forEach(function (form) {
    var told = form.querySelector('.told'), button = form.querySelector('button'), busy = false;
    var tell = function (text, bad) { told.textContent = text; told.classList.toggle('bad', !!bad); if (text) told.scrollIntoView({ block: 'nearest' }); };
    form.addEventListener('submit', function (e) {
      e.preventDefault(); if (busy) return;
      var d = {}; ['name', 'email', 'message', 'website'].forEach(function (k) { d[k] = form.elements[k].value.trim(); });
      if (!d.name || !d.message) { tell('Please fill in your name and a message.', true); form.elements[d.name ? 'message' : 'name'].focus(); return; }
      if (window.top !== window) { tell('Sending is switched off in the preview.'); return; }
      if (!form.dataset.to) { tell('This form isn’t connected to a mailbox yet.', true); return; }
      busy = true; button.disabled = true; tell('Sending…');
      var stop = new AbortController(), timer = setTimeout(function () { stop.abort(); }, 30000);
      // Plain text, because Google's scripts can't answer the extra question a browser asks before sending anything else
      fetch(form.dataset.to, { method: 'POST', body: JSON.stringify(d), signal: stop.signal }).then(function (r) { return r.json(); }).then(function (r) {
        if (r.ok) { form.reset(); tell('Thank you, ' + d.name + '. Your message is on its way to me.'); }
        else tell(r.full ? 'Too many messages have come in today. Please try again tomorrow.' : 'That didn’t go through. Please check your email address and try again.', true);
      }).catch(function () { tell('Your message couldn’t be sent. Your words are still here, so please try again in a moment.', true); })
        .then(function () { clearTimeout(timer); busy = false; button.disabled = false; });
    });
  });
})();
