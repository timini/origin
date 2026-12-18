/**
 * Self-contained vanilla ES script served at `/app.js`.
 * Keeps strict `script-src 'self'` CSP compliance (zero inline `<script>` tags)
 * and implements Modern Web Guidance `:user-invalid` + ARIA error synchronization
 * without unsafe `innerHTML` on dynamic data.
 */
export const ORIGIN_CLIENT_JS = `(function() {
  'use strict';

  // 1. Language switcher
  document.querySelectorAll('[data-set-locale]').forEach(function(btn) {
    btn.addEventListener('click', function() {
      var next = btn.getAttribute('data-set-locale');
      if (!next) return;
      var secure = window.location.protocol === 'https:' ? '; Secure' : '';
      document.cookie = 'origin_locale=' + next + '; path=/; max-age=31536000; SameSite=Lax' + secure;
      window.location.reload();
    });
  });

  // 2. Accessible :user-invalid + aria-invalid + aria-describedby live synchronization
  var announcer = document.createElement('div');
  announcer.setAttribute('aria-live', 'polite');
  announcer.className = 'visually-hidden';
  document.body.appendChild(announcer);

  var announceTimer = null;
  var announcedField = null;
  var flagged = new WeakSet();
  var announced = new WeakSet();
  var dirtyState = new WeakMap();
  var supportsUserInvalid = typeof CSS !== 'undefined' && CSS.supports && CSS.supports('selector(:user-invalid)');

  function linkError(el, shown) {
    var errorId = el.getAttribute('data-error');
    if (!errorId) return;
    var ids = (el.getAttribute('aria-describedby') || '').split(/\\s+/).filter(function(id) {
      return id && id !== errorId;
    });
    if (shown) ids.push(errorId);
    if (ids.length) el.setAttribute('aria-describedby', ids.join(' '));
    else el.removeAttribute('aria-describedby');
  }

  function spokenText(node) {
    var copy = node.cloneNode(true);
    copy.querySelectorAll('[aria-hidden="true"]').forEach(function(n) { n.remove(); });
    copy.querySelectorAll('[role="img"][aria-label]').forEach(function(n) {
      n.replaceWith(document.createTextNode(n.getAttribute('aria-label') + ': '));
    });
    return (copy.textContent || '').replace(/\\s+/g, ' ').trim();
  }

  function announceError(el) {
    var errorId = el.getAttribute('data-error');
    if (!errorId) return;
    var error = document.getElementById(errorId);
    if (!error) return;
    var label = el.labels && el.labels[0] ? spokenText(el.labels[0]) + ': ' : '';
    clearTimeout(announceTimer);
    announcer.textContent = '';
    announcedField = el;
    announceTimer = setTimeout(function() {
      announcer.textContent = label + spokenText(error);
    }, 500);
  }

  function isFieldInvalid(el) {
    if (supportsUserInvalid) {
      try { return el.matches(':user-invalid'); } catch (_) {}
    }
    var st = dirtyState.get(el);
    return Boolean(st && st.hasBlurred && el.validity && !el.validity.valid);
  }

  function syncFieldAria(el, announce) {
    if (!el || !el.matches || !el.matches('input, select, textarea')) return;
    if (el.type === 'search' || !el.form) return;
    var invalid = isFieldInvalid(el);
    if (!supportsUserInvalid && dirtyState.get(el) && dirtyState.get(el).hasBlurred) {
      el.classList.toggle('user-invalid-fallback', invalid);
    }
    if (invalid) {
      if (announce && !announced.has(el)) {
        announceError(el);
        announced.add(el);
      }
      el.setAttribute('aria-invalid', 'true');
      linkError(el, true);
      flagged.add(el);
    } else if (flagged.has(el) || el.getAttribute('aria-invalid') !== 'true') {
      el.setAttribute('aria-invalid', 'false');
      linkError(el, false);
      flagged.delete(el);
      announced.delete(el);
      if (announcedField === el) {
        clearTimeout(announceTimer);
        announcer.textContent = '';
      }
    }
  }

  document.querySelectorAll('.origin-form input, .origin-form select, .origin-form textarea').forEach(function(el) {
    el.setAttribute('aria-invalid', 'false');
  });

  document.addEventListener('input', function(e) {
    var t = e.target;
    if (!t || !t.matches || !t.matches('.origin-form input, .origin-form select, .origin-form textarea')) return;
    var st = dirtyState.get(t) || { hasInteracted: false, hasBlurred: false };
    st.hasInteracted = true;
    dirtyState.set(t, st);
    if (t.getAttribute('aria-invalid') === 'true' || st.hasBlurred) syncFieldAria(t, false);
  });

  document.addEventListener('blur', function(e) {
    var t = e.target;
    if (!t || !t.matches || !t.matches('.origin-form input, .origin-form select, .origin-form textarea')) return;
    var st = dirtyState.get(t) || { hasInteracted: false, hasBlurred: false };
    st.hasBlurred = true;
    dirtyState.set(t, st);
    syncFieldAria(t, true);
  }, true);

  document.addEventListener('change', function(e) {
    var t = e.target;
    if (!t || !t.matches || !t.matches('.origin-form input, .origin-form select, .origin-form textarea')) return;
    syncFieldAria(t, true);
  }, true);

  function setStatus(el, msg, tone) {
    if (!el) return;
    el.textContent = '';
    var strong = document.createElement('strong');
    strong.style.color = tone === 'error' ? 'var(--stamp-red)' : tone === 'success' ? 'var(--stamp-blue)' : 'var(--ink-soft)';
    strong.textContent = msg;
    el.appendChild(strong);
  }

  // 3. Verify page: MusicBrainz lookup + Claim form
  var mbInp = document.getElementById('mb-lookup-input');
  var mbBtn = document.getElementById('mb-lookup-btn');
  var mbOut = document.getElementById('mb-lookup-results');
  var claimForm = document.getElementById('verify-claim-form');
  var claimStatus = document.getElementById('claim-form-status');
  var receiptMeta = document.getElementById('claim-receipt-meta');

  function runMbLookup() {
    if (!mbInp || !mbOut) return;
    var q = mbInp.value.trim();
    if (!q) return;
    mbOut.textContent = 'Searching MusicBrainz…';
    fetch('/api/v1/search?q=' + encodeURIComponent(q))
      .then(function(r) { return r.json(); })
      .then(function(data) {
        var items = (data && data.results) || [];
        if (!items.length) {
          mbOut.textContent = 'No matches found. Enter a canonical MusicBrainz UUID directly below.';
          return;
        }
        mbOut.textContent = '';
        items.slice(0, 6).forEach(function(item) {
          var b = document.createElement('button');
          b.type = 'button';
          b.className = 'btn ghost sm';
          b.style.display = 'block';
          b.style.width = '100%';
          b.style.textAlign = 'left';
          b.style.marginBottom = '6px';
          b.textContent = '[' + item.kind + '] ' + item.title + (item.artistCredit ? ' — ' + item.artistCredit : '') + ' (' + item.mbid.slice(0, 8) + '…)';
          b.addEventListener('click', function() {
            var mbidEl = document.getElementById('claim-mbid');
            var nameEl = document.getElementById('claim-artist-name');
            var workEl = document.getElementById('claim-work-title');
            if (mbidEl) { mbidEl.value = item.artistMbid || item.mbid; syncFieldAria(mbidEl, false); }
            if (nameEl) { nameEl.value = item.artistCredit || item.title; syncFieldAria(nameEl, false); }
            if (workEl && item.kind !== 'artist') { workEl.value = item.title; }
            setStatus(claimStatus, 'Autofilled ' + (item.artistCredit || item.title), 'info');
          });
          mbOut.appendChild(b);
        });
      })
      .catch(function() {
        mbOut.textContent = 'Search unavailable; enter UUID manually.';
      });
  }

  if (mbBtn && mbInp) {
    mbBtn.addEventListener('click', runMbLookup);
    mbInp.addEventListener('keydown', function(e) {
      if (e.key === 'Enter') {
        e.preventDefault();
        runMbLookup();
      }
    });
  }

  if (claimForm) {
    claimForm.addEventListener('submit', function(e) {
      e.preventDefault();
      var fields = Array.from(claimForm.querySelectorAll('input, select, textarea'));
      var invalidFields = [];
      fields.forEach(function(el) {
        dirtyState.set(el, { hasInteracted: true, hasBlurred: true });
        if (!el.validity.valid) {
          invalidFields.push(el);
          el.classList.add('user-invalid-fallback');
          el.setAttribute('aria-invalid', 'true');
          linkError(el, true);
        } else {
          el.classList.remove('user-invalid-fallback');
          el.setAttribute('aria-invalid', 'false');
          linkError(el, false);
        }
      });
      if (invalidFields.length > 0) {
        invalidFields[0].focus();
        setStatus(claimStatus, 'Please review the highlighted fields before signing.', 'error');
        return;
      }

      setStatus(claimStatus, 'Recording signed attestation to the public ledger…', 'info');
      fetch('/api/v1/claims', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          artistMbid: document.getElementById('claim-mbid').value.trim(),
          artistName: document.getElementById('claim-artist-name').value.trim(),
          workTitle: document.getElementById('claim-work-title').value.trim() || undefined,
          isrc: document.getElementById('claim-isrc').value.trim() || undefined,
          signatoryName: document.getElementById('claim-signatory-name').value.trim(),
          signatoryEmail: document.getElementById('claim-signatory-email').value.trim(),
          witnessName: document.getElementById('claim-witness').value.trim() || 'Self',
          proofUrl: document.getElementById('claim-proof').value.trim() || undefined,
          attestationText: document.getElementById('claim-attestation').value.trim()
        })
      })
      .then(function(r) { return r.json().then(function(j) { return { ok: r.ok, body: j }; }); })
      .then(function(res) {
        if (!res.ok) {
          setStatus(claimStatus, res.body.error || 'Submission rejected', 'error');
          return;
        }
        var num = (res.body.badge && res.body.badge.registry_number) || 'ISSUED';
        var mbid = (res.body.badge && res.body.badge.mbid) || document.getElementById('claim-mbid').value.trim();
        document.title = 'Issued ' + num + ' — Origin';
        setStatus(claimStatus, 'Issued! Registry № ' + num, 'success');
        if (receiptMeta) {
          receiptMeta.textContent = '';
          var p1 = document.createElement('p');
          var lbl = document.createElement('strong');
          lbl.textContent = 'Registry №: ';
          var val = document.createElement('span');
          val.className = 'mono';
          val.textContent = num;
          p1.appendChild(lbl);
          p1.appendChild(val);

          var p2 = document.createElement('p');
          p2.style.marginTop = '14px';
          var link = document.createElement('a');
          link.className = 'btn sm';
          link.href = '/artist/' + encodeURIComponent(mbid);
          link.textContent = 'Open public dossier →';
          p2.appendChild(link);

          receiptMeta.appendChild(p1);
          receiptMeta.appendChild(p2);
        }
      })
      .catch(function() {
        setStatus(claimStatus, 'Network error submitting attestation.', 'error');
      });
    });
  }

  // 4. Disputes page form
  var disputeForm = document.getElementById('dispute-form');
  var disputeStatus = document.getElementById('dispute-status');
  if (disputeForm) {
    disputeForm.addEventListener('submit', function(e) {
      e.preventDefault();
      var fields = Array.from(disputeForm.querySelectorAll('input, select, textarea'));
      var invalidFields = [];
      fields.forEach(function(el) {
        dirtyState.set(el, { hasInteracted: true, hasBlurred: true });
        if (!el.validity.valid) {
          invalidFields.push(el);
          el.classList.add('user-invalid-fallback');
          el.setAttribute('aria-invalid', 'true');
          linkError(el, true);
        } else {
          el.classList.remove('user-invalid-fallback');
          el.setAttribute('aria-invalid', 'false');
          linkError(el, false);
        }
      });
      if (invalidFields.length > 0) {
        invalidFields[0].focus();
        setStatus(disputeStatus, 'Please provide a valid MBID, work/artist name, and rationale (12+ chars).', 'error');
        return;
      }

      setStatus(disputeStatus, 'Submitting dispute…', 'info');
      fetch('/api/v1/disputes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          entityMbid: document.getElementById('dispute-mbid').value.trim(),
          entityType: 'artist',
          entityName: document.getElementById('dispute-name').value.trim(),
          reporterName: document.getElementById('dispute-reporter').value.trim() || undefined,
          evidenceUrl: document.getElementById('dispute-evidence').value.trim() || undefined,
          reason: document.getElementById('dispute-reason').value.trim()
        })
      })
      .then(function(r) { return r.json().then(function(j) { return { ok: r.ok, body: j }; }); })
      .then(function(res) {
        if (!res.ok) {
          setStatus(disputeStatus, res.body.error || 'Unable to file dispute', 'error');
          return;
        }
        setStatus(disputeStatus, 'Dispute recorded. Reloading…', 'error');
        setTimeout(function() { window.location.reload(); }, 900);
      })
      .catch(function() {
        setStatus(disputeStatus, 'Network error filing dispute.', 'error');
      });
    });
  }

  // 5. Audits batch checker
  var batchBtn = document.getElementById('batch-check-btn');
  var batchInp = document.getElementById('batch-isrc-input');
  var batchOut = document.getElementById('batch-check-output');
  if (batchBtn && batchInp && batchOut) {
    batchBtn.addEventListener('click', function() {
      var lines = batchInp.value.split(/\\r?\\n/).map(function(s) { return s.trim(); }).filter(Boolean).slice(0, 20);
      if (!lines.length) {
        batchOut.textContent = 'Enter at least one ISRC or MBID.';
        return;
      }
      batchOut.textContent = 'Checking ' + lines.length + ' identifier(s)…';
      Promise.all(lines.map(function(id) {
        return fetch('/api/v1/works/' + encodeURIComponent(id))
          .then(function(r) { return r.json().then(function(j) { return { id: id, ok: r.ok, body: j }; }); })
          .catch(function() { return { id: id, ok: false, body: { error: 'Network error' } }; });
      })).then(function(rows) {
        var ul = document.createElement('ul');
        ul.className = 'clean-list';
        rows.forEach(function(r) {
          var li = document.createElement('li');
          li.textContent = r.id + ' → ' + (r.ok ? (r.body.status + ' — ' + r.body.signatory + (r.body.work ? ' / ' + r.body.work : '')) : 'unverified / not in register');
          ul.appendChild(li);
        });
        batchOut.textContent = '';
        batchOut.appendChild(ul);
      });
    });
  }

  // 6. Charter SVG seal downloaders
  document.querySelectorAll('.download-svg-btn').forEach(function(btn) {
    btn.addEventListener('click', function() {
      var card = btn.closest('[data-stamp-card]');
      var svg = card && card.querySelector('svg');
      if (!svg) return;
      var blob = new Blob([svg.outerHTML], { type: 'image/svg+xml;charset=utf-8' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = btn.getAttribute('data-filename') || 'origin-seal.svg';
      a.click();
      URL.revokeObjectURL(a.href);
    });
  });

  // 7. API docs interactive runner
  var apiOut = document.getElementById('api-playground-out');
  document.querySelectorAll('.try-api-btn').forEach(function(btn) {
    btn.addEventListener('click', function() {
      var url = btn.getAttribute('data-url');
      if (!url || !apiOut) return;
      apiOut.textContent = 'GET ' + url + ' …';
      fetch(url)
        .then(function(r) { return r.text(); })
        .then(function(txt) {
          try { apiOut.textContent = JSON.stringify(JSON.parse(txt), null, 2); }
          catch (_) { apiOut.textContent = txt.slice(0, 4000); }
        })
        .catch(function(err) { apiOut.textContent = 'Error: ' + String(err); });
    });
  });
})();
`;
