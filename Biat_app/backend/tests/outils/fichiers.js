// Fabrique de petits fichiers de test (PDF, DOCX, PPTX, XLSX) au contenu fictif.
const JSZip = require('jszip');
const PDFDocument = require('pdfkit');

const echapper = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function pdf(pages) {
    return new Promise((ok) => {
        const d = new PDFDocument();
        const morceaux = [];
        d.on('data', (c) => morceaux.push(c));
        d.on('end', () => ok(Buffer.concat(morceaux)));
        pages.forEach((p, i) => { if (i) d.addPage(); d.text(p); });
        d.end();
    });
}

async function docx(paragraphes) {
    const z = new JSZip();
    z.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>');
    z.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
    z.file('word/document.xml', `<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${paragraphes.map((p) => `<w:p><w:r><w:t>${echapper(p)}</w:t></w:r></w:p>`).join('')}</w:body></w:document>`);
    return z.generateAsync({ type: 'nodebuffer' });
}

async function pptx(diapos) {
    const z = new JSZip();
    z.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>');
    diapos.forEach((lignes, i) => {
        z.file(`ppt/slides/slide${i + 1}.xml`, `<?xml version="1.0" encoding="UTF-8"?><p:sld xmlns:p="p" xmlns:a="a"><p:txBody>${lignes.map((l) => `<a:p><a:r><a:t>${echapper(l)}</a:t></a:r></a:p>`).join('')}</p:txBody></p:sld>`);
    });
    return z.generateAsync({ type: 'nodebuffer' });
}

async function xlsx(nomFeuille, lignes) {
    const z = new JSZip();
    const partages = [];
    const idx = (v) => { let i = partages.indexOf(v); if (i < 0) { partages.push(v); i = partages.length - 1; } return i; };
    const rows = lignes.map((l, r) => `<row r="${r + 1}">${l.map((v) => (typeof v === 'number' ? `<c><v>${v}</v></c>` : `<c t="s"><v>${idx(v)}</v></c>`)).join('')}</row>`).join('');
    z.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"/>');
    z.file('xl/workbook.xml', `<workbook><sheets><sheet name="${echapper(nomFeuille)}" sheetId="1"/></sheets></workbook>`);
    z.file('xl/sharedStrings.xml', `<sst>${partages.map((s) => `<si><t>${echapper(s)}</t></si>`).join('')}</sst>`);
    z.file('xl/worksheets/sheet1.xml', `<worksheet><sheetData>${rows}</sheetData></worksheet>`);
    return z.generateAsync({ type: 'nodebuffer' });
}

module.exports = { pdf, docx, pptx, xlsx };
