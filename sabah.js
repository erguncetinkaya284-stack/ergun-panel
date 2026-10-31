// ☀️ Sabah Akışı v0.1 — tek hareket, tek ekran.
// Veriyi panelin ortak deposundan ('app-full-data') okur ve "Yaptım" deyince
// ilgili modülün kaydına da işler (fitness log, dövüş doneDate, namaz, Kur'an).
// Bu sayfa shared.js'i yüklemez; kendi kayıtları (sabahLog, sabahAyar) aynı
// yedeğin içinde durur, yani JSON indir/yükle ile birlikte taşınır.
(function () {
    'use strict';

    const KEY = 'app-full-data';
    let snap = {};
    let editingNamaz = false;

    // ---------- depo ----------
    function todayStr() { return new Date().toISOString().slice(0, 10); } // panelin her yerinde aynı gün anahtarı
    function load() {
        try { const r = localStorage.getItem(KEY); snap = r ? JSON.parse(r) : {}; }
        catch (e) { snap = {}; }
        if (!snap || typeof snap !== 'object') snap = {};
    }
    function save() {
        try { localStorage.setItem(KEY, JSON.stringify(snap)); return true; }
        catch (e) { alert('Kaydedilemedi: ' + e.message); return false; }
    }
    function nowIso() { return new Date().toISOString(); }
    function esc(s) {
        return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    }
    function hhmm(iso) {
        if (!iso) return '';
        const d = new Date(iso);
        return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    }

    function ayar() {
        if (!snap.sabahAyar) snap.sabahAyar = { namazMetni: '', ezberMod: 'serit' };
        return snap.sabahAyar;
    }
    function dayLog(create) {
        const d = todayStr();
        if (!snap.sabahLog) { if (!create) return null; snap.sabahLog = {}; }
        if (!snap.sabahLog[d]) {
            if (!create) return null;
            snap.sabahLog[d] = { startedAt: null, finishedAt: null, steps: {}, order: [] };
        }
        return snap.sabahLog[d];
    }

    // ---------- adım listesi ----------
    function buildSteps() {
        const d = todayStr();
        const pd = (snap.prayerData && snap.prayerData.sabah) || {};
        const steps = [];
        steps.push({ id: 'namaz', type: 'namaz', label: 'Sabah namazı', already: pd.prayedDate === d });

        const duraks = snap.quranDuraks || [];
        if (duraks.length) steps.push({ id: 'ezber', type: 'ezber', label: "Kur'an ezber", already: pd.quranDate === d });

        (snap.fitnessItems || []).forEach(i => steps.push({
            id: 'fit:' + i.id, type: 'fitness', ref: i.id, label: i.title || 'Fitness',
            already: !!(i.log && i.log[d])
        }));
        (snap.combatItems || []).forEach(i => steps.push({
            id: 'dov:' + i.id, type: 'dovus', ref: i.id, label: i.title || 'Dövüş',
            already: i.doneDate === d
        }));
        return steps;
    }
    function isDone(step, log) { return step.already || !!(log && log.steps[step.id]); }

    // ---------- modüllere işleme ----------
    function apply(step, on, rec) {
        const d = todayStr();
        if (step.type === 'namaz') {
            if (!snap.prayerData) snap.prayerData = {};
            const p = snap.prayerData.sabah = snap.prayerData.sabah || { prayedDate: null, quranDate: null, note: '' };
            p.prayedDate = on ? d : null;
            if (!snap.prayerHistory) snap.prayerHistory = {};
            (snap.prayerHistory[d] = snap.prayerHistory[d] || {}).sabah = !!on;
        } else if (step.type === 'ezber') {
            if (!snap.prayerData) snap.prayerData = {};
            const p = snap.prayerData.sabah = snap.prayerData.sabah || { prayedDate: null, quranDate: null, note: '' };
            p.quranDate = on ? d : null;
            const target = (snap.quranDuraks || []).length * 10;
            const c = snap.quranRepeatCount || 0;
            if (on) {
                if (c < target) { snap.quranRepeatCount = c + 1; rec.inc = true; } else { rec.inc = false; }
            } else if (rec && rec.inc) {
                snap.quranRepeatCount = Math.max(0, c - 1);
            }
        } else if (step.type === 'fitness') {
            const it = (snap.fitnessItems || []).find(i => i.id === step.ref);
            if (it) { it.log = it.log || {}; if (on) it.log[d] = true; else delete it.log[d]; }
        } else if (step.type === 'dovus') {
            const it = (snap.combatItems || []).find(i => i.id === step.ref);
            if (it) it.doneDate = on ? d : null;
        }
    }

    // ---------- eylemler ----------
    function startDay() {
        const log = dayLog(true);
        if (!log.startedAt) log.startedAt = nowIso();
        save(); render();
    }
    function complete(stepId, status) {
        const steps = buildSteps();
        const step = steps.find(s => s.id === stepId);
        if (!step) return;
        const log = dayLog(true);
        if (!log.startedAt) log.startedAt = nowIso();
        const rec = { label: step.label, s: status, t: nowIso() };
        if (status === 'done') apply(step, true, rec);
        log.steps[step.id] = rec;
        log.order.push(step.id);
        if (steps.every(s => isDone(s, log))) log.finishedAt = nowIso();
        save(); render();
    }
    function undoLast() {
        const log = dayLog(false);
        if (!log || !log.order.length) return;
        const id = log.order.pop();
        const rec = log.steps[id];
        delete log.steps[id];
        const step = buildSteps().find(s => s.id === id);
        if (step && rec && rec.s === 'done') apply(step, false, rec);
        log.finishedAt = null;
        save(); render();
    }
    function reopen(stepId) {
        const log = dayLog(false);
        if (!log || !log.steps[stepId]) return;
        delete log.steps[stepId];
        log.order = log.order.filter(x => x !== stepId);
        log.finishedAt = null;
        save(); render();
    }

    // ---------- ekran çizimi ----------
    const $stage = () => document.getElementById('sb-stage');
    const $actions = () => document.getElementById('sb-actions');

    function setTop(done, total) {
        document.getElementById('sb-progress').textContent = total ? Math.min(done + 1, total) + ' / ' + total : '';
        document.getElementById('sb-bar-fill').style.width = total ? Math.round(done / total * 100) + '%' : '0';
    }
    function setActions(html) { $actions().innerHTML = html; }

    function render() {
        const steps = buildSteps();
        const log = dayLog(false);
        const done = steps.filter(s => isDone(s, log)).length;
        const total = steps.length;
        setTop(done, total);

        if (!log || !log.startedAt) {
            if (total && done === total) return renderFinish(steps, log);
            return renderStart(steps, done);
        }
        const cur = steps.find(s => !isDone(s, log));
        if (!cur) return renderFinish(steps, log);

        const group = steps.filter(s => s.type === cur.type);
        const pos = group.findIndex(s => s.id === cur.id) + 1;
        if (cur.type === 'namaz') return renderNamaz(cur);
        if (cur.type === 'ezber') return renderEzber(cur);
        return renderHareket(cur, pos, group.length);
    }

    function renderStart(steps, done) {
        const d = new Date();
        const tarih = d.toLocaleDateString('tr-TR', { weekday: 'long', day: 'numeric', month: 'long' });
        $stage().innerHTML = `
            <div class="sb-center">
                <div class="sb-kicker">${esc(tarih)}</div>
                <div class="sb-title">☀️ Günü Başlat</div>
                <div class="sb-sub">${steps.length} adım hazır${done ? ' • ' + done + ' tanesi bugün zaten yapılmış' : ''}.\nBaşlat'a basınca zincir başlar.</div>
            </div>`;
        setActions('<button class="sb-btn primary" id="sb-start">BAŞLAT</button>');
        document.getElementById('sb-start').onclick = startDay;
    }

    function renderNamaz(step) {
        const txt = ayar().namazMetni || '';
        let html = '<div class="sb-kicker">🕌 Sabah namazı</div>';
        if (editingNamaz || !txt) {
            html += `
                <div class="sb-hint">${txt ? 'Metni düzenle.' : 'Niyetten tesbihata kadar okuyacağın metni buraya yapıştır. Her sabah tam ekran gelecek. Metin olmadan da "Kıldım" diyebilirsin.'}</div>
                <textarea class="sb-textarea" id="sb-namaz-text" placeholder="Namaz metni...">${esc(txt)}</textarea>
                <button class="sb-mini" id="sb-namaz-save">💾 Metni kaydet</button>`;
        } else {
            html += `<div class="sb-text">${esc(txt)}</div><button class="sb-mini" id="sb-namaz-edit">✎ Metni düzenle</button>`;
        }
        $stage().innerHTML = html;
        setActions(`
            <button class="sb-btn small ghost" id="sb-skip">Atla</button>
            <button class="sb-btn primary" id="sb-done">Kıldım</button>`);
        bindStepButtons(step);
        const saveBtn = document.getElementById('sb-namaz-save');
        if (saveBtn) saveBtn.onclick = () => {
            ayar().namazMetni = document.getElementById('sb-namaz-text').value;
            editingNamaz = false; save(); render();
        };
        const editBtn = document.getElementById('sb-namaz-edit');
        if (editBtn) editBtn.onclick = () => { editingNamaz = true; render(); };
    }

    function renderEzber(step) {
        const duraks = snap.quranDuraks || [];
        const target = duraks.length * 10;
        const c = snap.quranRepeatCount || 0;
        const tam = ayar().ezberMod === 'tam';
        const bandHtml = (d, i, last, full) => `
            <div class="sb-band ${last ? 'last' : ''} ${full ? 'sb-full' : ''}">
                <div class="no">${i + 1}. durak</div>
                ${d.arabic ? `<div class="ar" dir="rtl">${esc(d.arabic)}</div>` : ''}
                <div class="tr">${esc(d.text)}</div>
                ${d.audioUrl ? `<a class="sb-link" href="${esc(d.audioUrl)}" target="_blank" rel="noopener">🎧 Ses kaydını dinle</a>` : ''}
            </div>`;
        let body;
        if (tam) {
            const i = duraks.length - 1;
            body = `<div class="sb-center">${bandHtml(duraks[i], i, true, true)}</div>`;
        } else {
            body = duraks.map((d, i) => bandHtml(d, i, i === duraks.length - 1, false)).join('');
        }
        $stage().innerHTML = `
            <div class="sb-kicker">📖 Kur'an ezber</div>
            <div class="sb-counter">${c} / ${target} tekrar</div>
            <div class="sb-meter"><div style="width:${target ? Math.min(100, c / target * 100) : 0}%"></div></div>
            ${body}
            <button class="sb-mini" id="sb-ezber-mod">Görünüm: ${tam ? 'tam ekran' : 'şerit'} → ${tam ? 'şerit' : 'tam ekran'}</button>`;
        setActions(`
            <button class="sb-btn small ghost" id="sb-skip">Atla</button>
            <button class="sb-btn primary" id="sb-done">Okudum</button>`);
        bindStepButtons(step);
        document.getElementById('sb-ezber-mod').onclick = () => {
            ayar().ezberMod = tam ? 'serit' : 'tam'; save(); render();
        };
    }

    function renderHareket(step, pos, n) {
        const list = step.type === 'fitness' ? (snap.fitnessItems || []) : (snap.combatItems || []);
        const it = list.find(i => i.id === step.ref) || {};
        const kicker = (step.type === 'fitness' ? '💪 Fitness' : '🥋 Dövüş') + ' • ' + pos + ' / ' + n;
        let hedef = '';
        if (step.type === 'fitness') {
            const parts = [];
            if (it.sets) parts.push(it.sets + ' SET');
            if (it.sets && it.reps) parts.push('×');
            if (it.reps) parts.push(it.reps + ' TEKRAR');
            hedef = parts.join(' ');
            if (it.weight) hedef += (hedef ? ' • ' : '') + '⚖️ ' + it.weight;
        }
        $stage().innerHTML = `
            <div class="sb-center">
                <div class="sb-kicker">${kicker}</div>
                ${it.cat ? `<span class="sb-chip">${esc(it.cat)}</span><br>` : ''}
                <div class="sb-title">${esc(it.title || step.label)}</div>
                ${hedef ? `<div class="sb-big">${esc(hedef)}</div>` : ''}
                ${it.content ? `<div class="sb-sub">${esc(it.content)}</div>` : ''}
                ${it.youtube ? `<a class="sb-link" href="${esc(it.youtube)}" target="_blank" rel="noopener">▶ Videoyu aç</a>` : ''}
            </div>`;
        setActions(`
            <button class="sb-btn small ghost" id="sb-skip">Atla</button>
            <button class="sb-btn primary" id="sb-done">Yaptım</button>`);
        bindStepButtons(step);
    }

    function bindStepButtons(step) {
        const log = dayLog(false);
        const hasUndo = log && log.order.length;
        if (hasUndo) {
            const undo = document.createElement('button');
            undo.className = 'sb-btn small ghost';
            undo.textContent = '↶';
            undo.title = 'Son adımı geri al';
            undo.onclick = undoLast;
            $actions().insertBefore(undo, $actions().firstChild);
        }
        document.getElementById('sb-skip').onclick = () => complete(step.id, 'skip');
        document.getElementById('sb-done').onclick = () => complete(step.id, 'done');
    }

    function renderFinish(steps, log) {
        const rec = (log && log.steps) || {};
        const yapilan = steps.filter(s => (rec[s.id] && rec[s.id].s === 'done') || (!rec[s.id] && s.already)).length;
        const atlanan = steps.filter(s => rec[s.id] && rec[s.id].s === 'skip');
        let sure = '';
        if (log && log.startedAt && log.finishedAt) {
            const dk = Math.max(1, Math.round((new Date(log.finishedAt) - new Date(log.startedAt)) / 60000));
            sure = `${hhmm(log.startedAt)} → ${hhmm(log.finishedAt)} (${dk} dk)`;
        }
        $stage().innerHTML = `
            <div class="sb-center">
                <div class="sb-kicker">Sabah bloğu</div>
                <div class="sb-title">✅ Tamam</div>
                <div class="sb-stat">${yapilan} yapıldı • ${atlanan.length} atlandı</div>
                ${sure ? `<div class="sb-sub">${esc(sure)}</div>` : ''}
                ${atlanan.length ? `<div class="sb-list">${atlanan.map(s => `
                    <div class="row"><span>${esc(s.label)}</span><button data-id="${esc(s.id)}">Şimdi yap</button></div>`).join('')}</div>` : ''}
            </div>`;
        setActions(`
            <button class="sb-btn small ghost" id="sb-undo">↶ Geri al</button>
            <a class="sb-btn primary" href="index.html" style="display:flex;align-items:center;justify-content:center;text-decoration:none;">Panele dön</a>`);
        document.getElementById('sb-undo').onclick = undoLast;
        document.querySelectorAll('.sb-list button').forEach(b => b.onclick = () => reopen(b.dataset.id));
    }

    // ---------- açılış ----------
    function tickClock() {
        const d = new Date();
        document.getElementById('sb-clock').textContent = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
    }
    function setupPWA() {
        const l = document.createElement('link'); l.rel = 'manifest'; l.href = 'manifest.json'; document.head.appendChild(l);
        if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
            window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
        }
    }

    load(); setupPWA(); tickClock(); setInterval(tickClock, 30000); render();
    // Başka sekmede (ör. fitness sayfası) değişiklik olduysa geri dönünce taze veriyi oku
    document.addEventListener('visibilitychange', () => {
        if (document.visibilityState === 'visible') { load(); render(); }
    });
})();
