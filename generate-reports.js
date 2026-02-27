// ============================================================
// Taxi Romontois SA — Génération automatique de rapports
// Exécuté par GitHub Actions chaque vendredi à 19h
// Lit les fichiers data/*.json et génère PDF + XLSX dans reports/
// ============================================================

const fs = require('fs');
const path = require('path');
const { jsPDF } = require('jspdf');
require('jspdf-autotable');
const XLSX = require('xlsx');

const DATA_DIR = path.join(__dirname, '..', 'data');
const REPORTS_DIR = path.join(__dirname, '..', 'reports');

const DAYS = ['Lundi','Mardi','Mercredi','Jeudi','Vendredi'];
const DLET = [['L','U','N','D','I'],['M','A','R','D','I'],['M','E','R','C','R'],['J','E','U','D','I'],['V','E','N','D','R']];
const SLOTS = ['8 h 00','11 h 00','13 h 00','16 h 00'];
const MOIS = ['janvier','février','mars','avril','mai','juin','juillet','août','septembre','octobre','novembre','décembre'];

function sanitize(s){ return (s||'').replace(/[^a-zA-Z0-9àâäéèêëïîôùûüÿçÀÂÄÉÈÊËÏÎÔÙÛÜŸÇ\-. ]/g,'').replace(/\s+/g,'_'); }

function addDays(dateStr, n){
    var d = new Date(dateStr + 'T00:00:00');
    d.setDate(d.getDate()+n);
    return d;
}

function fmtShort(d){
    return String(d.getDate()).padStart(2,'0')+'.'+String(d.getMonth()+1).padStart(2,'0');
}

// Trouver la semaine courante (le vendredi le plus récent ou aujourd'hui si vendredi)
function currentWeekKey(){
    var now = new Date();
    var day = now.getDay();
    // Remonter au lundi
    var diff = day === 0 ? -6 : 1 - day;
    var mon = new Date(now);
    mon.setDate(mon.getDate()+diff);
    var y = mon.getFullYear();
    var m = String(mon.getMonth()+1).padStart(2,'0');
    var d = String(mon.getDate()).padStart(2,'0');
    return y+'-'+m+'-'+d;
}

function generatePDF(info, outputPath){
    var doc = new jsPDF({orientation:'landscape', unit:'mm', format:'a4'});
    var st = info.settings;

    doc.setFontSize(16); doc.setFont('helvetica','bold'); doc.setTextColor(10,76,134);
    doc.text('TAXI ROMONTOIS SA   026 / 655.11.10', 10, 15);

    var y=25;
    doc.setFontSize(11); doc.setTextColor(0,0,0);
    doc.text("Fiche de contrôle du transport des enfants de l'école : "+(st.schoolName||''), 10, y);

    y+=5; doc.setFontSize(9); doc.setFont('helvetica','normal');
    doc.text('Année scolaire '+(st.schoolYear||'')+'          Course n° '+(st.courseNumber||'')+'  —  '+(st.courseName||''), 10, y);

    y+=5;
    doc.text('Nom et prénom chauffeur : '+(st.driverName||''), 10, y);
    var fri = addDays(info.weekKey, 4);
    doc.text('Mois de '+MOIS[fri.getMonth()]+' '+fri.getFullYear(), 200, y);

    y+=5;
    doc.text('Véhicule : '+(st.vehicle||'')+'          Plaque : '+(st.plate||''), 10, y);

    y+=5; doc.setFontSize(7); doc.setTextColor(80,80,80);
    doc.text('X = présent     A = absence annoncée < 30 min.     M = absence annoncée > 30 min.     O = enfant hors programme', 10, y);
    y+=4;

    var children = info.children || [];
    var wd = info.weekData || {};
    var names = children.map(function(c){ return c.name; });
    var head = [['','Heure'].concat(names)];
    var body = [];

    for(var d=0;d<5;d++){
        var ds = fmtShort(addDays(info.weekKey, d));
        for(var sl=0;sl<5;sl++){
            var row=[];
            if(sl===0) row.push({
                content: DLET[d].join('\n'), rowSpan:5,
                styles:{fontStyle:'bold',halign:'center',valign:'middle',fillColor:[10,76,134],textColor:[255,255,255],fontSize:9,cellWidth:10}
            });
            if(sl===0){
                row.push({content:'Date : '+ds, styles:{fontStyle:'bold',fillColor:[168,212,240],fontSize:8}});
                for(var c=0;c<names.length;c++) row.push({content:'',styles:{fillColor:[168,212,240]}});
            } else {
                row.push({content:SLOTS[sl-1], styles:{fontSize:8,fillColor:[232,244,253]}});
                children.forEach(function(ch){
                    var v = wd[ch.id+'_'+d+'_'+(sl-1)] || '';
                    var cs = {halign:'center',fontSize:11,fontStyle:'bold'};
                    if(v==='X'){cs.fillColor=[200,240,200];cs.textColor=[26,110,26];}
                    else if(v==='A'){cs.fillColor=[245,198,203];cs.textColor=[139,26,37];}
                    else if(v==='M'){cs.fillColor=[255,238,186];cs.textColor=[122,92,0];}
                    else if(v==='O'){cs.fillColor=[214,216,219];cs.textColor=[56,61,65];}
                    row.push({content:v,styles:cs});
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

    var buf = doc.output('arraybuffer');
    fs.writeFileSync(outputPath, Buffer.from(buf));
    console.log('  PDF: '+path.basename(outputPath));
}

function generateXLSX(info, outputPath){
    var st = info.settings;
    var children = info.children || [];
    var wd = info.weekData || {};
    var data = [];

    data.push(['TAXI ROMONTOIS SA','','026 / 655.11.10']);
    data.push([]);
    data.push(["Fiche de contrôle du transport des enfants de l'école : "+(st.schoolName||'')]);
    data.push(['Année scolaire '+(st.schoolYear||''),'','Course n° '+(st.courseNumber||'')+' — '+(st.courseName||'')]);
    data.push(['Nom et prénom chauffeur : '+(st.driverName||'')]);
    var fri = addDays(info.weekKey, 4);
    data.push(['Mois de '+MOIS[fri.getMonth()]+' '+fri.getFullYear()]);
    data.push(['Véhicule : '+(st.vehicle||''),'','Plaque : '+(st.plate||'')]);
    data.push([]);
    data.push(['','X = présent','A = abs. < 30 min','M = abs. > 30 min','O = hors programme']);
    data.push([]);

    var names = children.map(function(c){ return c.name; });
    data.push(['Jour','Heure'].concat(names));

    for(var d=0;d<5;d++){
        var ds = fmtShort(addDays(info.weekKey, d));
        var dr = [DAYS[d],'Date : '+ds]; for(var c=0;c<names.length;c++) dr.push('');
        data.push(dr);
        for(var sl=0;sl<4;sl++){
            var row=['',SLOTS[sl]];
            children.forEach(function(ch){ row.push(wd[ch.id+'_'+d+'_'+sl]||''); });
            data.push(row);
        }
    }

    var wb = XLSX.utils.book_new();
    var ws = XLSX.utils.aoa_to_sheet(data);
    ws['!cols']=[{wch:14},{wch:16}].concat(names.map(function(){return{wch:14};}));
    XLSX.utils.book_append_sheet(wb,ws,'Fiche de contrôle');
    XLSX.writeFile(wb, outputPath);
    console.log('  XLSX: '+path.basename(outputPath));
}

// ===== MAIN =====
function main(){
    console.log('=== Génération des rapports hebdomadaires ===');
    console.log('Date: '+new Date().toISOString());

    // Créer le dossier reports/ s'il n'existe pas
    if(!fs.existsSync(REPORTS_DIR)) fs.mkdirSync(REPORTS_DIR, {recursive:true});

    // Lire tous les fichiers JSON dans data/
    if(!fs.existsSync(DATA_DIR)){
        console.log('Aucun dossier data/ trouvé. Rien à générer.');
        return;
    }

    var files = fs.readdirSync(DATA_DIR).filter(function(f){ return f.endsWith('.json'); });
    if(!files.length){
        console.log('Aucun fichier de données trouvé.');
        return;
    }

    var targetWeek = currentWeekKey();
    console.log('Semaine cible: '+targetWeek);
    console.log('Fichiers trouvés: '+files.length);

    var generated = 0;

    files.forEach(function(filename){
        try {
            var filepath = path.join(DATA_DIR, filename);
            var raw = fs.readFileSync(filepath, 'utf8');
            var info = JSON.parse(raw);

            // Générer pour la semaine courante ou le fichier le plus récent
            if(info.weekKey !== targetWeek){
                console.log('  Skip '+filename+' (semaine '+info.weekKey+', attendu '+targetWeek+')');
                return;
            }

            if(!info.children || !info.children.length){
                console.log('  Skip '+filename+' (aucun enfant)');
                return;
            }

            console.log('\nTraitement: '+filename);

            // Nom du fichier de sortie
            var fri = addDays(info.weekKey, 4);
            var ds = fri.getFullYear()+'.'+String(fri.getMonth()+1).padStart(2,'0')+'.'+String(fri.getDate()).padStart(2,'0');
            var cn = sanitize(info.settings.courseNumber||'course');
            var cname = sanitize(info.settings.courseName||'');
            var sc = sanitize(info.settings.schoolName||'ecole');
            var dr = sanitize(info.settings.driverName||'chauffeur');
            var cl = cname ? cn+'_'+cname : cn;
            var baseName = ds+'_'+cl+'_'+sc+'_'+dr;

            generatePDF(info, path.join(REPORTS_DIR, baseName+'.pdf'));
            generateXLSX(info, path.join(REPORTS_DIR, baseName+'.xlsx'));
            generated++;

        } catch(e){
            console.error('Erreur avec '+filename+':', e.message);
        }
    });

    console.log('\n=== Terminé: '+generated+' rapport(s) généré(s) ===');
}

main();
