/* 青笺 v2.1 · AI 助手文档附件。沿用 @赛博老爸 工作台许可，见 LICENSE。 */
var ChatDocuments = (function () {
  'use strict';
  const maxImages = 12, maxText = 60000;
  const docError = '无法读取这个 Word 文件。请用 Word 或 WPS 打开，另存为未加密的 .docx 后重试。';
  const pdfError = '无法读取这个 PDF。请检查文件是否完整、是否受保护，或改用逐页截图。';
  function checkImages(n) {
    if (n > maxImages) throw new Error('每轮最多处理 ' + maxImages + ' 张图片（含扫描页和配图），请拆分文档后分批添加。');
  }
  function checkText(n) {
    if (n > maxText) throw new Error('文档文字合计超过 6 万字符，请按章节或页码拆分后添加。');
  }
  function check(docs, photos) {
    checkImages(docs.reduce((sum, doc) => sum + doc.images.length, photos.length));
    checkText(docs.reduce((sum, doc) => sum + doc.body.length, 0));
  }

  async function readPDF(bytes, doc, used) {
    let pdf;
    try { pdf = PDF.open(bytes, { forChat: true }); } catch (_) { throw new Error(pdfError); }
    if (pdf.enc || !pdf.pages.length) throw new Error(pdfError);
    doc.pages = pdf.pages.length;
    checkImages(used + pdf.pages.reduce((n, page) => n + page.images.length, 0));
    const lines = [], missed = [];
    let any = false;
    for (const page of pdf.pages) {
      const n = page.i + 1, text = page.text.trim();
      lines.push('【第 ' + n + ' 页】');
      if (text) { lines.push(text); any = true; }
      if (!text && !page.images.length) { missed.push(n); lines.push('（空白或无法提取）'); }
      for (const img of page.images) {
        if (img.w * img.h > 50000000) throw new Error('PDF 第 ' + n + ' 页的图片尺寸过大，请缩小或截图后再试。');
        let url;
        try { url = await PDF.pageImage(pdf, { img, rot: page.rot }, 2000); }
        catch (_) { throw new Error('PDF 第 ' + n + ' 页的图片无法解码，请改用逐页截图或重新导出 PDF。'); }
        if (!/^data:image\/(png|jpeg);base64,/.test(url)) throw new Error(pdfError);
        doc.images.push(url);
        lines.push('〔图' + doc.images.length + '〕');
        any = true;
      }
    }
    if (!any) throw new Error('PDF 中没有可读取的文字或扫描图，请改用逐页截图。');
    if (missed.length) doc.note = '第 ' + missed.slice(0, 12).join('、') + (missed.length > 12 ? ' 等' : '') + ' 页为空白或无法提取，请核对。';
    doc.body = lines.join('\n');
  }

  async function readDocx(bytes, doc, used) {
    let word;
    try { word = docxExtract(bytes, { forChat: true }); }
    catch (e) { throw new Error(e.message === 'oversize' ? 'Word 解压后过大，请拆分后再添加。' : docError); }
    doc.body = word.text.trim();
    checkText(doc.body.length);
    checkImages(used + word.imgs.length);
    for (const [i, image] of word.imgs.entries()) {
      const url = await docxImgData(word.zip, image, 2000);
      if (!url) throw new Error('Word 中的第 ' + (i + 1) + ' 张图无法读取，请转换为 JPG 或 PNG，或将文档另存为 PDF。');
      doc.images.push(url);
    }
    if (word.warn.wmf || word.warn.eqFail) doc.note = '部分图形或公式无法提取，请核对预览并按需补充截图。';
  }

  // Word 97–2003 主文档。根据 MS-DOC §2.4.1、§3.1 的 CLX 分段表读取，不扫描旧版本或附属流。
  function binaryWord(bytes) {
    const word = cfbStream(bytes, 'WordDocument');
    if (!word || word.length < 0x1aa) throw new Error(docError);
    const fib = new DataView(word.buffer, word.byteOffset, word.byteLength);
    const flags = fib.getUint16(10, true);
    if (fib.getUint16(0, true) !== 0xa5ec || flags & 0x0100) throw new Error(docError);
    const end = fib.getUint32(0x4c, true), start = fib.getUint32(0x1a2, true), size = fib.getUint32(0x1a6, true);
    const table = cfbStream(bytes, flags & 0x0200 ? '1Table' : '0Table');
    if (!table || !size || start + size > table.length || end > word.length) throw new Error(docError);
    const clx = new DataView(table.buffer, table.byteOffset + start, size);
    let p = 0;
    while (clx.getUint8(p) === 1) p += 3 + clx.getUint16(p + 1, true);
    if (clx.getUint8(p) !== 2) throw new Error(docError);
    const len = clx.getUint32(p + 1, true), count = (len - 4) / 12;
    p += 5;
    if (!Number.isInteger(count) || count < 1 || p + len > size) throw new Error(docError);
    const pieces = p + 4 * (count + 1);
    let pos = 0, text = '';
    for (let i = 0; i < count && pos < end; i++) {
      if (clx.getUint32(p + 4 * i, true) !== pos) throw new Error(docError);
      const next = Math.min(end, clx.getUint32(p + 4 * (i + 1), true));
      const fc = clx.getUint32(pieces + 8 * i + 2, true), compressed = !!(fc & 0x40000000);
      const from = (fc & 0x3fffffff) / (compressed ? 2 : 1), to = from + (next - pos) * (compressed ? 1 : 2);
      if (next < pos || !Number.isInteger(from) || to > word.length) throw new Error(docError);
      text += u8str(word.subarray(from, to), compressed ? 'windows-1252' : 'utf-16le');
      pos = next;
    }
    if (pos !== end) throw new Error(docError);
    return text.replace(/\x13[^\x14\x15]*[\x14\x15]/g, '').replace(/[\r\v\f]/g, '\n').replace(/\x07/g, '\t')
      .replace(/[\x00-\x08\x0e-\x1f]/g, '');
  }

  // 工作台的「导出 Word」使用 HTML 或 MHTML。只读正文，模板中的内容不挂入页面。
  function htmlWord(bytes) {
    let html = decodeText(bytes).trim();
    if (/^MIME-Version:/i.test(html)) {
      const part = html.match(/Content-Type: text\/html[^\r\n]*\r?\nContent-Transfer-Encoding: base64[^\r\n]*\r?\n(?:[^\r\n]+\r?\n)*?\r?\n([a-zA-Z0-9+/=\r\n]+)\r?\n--/i);
      if (!part) throw new Error(docError);
      html = u8str(Uint8Array.from(atob(part[1]), c => c.charCodeAt(0)));
    }
    if (!/^(?:<!doctype html[^>]*>\s*)?<html[\s>]/i.test(html)) throw new Error(docError);
    const template = document.createElement('template');
    template.innerHTML = html;
    const root = template.content;
    root.querySelectorAll('script,style,noscript,title,object,iframe,xml,svg,[hidden]').forEach(el => el.remove());
    root.querySelectorAll('br,p,div,li,h1,h2,h3,h4,h5,h6,tr,td,th').forEach(el => el.after(el.matches('td,th') ? '\t' : '\n'));
    return root.textContent;
  }
  async function read(file, kind, used) {
    const bytes = await readU8(file);
    const doc = { name: file.name, format: kind.toUpperCase(), pages: 0, body: '', images: [], note: '' };
    if (kind === 'pdf') await readPDF(bytes, doc, used);
    else if (kind === 'docx') await readDocx(bytes, doc, used);
    else {
      try { doc.body = (bytes[0] === 0xd0 ? binaryWord(bytes) : htmlWord(bytes)).replace(/\n{3,}/g, '\n\n').trim(); }
      catch (_) { throw new Error(docError); }
      doc.note = '旧版 DOC 只提取正文。请核对修订内容，配图和复杂表格建议另存为 DOCX。';
    }
    if (!doc.body && !doc.images.length) throw new Error('文档中没有可读取的内容，请检查后重试。');
    checkText(doc.body.length);
    return doc;
  }
  function material(docs, photoCount) {
    let offset = photoCount;
    const rows = docs.map((doc, i) => {
      const item = { 文档: i + 1, 格式: doc.format, 正文: Mask.apply(doc.body) };
      if (doc.images.length) item.图号对应 = doc.images.map((_, j) => '图' + (j + 1) + ' 对应附件图片 ' + (++offset));
      if (doc.note) item.提取提示 = doc.note;
      return item;
    });
    return '\n\n【文档资料，按添加顺序】\n' + JSON.stringify(rows);
  }
  return { read, check, material };
})();
