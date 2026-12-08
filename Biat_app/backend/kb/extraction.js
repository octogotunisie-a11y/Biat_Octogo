// backend/kb/extraction.js
// -----------------------------------------------------------------------------
// Extraction du texte des documents de la Knowledge Bank, sans service externe :
// PDF (pdf-parse), DOCX (mammoth), PPTX et XLSX (lecture directe du XML Office
// avec jszip), TXT / MD / CSV (UTF-8).
// Chaque extraction renvoie des « sections » repérables (page, diapositive,
// feuille) pour pouvoir citer la source exacte d'un passage.
// -----------------------------------------------------------------------------
const JSZip = require('jszip');

const FORMATS = {
    pdf: { libelle: 'PDF', mime: 'application/pdf' },
    docx: { libelle: 'Word', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' },
    pptx: { libelle: 'PowerPoint', mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' },
    xlsx: { libelle: 'Excel', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
    txt: { libelle: 'Texte', mime: 'text/plain' },
    md: { libelle: 'Markdown', mime: 'text/markdown' },
    csv: { libelle: 'CSV', mime: 'text/csv' },
};

class ErreurExtraction extends Error {}

// Contrôle de la signature du fichier : l'extension seule ne suffit pas.
function verifierSignature(buffer, ext) {
    const debut = buffer.subarray(0, 5).toString('latin1');
    if (ext === 'pdf') return debut.startsWith('%PDF');
    if (['docx', 'pptx', 'xlsx'].includes(ext)) return buffer[0] === 0x50 && buffer[1] === 0x4b; // « PK » (zip)
    // Texte : UTF-8 valide et sans octet nul.
    if (buffer.includes(0)) return false;
    return Buffer.from(buffer.toString('utf8'), 'utf8').equals(buffer);
}

const decoderXml = (s) => s
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&amp;/g, '&');

const numeroDansNom = (nom) => Number((/(\d+)\.xml$/.exec(nom) || [])[1] || 0);

async function ouvrirZip(buffer) {
    try { return await JSZip.loadAsync(buffer); } catch { throw new ErreurExtraction('Fichier Office illisible ou corrompu.'); }
}

async function extrairePdf(buffer) {
    const { PDFParse } = require('pdf-parse');
    const parser = new PDFParse({ data: new Uint8Array(buffer) });
    try {
        const r = await parser.getText();
        const pages = (r.pages || []).map((p, i) => ({ reference: `p. ${p.num || i + 1}`, texte: p.text || '' }));
        return pages.length ? pages : [{ reference: '', texte: r.text || '' }];
    } catch (e) {
        if (e && e.name === 'PasswordException') throw new ErreurExtraction('PDF protégé par mot de passe : retirez la protection avant de le déposer.');
        throw new ErreurExtraction('PDF illisible ou corrompu.');
    } finally {
        await parser.destroy().catch(() => {});
    }
}

async function extraireDocx(buffer) {
    const mammoth = require('mammoth');
    try {
        const r = await mammoth.extractRawText({ buffer });
        return [{ reference: '', texte: r.value || '' }];
    } catch { throw new ErreurExtraction('Document Word illisible ou corrompu.'); }
}

async function extrairePptx(buffer) {
    const zip = await ouvrirZip(buffer);
    const diapos = Object.keys(zip.files).filter((n) => /^ppt\/slides\/slide\d+\.xml$/.test(n)).sort((a, b) => numeroDansNom(a) - numeroDansNom(b));
    const sections = [];
    for (const nom of diapos) {
        const xml = await zip.file(nom).async('string');
        // Un paragraphe <a:p> par ligne, ses runs <a:t> concaténés.
        const lignes = (xml.match(/<a:p[ >][\s\S]*?<\/a:p>/g) || [])
            .map((p) => (p.match(/<a:t>([\s\S]*?)<\/a:t>/g) || []).map((t) => decoderXml(t.replace(/<\/?a:t>/g, ''))).join(''))
            .filter((l) => l.trim());
        // Les notes sont reliées à la diapositive par son fichier de relations.
        const rels = zip.file(nom.replace('slides/', 'slides/_rels/') + '.rels');
        const cible = rels ? (/Target="\.\.\/notesSlides\/(notesSlide\d+\.xml)"/.exec(await rels.async('string')) || [])[1] : null;
        const notes = cible ? zip.file(`ppt/notesSlides/${cible}`) : null;
        if (notes) {
            const n = (await notes.async('string')).match(/<a:t>([\s\S]*?)<\/a:t>/g) || [];
            const texteNotes = n.map((t) => decoderXml(t.replace(/<\/?a:t>/g, ''))).join(' ').trim();
            if (texteNotes) lignes.push(`Notes : ${texteNotes}`);
        }
        sections.push({ reference: `diapositive ${numeroDansNom(nom)}`, texte: lignes.join('\n') });
    }
    return sections;
}

async function extraireXlsx(buffer) {
    const zip = await ouvrirZip(buffer);
    const partages = [];
    const ss = zip.file('xl/sharedStrings.xml');
    if (ss) {
        for (const si of (await ss.async('string')).match(/<si>[\s\S]*?<\/si>/g) || []) {
            partages.push((si.match(/<t[^>]*>([\s\S]*?)<\/t>/g) || []).map((t) => decoderXml(t.replace(/<\/?t[^>]*>/g, ''))).join(''));
        }
    }
    // Noms des feuilles, dans l'ordre du classeur.
    const classeur = zip.file('xl/workbook.xml') ? await zip.file('xl/workbook.xml').async('string') : '';
    const noms = [...classeur.matchAll(/<sheet [^>]*name="([^"]+)"/g)].map((m) => decoderXml(m[1]));
    const feuilles = Object.keys(zip.files).filter((n) => /^xl\/worksheets\/sheet\d+\.xml$/.test(n)).sort((a, b) => numeroDansNom(a) - numeroDansNom(b));
    const sections = [];
    for (let i = 0; i < feuilles.length; i++) {
        const xml = await zip.file(feuilles[i]).async('string');
        const lignes = [];
        for (const row of xml.match(/<row[\s\S]*?<\/row>/g) || []) {
            const cellules = [];
            for (const c of row.match(/<c(?:\s[^>]*?)?(?:\/>|>[\s\S]*?<\/c>)/g) || []) {
                const type = (/ t="(\w+)"/.exec(c) || [])[1];
                const v = (/<v>([\s\S]*?)<\/v>/.exec(c) || [])[1];
                const inline = (/<is>[\s\S]*?<t[^>]*>([\s\S]*?)<\/t>/.exec(c) || [])[1];
                let val = '';
                if (type === 's' && v !== undefined) val = partages[Number(v)] || '';
                else if (type === 'inlineStr' && inline !== undefined) val = decoderXml(inline);
                else if (v !== undefined) val = decoderXml(v);
                if (String(val).trim()) cellules.push(String(val).trim());
            }
            if (cellules.length) lignes.push(cellules.join(' | '));
        }
        sections.push({ reference: `feuille « ${noms[i] || `Feuille ${i + 1}`} »`, texte: lignes.join('\n') });
    }
    return sections;
}

/**
 * Extrait le texte d'un fichier. Renvoie { sections: [{reference, texte}], caracteres }.
 * Lève ErreurExtraction avec un message lisible si le fichier ne peut pas être lu.
 */
async function extraire(buffer, ext) {
    if (!FORMATS[ext]) throw new ErreurExtraction('Format non pris en charge.');
    if (!verifierSignature(buffer, ext)) throw new ErreurExtraction('Le contenu du fichier ne correspond pas à son extension.');
    let sections;
    if (ext === 'pdf') sections = await extrairePdf(buffer);
    else if (ext === 'docx') sections = await extraireDocx(buffer);
    else if (ext === 'pptx') sections = await extrairePptx(buffer);
    else if (ext === 'xlsx') sections = await extraireXlsx(buffer);
    else sections = [{ reference: '', texte: buffer.toString('utf8') }];
    sections = sections.map((s) => ({ ...s, texte: s.texte.replace(/\r/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim() }))
        .filter((s) => s.texte);
    const caracteres = sections.reduce((n, s) => n + s.texte.length, 0);
    if (!caracteres) {
        throw new ErreurExtraction(ext === 'pdf'
            ? 'Aucun texte lisible : le PDF est probablement une image scannée (la reconnaissance de caractères n\'est pas activée).'
            : 'Aucun texte lisible dans ce fichier.');
    }
    return { sections, caracteres };
}

module.exports = { FORMATS, extraire, verifierSignature, ErreurExtraction };
