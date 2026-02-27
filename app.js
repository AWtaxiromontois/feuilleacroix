// ============================================================
//  Taxi Romontois SA — Fiche de contrôle v2  (PWA)
//  Grille semaine complète identique au formulaire papier
// ============================================================

/* ---------- CONSTANTES ---------- */
var DAYS = ['Lundi','Mardi','Mercredi','Jeudi','Vendredi'];
var DLET = [
    ['L','U','N','D','I'],
    ['M','A','R','D','I'],
    ['M','E','R','C','R'],
    ['J','E','U','D','I'],
    ['V','E','N','D','R']
];
var SLOTS = ['8 h 00','11 h 00','13 h 00','16 h 00'];
var CYCLE = ['','X','A','M','O'];
var MOIS  = ['janvier','février','mars','avril','mai','juin',
             'juillet','août','septembre','octobre','novembre','décembre'];
var SKEY  = 'taxiRomontois_v2';

/* ---------- ÉTAT ---------- */
var S = {
    settings: {
        schoolName:'', schoolYear:'2025-2026',
        courseNumber:'', courseName:'',
        driverName:'', vehicle:'', plate:'',
        ghOwner:'', ghRepo:'', ghToken:''
    },
    children: [],
    att: {}              // { weekKey: { "childId_day_slot": "X"|"A"|… } }
};
var syncTimer = null;
var weekStart = monday(new Date());
var nextId = 1;

/* ---------- UTILITAIRES ---------- */
function monday(d){
    d = new Date(d);
    var day = d.getDay();
    d.setDate(d.getDate() - day + (day===0 ? -6 : 1));
    d.setHours(0,0,0,0);
    return d;
}
function addD(d,n){ d=new Date(d); d.setDate(d.getDate()+n); return d; }
function dayDate(i){ return addD(weekStart, i); }
function fmtS(d){ return new Date(d).toLocaleDateString('fr-CH',{day:'2-digit',month:'2-digit'}); }
function iso(d){
    d=new Date(d);
    return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
}
function wk(){ return iso(weekStart); }
function clean(s){ return s.replace(/[^a-zA-Z0-9àâäéèêëïîôùûüÿçÀÂÄÉÈÊËÏÎÔÙÛÜŸÇ\-. ]/g,'').replace(/\s+/g,'_'); }

/* ---------- STORAGE ---------- */
function load(){
    try {
        var raw = localStorage.getItem(SKEY);
        if(raw){
            var p = JSON.parse(raw);
            S.settings = Object.assign({}, S.settings, p.settings);
            S.children = p.children || [];
            S.att = p.att || {};
            if(S.children.length) nextId = Math.max.apply(null, S.children.map(function(c){return c.id;}))+1;
        }
    } catch(e){ console.error(e); }
}
function save(){
    try { localStorage.setItem(SKEY, JSON.stringify(S)); } catch(e){ console.error(e); }
}

/* ---------- ATTENDANCE ---------- */
function getA(cid,d,s){
    var w = wk();
    return (S.att[w] && S.att[w][cid+'_'+d+'_'+s]) || '';
}
function setA(cid,d,s,v){
    var w = wk();
    if(!S.att[w]) S.att[w] = {};
    S.att[w][cid+'_'+d+'_'+s] = v;
    save();
    scheduleSync();
}
function cycleA(cid,d,s){
    var cur = getA(cid,d,s);
    var i = CYCLE.indexOf(cur);
    var nxt = CYCLE[(i+1)%CYCLE.length];
    setA(cid,d,s,nxt);
    return nxt;
}

/* ========== RENDU ========== */
function renderAll(){ renderInfo(); renderWeek(); renderGrid(); }

function renderInfo(){
    var s = S.settings;
    el('displaySchool').textContent   = s.schoolName   || '—';
    el('displayYear').textContent     = s.schoolYear   || '—';
    el('displayCourse').textContent   = s.courseNumber  || '—';
    el('displayCourseName').textContent = s.courseName  || '—';
    el('displayDriver').textContent   = s.driverName   || '—';
    el('displayVehicle').textContent  = s.vehicle       || '—';
    el('displayPlate').textContent    = s.plate         || '—';
}

function renderWeek(){
    var fri = addD(weekStart, 4);
    el('weekLabel').textContent = 'Semaine du '+fmtS(weekStart)+' au '+fmtS(fri);
}

/* ---------- GRILLE SEMAINE (identique PDF papier) ---------- */
function renderGrid(){
    var grid  = el('weekGrid');
    var empty = el('emptyState');

    if(!S.children.length){
        grid.style.display  = 'none';
        empty.style.display = 'block';
        return;
    }
    grid.style.display  = 'table';
    empty.style.display = 'none';
    grid.innerHTML = '';

    var nc = S.children.length;

    // THEAD — noms des enfants
    var thead = mk('thead');
    var hr    = mk('tr');
    var th1   = mk('th'); th1.className='sticky-day'; hr.appendChild(th1);
    var th2   = mk('th'); th2.className='sticky-slot'; hr.appendChild(th2);
    S.children.forEach(function(c){
        var th = mk('th');
        th.className = 'col-child';
        var nameSpan = mk('span');
        nameSpan.textContent = c.name;
        th.appendChild(nameSpan);
        if(c.companion){
            var accSpan = mk('span');
            accSpan.className = 'child-acc';
            accSpan.textContent = '('+c.companion+')';
            th.appendChild(accSpan);
        }
        hr.appendChild(th);
    });
    thead.appendChild(hr);
    grid.appendChild(thead);

    // TBODY — 5 jours × (1 date + 4 créneaux)
    var tbody = mk('tbody');

    for(var d=0; d<5; d++){
        var letters = DLET[d];
        var dateStr = fmtS(dayDate(d));
        var odd     = d%2===1;

        // Ligne DATE
        var dr = mk('tr');
        dr.className = 'row-date'+(odd?' day-odd':'');

        var tdL = mk('td');
        tdL.className = 'cell-day';
        tdL.rowSpan = 5;
        tdL.innerHTML = letters.join('<br>');
        dr.appendChild(tdL);

        var tdD = mk('td');
        tdD.className = 'cell-time';
        tdD.textContent = 'Date : '+dateStr;
        dr.appendChild(tdD);

        for(var c=0; c<nc; c++){
            var tde = mk('td');
            tde.className = 'cell-date-empty';
            dr.appendChild(tde);
        }
        tbody.appendChild(dr);

        // 4 lignes CRÉNEAUX
        for(var s=0; s<4; s++){
            var sr = mk('tr');
            if(odd) sr.className = 'day-odd';

            var tdS = mk('td');
            tdS.className = 'cell-time';
            tdS.textContent = SLOTS[s];
            sr.appendChild(tdS);

            S.children.forEach(function(child){
                var td = mk('td');
                td.className = 'cell-v';
                var v = getA(child.id, d, s);
                td.textContent = v;
                if(v) td.classList.add('s'+v);

                td.addEventListener('click', (function(cid, di, si){
                    return function(){
                        var nv = cycleA(cid, di, si);
                        this.textContent = nv;
                        this.className = 'cell-v'+(nv ? ' s'+nv : '');
                    };
                })(child.id, d, s));

                sr.appendChild(td);
            });
            tbody.appendChild(sr);
        }
    }
    grid.appendChild(tbody);
}

/* ========== PARAMÈTRES ========== */
function openSettings(){
    var s = S.settings;
    el('inputSchool').value     = s.schoolName;
    el('inputYear').value       = s.schoolYear;
    el('inputCourse').value     = s.courseNumber;
    el('inputCourseName').value = s.courseName;
    el('inputDriver').value     = s.driverName;
    el('inputVehicle').value    = s.vehicle;
    el('inputPlate').value      = s.plate;
    el('settingsModal').classList.add('active');
}
function saveSettings(){
    S.settings.schoolName   = val('inputSchool');
    S.settings.schoolYear   = val('inputYear');
    S.settings.courseNumber  = val('inputCourse');
    S.settings.courseName   = val('inputCourseName');
    S.settings.driverName   = val('inputDriver');
    S.settings.vehicle      = val('inputVehicle');
    S.settings.plate        = val('inputPlate');
    save(); renderInfo();
    el('settingsModal').classList.remove('active');
}

/* ========== ENFANTS ========== */
function openChildren(){
    renderChildList();
    el('childrenModal').classList.add('active');
}
function renderChildList(){
    var list = el('childrenList');
    list.innerHTML = '';
    if(!S.children.length){
        list.innerHTML = '<p class="no-child-msg">Aucun enfant ajouté</p>';
        return;
    }
    S.children.forEach(function(c){
        var row = mk('div'); row.className='child-row';
        var info = mk('div'); info.style.flex='1';
        var nm = mk('div'); nm.className='cname'; nm.textContent=c.name; info.appendChild(nm);
        if(c.companion){
            var dt = mk('div'); dt.className='cdet'; dt.textContent='Acc: '+c.companion; info.appendChild(dt);
        }
        row.appendChild(info);
        var btn = mk('button'); btn.className='cdel'; btn.innerHTML='&#10005;';
        btn.addEventListener('click', function(){ removeChild(c.id); });
        row.appendChild(btn);
        list.appendChild(row);
    });
}
function addChild(){
    var name = val('inputChildName');
    if(!name){
        el('inputChildName').focus();
        el('inputChildName').style.borderColor='#dc3545';
        setTimeout(function(){ el('inputChildName').style.borderColor=''; },1200);
        return;
    }
    S.children.push({ id: nextId++, name: name, companion: val('inputCompanion') });
    save();
    el('inputChildName').value = '';
    el('inputCompanion').value = '';
    el('inputChildName').focus();
    renderChildList();
    renderGrid();
}
function removeChild(id){
    if(!confirm('Supprimer cet enfant ?')) return;
    S.children = S.children.filter(function(c){ return c.id!==id; });
    save(); renderChildList(); renderGrid();
}

/* ========== NAVIGATION SEMAINE ========== */
function prevW(){ weekStart = addD(weekStart, -7); renderAll(); }
function nextW(){ weekStart = addD(weekStart,  7); renderAll(); }

/* ========== EXPORTS ========== */
function exportName(){
    var fri = dayDate(4);
    var ds = fri.getFullYear()+'.'+String(fri.getMonth()+1).padStart(2,'0')+'.'+String(fri.getDate()).padStart(2,'0');
    var cn = clean(S.settings.courseNumber||'course');
    var cname = clean(S.settings.courseName||'');
    var sc = clean(S.settings.schoolName||'ecole');
    var dr = clean(S.settings.driverName||'chauffeur');
    var cl = cname ? cn+'_'+cname : cn;
    return ds+'_'+cl+'_'+sc+'_'+dr;
}

function loadLogo(){
    return new Promise(function(ok){
        var img = new Image();
        img.crossOrigin='anonymous';
        img.onload=function(){
            var cv=document.createElement('canvas');
            cv.width=img.naturalWidth; cv.height=img.naturalHeight;
            cv.getContext('2d').drawImage(img,0,0);
            try{ok(cv.toDataURL('image/png'));}catch(e){ok(null);}
        };
        img.onerror=function(){ok(null);};
        img.src='LogoTAXI_Romontois_fond%20transparent.png';
    });
}

async function exportPDF(){
    if(!S.children.length){ alert('Ajoutez des enfants d\'abord.'); return; }

    var jsPDF = window.jspdf.jsPDF;
    var doc = new jsPDF('landscape','mm','a4');
    var st = S.settings;

    var logo = await loadLogo();
    if(logo) try{ doc.addImage(logo,'PNG',10,5,55,20); }catch(e){}

    doc.setFontSize(16); doc.setFont('helvetica','bold'); doc.setTextColor(10,76,134);
    doc.text('TAXI ROMONTOIS SA   026 / 655.11.10', 70, 15);

    var y=28;
    doc.setFontSize(11); doc.setTextColor(0,0,0);
    doc.text("Fiche de contrôle du transport des enfants de l'école : "+st.schoolName, 10, y);

    y+=5; doc.setFontSize(9); doc.setFont('helvetica','normal');
    doc.text('Année scolaire '+st.schoolYear+'          Course n° '+st.courseNumber+'  —  '+(st.courseName||''), 10, y);

    y+=5;
    doc.text('Nom et prénom chauffeur : '+st.driverName, 10, y);
    var fri = dayDate(4);
    doc.text('Mois de '+MOIS[fri.getMonth()]+' '+fri.getFullYear(), 200, y);

    y+=5;
    doc.text('Véhicule : '+st.vehicle+'          Plaque : '+st.plate, 10, y);

    y+=5; doc.setFontSize(7); doc.setTextColor(80,80,80);
    doc.text('X = présent     A = absence annoncée < 30 min.     M = absence annoncée > 30 min.     O = enfant hors programme', 10, y);
    y+=4;

    var names = S.children.map(function(c){ return c.name; });
    var head = [['','Heure'].concat(names)];
    var body = [];

    for(var d=0;d<5;d++){
        var ds = fmtS(dayDate(d));
        for(var sl=0;sl<5;sl++){
            var row=[];
            if(sl===0) row.push({
                content: DLET[d].join('\n'), rowSpan:5,
                styles:{fontStyle:'bold',halign:'center',valign:'middle',
                        fillColor:[10,76,134],textColor:[255,255,255],fontSize:9,cellWidth:10}
            });
            if(sl===0){
                row.push({content:'Date : '+ds, styles:{fontStyle:'bold',fillColor:[168,212,240],fontSize:8}});
                for(var c=0;c<names.length;c++) row.push({content:'',styles:{fillColor:[168,212,240]}});
            } else {
                row.push({content:SLOTS[sl-1], styles:{fontSize:8,fillColor:[232,244,253]}});
                S.children.forEach(function(ch){
                    var v = getA(ch.id,d,sl-1);
                    var cs = {halign:'center',fontSize:11,fontStyle:'bold'};
                    if(v==='X'){cs.fillColor=[200,240,200];cs.textColor=[26,110,26];}
                    else if(v==='A'){cs.fillColor=[245,198,203];cs.textColor=[139,26,37];}
                    else if(v==='M'){cs.fillColor=[255,238,186];cs.textColor=[122,92,0];}
                    else if(v==='O'){cs.fillColor=[214,216,219];cs.textColor=[56,61,65];}
                    row.push({content:v||'',styles:cs});
                });
            }
            body.push(row);
        }
    }

    doc.autoTable({
        head:head, body:body, startY:y, theme:'grid',
        styles:{fontSize:8,cellPadding:1.5,halign:'center',valign:'middle',lineColor:[10,76,134],lineWidth:.15},
        headStyles:{fillColor:[10,76,134],textColor:255,fontStyle:'bold',fontSize:7},
        columnStyles:{0:{cellWidth:10},1:{cellWidth:20}},
        margin:{left:10,right:10}
    });

    doc.save(exportName()+'.pdf');
}

function exportXLSX(){
    if(!S.children.length){ alert('Ajoutez des enfants d\'abord.'); return; }

    var st=S.settings, wb=XLSX.utils.book_new(), data=[];

    data.push(['TAXI ROMONTOIS SA','','026 / 655.11.10']);
    data.push([]);
    data.push(["Fiche de contrôle du transport des enfants de l'école : "+st.schoolName]);
    data.push(['Année scolaire '+st.schoolYear,'','Course n° '+st.courseNumber+' — '+(st.courseName||'')]);
    data.push(['Nom et prénom chauffeur : '+st.driverName]);
    var fri=dayDate(4);
    data.push(['Mois de '+MOIS[fri.getMonth()]+' '+fri.getFullYear()]);
    data.push(['Véhicule : '+st.vehicle,'','Plaque : '+st.plate]);
    data.push([]);
    data.push(['','X = présent','A = abs. < 30 min','M = abs. > 30 min','O = hors programme']);
    data.push([]);

    var names = S.children.map(function(c){ return c.name; });
    data.push(['Jour','Heure'].concat(names));

    for(var d=0;d<5;d++){
        var ds=fmtS(dayDate(d));
        var dr=[DAYS[d],'Date : '+ds]; for(var c=0;c<names.length;c++) dr.push('');
        data.push(dr);
        for(var sl=0;sl<4;sl++){
            var row=['',SLOTS[sl]];
            S.children.forEach(function(ch){ row.push(getA(ch.id,d,sl)||''); });
            data.push(row);
        }
    }

    var ws=XLSX.utils.aoa_to_sheet(data);
    ws['!cols']=[{wch:14},{wch:16}].concat(names.map(function(){return{wch:14};}));
    XLSX.utils.book_append_sheet(wb,ws,'Fiche de contrôle');
    XLSX.writeFile(wb,exportName()+'.xlsx');
}

function exportBoth(){ exportPDF(); setTimeout(exportXLSX, 500); }

/* ========== GITHUB SYNC ========== */
function ghConfigured(){
    return S.settings.ghOwner && S.settings.ghRepo && S.settings.ghToken;
}

function ghDataFilePath(){
    var cn = clean(S.settings.courseNumber||'course');
    var dr = clean(S.settings.driverName||'chauffeur');
    return 'data/'+wk()+'_'+cn+'_'+dr+'.json';
}

function buildSyncPayload(){
    var w = wk();
    return {
        settings: {
            schoolName: S.settings.schoolName,
            schoolYear: S.settings.schoolYear,
            courseNumber: S.settings.courseNumber,
            courseName: S.settings.courseName,
            driverName: S.settings.driverName,
            vehicle: S.settings.vehicle,
            plate: S.settings.plate
        },
        children: S.children,
        weekKey: w,
        weekData: S.att[w] || {},
        syncedAt: new Date().toISOString()
    };
}

// Récupérer le SHA d'un fichier existant (nécessaire pour le mettre à jour)
async function ghGetFileSha(path){
    try {
        var resp = await fetch(
            'https://api.github.com/repos/'+S.settings.ghOwner+'/'+S.settings.ghRepo+'/contents/'+path,
            { headers: { 'Authorization': 'Bearer '+S.settings.ghToken } }
        );
        if(resp.ok){
            var data = await resp.json();
            return data.sha;
        }
    } catch(e){}
    return null;
}

// Envoyer un fichier vers GitHub
async function ghPushFile(path, content, message){
    var body = {
        message: message,
        content: btoa(unescape(encodeURIComponent(content)))
    };
    var sha = await ghGetFileSha(path);
    if(sha) body.sha = sha;

    var resp = await fetch(
        'https://api.github.com/repos/'+S.settings.ghOwner+'/'+S.settings.ghRepo+'/contents/'+path,
        {
            method: 'PUT',
            headers: {
                'Authorization': 'Bearer '+S.settings.ghToken,
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(body)
        }
    );
    return resp.ok;
}

// Sync des données de la semaine courante
async function syncToGitHub(){
    if(!ghConfigured()) return;
    if(!S.children.length) return;

    setSyncStatus('busy', 'Synchronisation...');

    try {
        var path = ghDataFilePath();
        var payload = JSON.stringify(buildSyncPayload(), null, 2);
        var msg = 'Sync '+S.settings.driverName+' — semaine '+wk();
        var ok = await ghPushFile(path, payload, msg);

        if(ok){
            setSyncStatus('ok', 'Synchronisé ' + new Date().toLocaleTimeString('fr-CH',{hour:'2-digit',minute:'2-digit'}));
        } else {
            setSyncStatus('err', 'Erreur de synchronisation');
        }
    } catch(e){
        console.error('Sync error:', e);
        setSyncStatus('err', 'Erreur réseau');
    }
}

// Sync automatique avec debounce (30s après la dernière modification)
function scheduleSync(){
    if(!ghConfigured()) return;
    if(syncTimer) clearTimeout(syncTimer);
    syncTimer = setTimeout(syncToGitHub, 30000);
    setSyncStatus('busy', 'Modification en attente...');
}

// Mise à jour de l'indicateur de sync
function setSyncStatus(status, text){
    var dot = el('syncDot');
    var txt = el('syncText');
    if(!dot||!txt) return;
    dot.className = 'sync-dot'+(status?' '+status:'');
    txt.textContent = text;
}

function updateSyncUI(){
    var bar = el('syncBar');
    if(!bar) return;
    if(ghConfigured()){
        bar.style.display = 'flex';
        setSyncStatus('', 'Prêt à synchroniser');
    } else {
        bar.style.display = 'none';
    }
}

/* ========== NOTIFICATION VENDREDI 17H ========== */
function checkFriday(){
    var now=new Date();
    if(now.getDay()===5 && now.getHours()>=17){
        var k='taxi_exp_'+iso(monday(now));
        if(!localStorage.getItem(k)) el('fridayToast').classList.remove('hidden');
    }
    setTimeout(checkFriday, 60000);
}

/* ========== PWA INSTALL ========== */
var deferredPrompt = null;
window.addEventListener('beforeinstallprompt', function(e){
    e.preventDefault();
    deferredPrompt = e;
    el('installBanner').classList.remove('hidden');
});

function installApp(){
    if(!deferredPrompt) return;
    deferredPrompt.prompt();
    deferredPrompt.userChoice.then(function(){
        deferredPrompt = null;
        el('installBanner').classList.add('hidden');
    });
}

/* ========== HELPERS DOM ========== */
function el(id){ return document.getElementById(id); }
function mk(tag){ return document.createElement(tag); }
function val(id){ return el(id).value.trim(); }

/* ========== ÉVÉNEMENTS ========== */
function bind(){
    // Paramètres
    el('btnSettings').addEventListener('click', openSettings);
    el('closeSettings').addEventListener('click', function(){ el('settingsModal').classList.remove('active'); });
    el('saveSettings').addEventListener('click', saveSettings);

    // Enfants
    el('btnChildren').addEventListener('click', openChildren);
    el('closeChildren').addEventListener('click', function(){ el('childrenModal').classList.remove('active'); });
    el('addChild').addEventListener('click', addChild);
    el('btnAddFirst').addEventListener('click', openChildren);
    el('inputChildName').addEventListener('keypress', function(e){ if(e.key==='Enter') addChild(); });

    // Semaine
    el('prevWeek').addEventListener('click', prevW);
    el('nextWeek').addEventListener('click', nextW);

    // Export
    el('btnExportPDF').addEventListener('click', exportPDF);
    el('btnExportXLSX').addEventListener('click', exportXLSX);
    el('btnExportBoth').addEventListener('click', exportBoth);

    // Toasts
    el('toastExport').addEventListener('click', function(){
        localStorage.setItem('taxi_exp_'+iso(monday(new Date())),'1');
        el('fridayToast').classList.add('hidden');
        weekStart=monday(new Date()); renderAll(); exportBoth();
    });
    el('toastDismiss').addEventListener('click', function(){ el('fridayToast').classList.add('hidden'); });

    // Sync GitHub (bouton masqué, sync auto en arrière-plan)
    if(el('btnSync')) el('btnSync').addEventListener('click', syncToGitHub);

    // Install PWA
    el('installBtn').addEventListener('click', installApp);
    el('installDismiss').addEventListener('click', function(){ el('installBanner').classList.add('hidden'); });

    // Fermer modales sur overlay
    document.querySelectorAll('.modal-overlay').forEach(function(ov){
        ov.addEventListener('click', function(e){ if(e.target===this) this.classList.remove('active'); });
    });
}

/* ========== SERVICE WORKER ========== */
function registerSW(){
    if('serviceWorker' in navigator){
        navigator.serviceWorker.register('./sw.js').then(function(){
            console.log('Service Worker enregistré');
        }).catch(function(e){
            console.log('SW erreur:', e);
        });
    }
}

/* ========== INIT ========== */
function init(){
    load();
    renderAll();
    bind();
    registerSW();
    checkFriday();
    updateSyncUI();

    // Premier lancement : ouvrir les paramètres
    if(!S.settings.schoolName && !S.children.length){
        setTimeout(openSettings, 400);
    }
}

document.addEventListener('DOMContentLoaded', init);
