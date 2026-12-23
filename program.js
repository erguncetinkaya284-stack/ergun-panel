// Haftalık program: modüllerden eklenen işler, "Günü Başlat" sayfasında listelenir.
(function () {
    const KEY = 'ergun-program', GUN = ['Paz', 'Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt'];
    const sayfa = location.pathname.split('/').pop();
    const sabah = sayfa.startsWith('sabah');
    const modul = document.title.split(/[|–—-]/)[0].trim();
    let koyu = true;
    try { koyu = localStorage.getItem('ergun-tema') !== 'acik'; } catch (e) {}
    const bg = koyu ? '#272a31' : '#eef7ff', yazi = koyu ? '#f1f2f4' : '#10222e', vurgu = koyu ? '#ff3b45' : '#1479d1';

    const oku = () => { try { const o = JSON.parse(localStorage.getItem(KEY)); if (o && Array.isArray(o.isler)) return o; } catch (e) {} return { isler: [], gun: '', tamam: [] }; };
    const yaz = (o) => { try { localStorage.setItem(KEY, JSON.stringify(o)); } catch (e) { alert('Kaydedilemedi: telefonun hafızası dolu olabilir.'); } };
    const el = (tag, css, txt) => { const e = document.createElement(tag); if (css) e.style.cssText = css; if (txt) e.textContent = txt; return e; };
    const dugme = `background:${vurgu};color:#fff;border:0;border-radius:6px;padding:10px 14px;font:inherit;font-weight:700`;

    const kutu = el('section', `background:${bg};color:${yazi};border:1px solid ${vurgu};border-radius:6px;padding:12px;margin:12px;font:14px system-ui,sans-serif;text-align:left`);

    function ciz() {
        const o = oku(), simdi = new Date(), bugun = simdi.toDateString();
        if (o.gun !== bugun) { o.gun = bugun; o.tamam = []; }
        const liste = o.isler.filter((x) => sabah ? x.gunler.includes(simdi.getDay()) : x.modul === modul);
        const biten = liste.filter((x) => o.tamam.includes(x.id)).length;
        kutu.replaceChildren(el('b', '', sabah ? `Bugün (${GUN[simdi.getDay()]}): ${liste.length} işten ${biten} tamam` : 'Programa eklediklerin'));
        if (!liste.length) kutu.append(el('p', '', sabah ? 'Bugüne iş yok. Modülden “Programa ekle” ile ekle.' : 'Henüz yok.'));
        liste.forEach((x) => {
            const satir = el('div', 'display:flex;gap:10px;align-items:center;margin-top:10px');
            if (sabah) {
                const c = el('input', 'width:22px;height:22px'); c.type = 'checkbox'; c.checked = o.tamam.includes(x.id);
                c.onchange = () => { o.tamam = c.checked ? [...o.tamam, x.id] : o.tamam.filter((i) => i !== x.id); yaz(o); ciz(); };
                const etiket = el('label', 'display:flex;gap:10px;align-items:center;flex:1');
                etiket.append(c, el('span', '', `${x.is} · ${x.modul}`));
                satir.append(etiket);
            } else {
                const sil = el('button', dugme, 'Sil');
                sil.onclick = () => { if (!confirm('Programdan çıkarılsın mı?')) return; o.isler = o.isler.filter((i) => i.id !== x.id); yaz(o); ciz(); };
                satir.append(el('span', 'flex:1', `${x.is} (${x.gunler.map((g) => GUN[g]).join(', ')})`), sil);
            }
            kutu.append(satir);
        });
        if (!sabah) form();
    }

    function form() {
        const giris = el('input', 'width:100%;box-sizing:border-box;padding:10px;margin-top:12px;font:inherit');
        giris.placeholder = 'Yapılacak iş';
        const gunler = el('div', 'display:flex;flex-wrap:wrap;gap:10px;margin:10px 0');
        [1, 2, 3, 4, 5, 6, 0].forEach((g) => {
            const l = el('label'), c = el('input'); c.type = 'checkbox'; c.value = g;
            l.append(c, ' ' + GUN[g]); gunler.append(l);
        });
        const ekle = el('button', dugme, '➕ Programa ekle');
        ekle.onclick = () => {
            const is = giris.value.trim(), secili = [...gunler.querySelectorAll('input:checked')].map((c) => +c.value);
            if (!is || !secili.length) return alert('İşi yaz ve en az bir gün seç.');
            const o = oku(); o.isler.push({ id: Date.now(), is, modul, gunler: secili }); yaz(o); ciz();
        };
        kutu.append(giris, gunler, ekle);
    }

    document.body.prepend(kutu);
    ciz();
    addEventListener('pageshow', ciz);
})();
