import { Capacitor } from '@capacitor/core';
import { Filesystem, Directory, Encoding } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

(function() {
    if (window.pdfjsLib) {
        window.pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js';
    }

    const fileInput = document.getElementById('fileInput');
    const dropZone = document.getElementById('dropZone');
    const fileInfo = document.getElementById('fileInfo');
    const fileName = document.getElementById('fileName');
    const fileSize = document.getElementById('fileSize');
    const statsBar = document.getElementById('statsBar');
    const pageCount = document.getElementById('pageCount');
    const charCount = document.getElementById('charCount');
    const wordCount = document.getElementById('wordCount');
    const metaContainer = document.getElementById('metaContainer');
    const output = document.getElementById('output');
    const extractBtn = document.getElementById('extractBtn');
    const copyBtn = document.getElementById('copyBtn');
    const downloadBtn = document.getElementById('downloadBtn');
    const jsonBtn = document.getElementById('jsonBtn');
    const summarizeBtn = document.getElementById('summarizeBtn');
    const clearBtn = document.getElementById('clearBtn');
    const loader = document.getElementById('loader');
    const loaderStatus = document.getElementById('loaderStatus');
    const pageRange = document.getElementById('pageRange');
    const previewSection = document.getElementById('previewSection');
    const previewGrid = document.getElementById('previewGrid');
    const searchBox = document.getElementById('searchBox');
    const searchInput = document.getElementById('searchInput');
    const matchCount = document.getElementById('matchCount');
    const themeToggle = document.getElementById('themeToggle');
    const themeIcon = document.getElementById('themeIcon');
    const themeText = document.getElementById('themeText');
    const summarySection = document.getElementById('summarySection');
    const summaryBox = document.getElementById('summaryBox');
    const copySummaryBtn = document.getElementById('copySummaryBtn');

    let currentPdfData = null;
    let currentText = '';
    let currentMetadata = {};
    let currentNumPages = 0;
    let currentPdfDoc = null;
    let summarizerPipeline = null;

    const htmlEl = document.documentElement;

    function applyTheme(isDark) {
        if (isDark) {
            htmlEl.classList.add('dark');
            themeIcon.textContent = '🌙';
            themeText.textContent = 'Dark';
        } else {
            htmlEl.classList.remove('dark');
            themeIcon.textContent = '☀️';
            themeText.textContent = 'Light';
        }
        localStorage.setItem('theme_preference', isDark ? 'dark' : 'light');
    }

    const savedTheme = localStorage.getItem('theme_preference');
    if (savedTheme === 'dark' || (!savedTheme && window.matchMedia('(prefers-color-scheme: dark)').matches)) {
        applyTheme(true);
    } else {
        applyTheme(false);
    }

    themeToggle.addEventListener('click', () => {
        applyTheme(!htmlEl.classList.contains('dark'));
    });

    function copyToClipboard(textToCopy, btnElement) {
        if (!textToCopy) return;

        const onSuccess = () => {
            const originalHTML = btnElement.innerHTML;
            btnElement.innerHTML = '✅ Copied!';
            setTimeout(() => { btnElement.innerHTML = originalHTML; }, 1800);
        };

        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(textToCopy)
                .then(onSuccess)
                .catch(() => fallbackCopy(textToCopy, onSuccess));
        } else {
            fallbackCopy(textToCopy, onSuccess);
        }
    }

    function fallbackCopy(text, callback) {
        const textArea = document.createElement('textarea');
        textArea.value = text;
        textArea.style.position = 'fixed';
        textArea.style.left = '-9999px';
        textArea.style.top = '0';
        document.body.appendChild(textArea);
        textArea.focus();
        textArea.select();
        try {
            document.execCommand('copy');
            callback();
        } catch (err) {
            console.error('Fallback copy failed:', err);
        }
        document.body.removeChild(textArea);
    }

    async function saveOrDownloadFile(filename, content, mimeType) {
        // 1. Try Capacitor Native Filesystem + Share for Android Native App
        if (Capacitor.isNativePlatform()) {
            try {
                const writeResult = await Filesystem.writeFile({
                    path: filename,
                    data: content,
                    directory: Directory.Cache,
                    encoding: Encoding.UTF8
                });

                await Share.share({
                    title: filename,
                    text: 'Extracted PDF file',
                    url: writeResult.uri,
                    dialogTitle: 'Save or Share Extracted File'
                });
                return;
            } catch (capErr) {
                console.error('Capacitor Native Save Error:', capErr);
            }
        }

        // 2. Try Web Share API (Mobile Browsers / WebViews)
        try {
            const file = new File([content], filename, { type: mimeType });
            if (navigator.canShare && navigator.canShare({ files: [file] })) {
                await navigator.share({
                    files: [file],
                    title: filename
                });
                return;
            }
        } catch (shareErr) {
            console.warn('Web Share API fallback triggered:', shareErr);
        }

        // 3. Fallback for Desktop Browsers (Blob & Data URI)
        try {
            const blob = new Blob([content], { type: mimeType });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            setTimeout(() => {
                document.body.removeChild(a);
                URL.revokeObjectURL(url);
            }, 1000);
        } catch (err) {
            console.error('Download error:', err);
            // Fallback: Copy to clipboard if download completely fails on locked WebViews
            copyToClipboard(content, mimeType.includes('json') ? jsonBtn : downloadBtn);
        }
    }

    function formatBytes(bytes) {
        if (bytes === 0) return '0 Bytes';
        const k = 1024;
        const sizes = ['Bytes', 'KB', 'MB', 'GB'];
        const i = Math.floor(Math.log(bytes) / Math.log(k));
        return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + ' ' + sizes[i];
    }

    function parsePageRange(input, totalPages) {
        if (!input || input.trim() === '' || input.trim().toLowerCase() === 'all') {
            return Array.from({ length: totalPages }, (_, i) => i + 1);
        }
        const parts = input.split(',').map(s => s.trim());
        const pages = new Set();
        for (const part of parts) {
            if (part.includes('-')) {
                const [start, end] = part.split('-').map(Number);
                if (!isNaN(start) && !isNaN(end) && start >= 1 && end <= totalPages && start <= end) {
                    for (let i = start; i <= end; i++) pages.add(i);
                }
            } else {
                const p = Number(part);
                if (!isNaN(p) && p >= 1 && p <= totalPages) pages.add(p);
            }
        }
        return pages.size ? Array.from(pages).sort((a, b) => a - b) : Array.from({ length: totalPages }, (_, i) => i + 1);
    }

    function countWords(str) {
        return str.trim() ? str.trim().split(/\s+/).length : 0;
    }

    function escapeHtml(str) {
        return str.replace(/[&<>"']/g, function(m) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#039;' }[m];
        });
    }

    function toggleLoading(show, message = 'Processing...') {
        loaderStatus.textContent = message;
        loader.classList.toggle('hidden', !show);
        loader.classList.toggle('flex', show);
        extractBtn.disabled = show;
    }

    async function processPdf(arrayBuffer, rangeStr) {
        try {
            toggleLoading(true, 'Extracting text...');
            output.innerHTML = '<span class="text-blue-500 dark:text-blue-400 font-sans">⏳ Parsing PDF document...</span>';

            const pdfDoc = await window.pdfjsLib.getDocument({ data: arrayBuffer }).promise;
            currentPdfDoc = pdfDoc;
            const totalPages = pdfDoc.numPages;
            const selectedPages = parsePageRange(rangeStr, totalPages);

            if (selectedPages.length === 0) {
                output.innerHTML = '<span class="text-red-500 font-sans">⚠️ Invalid page range specified.</span>';
                toggleLoading(false);
                return;
            }

            let extractedText = '';
            const metadata = await pdfDoc.getMetadata().catch(() => ({}));
            const info = metadata.info || {};

            for (let i = 0; i < selectedPages.length; i++) {
                const pageNum = selectedPages[i];
                loaderStatus.textContent = `Processing page ${i + 1} of ${selectedPages.length}...`;
                const page = await pdfDoc.getPage(pageNum);
                const textContent = await page.getTextContent();
                const pageText = textContent.items.map(item => item.str).join(' ');
                extractedText += `--- Page ${pageNum} ---\n` + pageText + '\n\n';
            }

            extractedText = extractedText.trim();
            currentText = extractedText;
            currentMetadata = info;
            currentNumPages = totalPages;

            statsBar.classList.remove('hidden');
            statsBar.classList.add('flex');
            pageCount.textContent = totalPages;
            charCount.textContent = extractedText.length.toLocaleString();
            wordCount.textContent = countWords(extractedText).toLocaleString();

            metaContainer.classList.remove('hidden');
            const keys = ['Title', 'Author', 'Subject', 'Creator', 'Producer', 'CreationDate'];
            let metaHTML = '';
            let countMeta = 0;
            for (const k of keys) {
                if (info[k] && info[k].toString().trim()) {
                    countMeta++;
                    metaHTML += `<div><span class="text-gray-400 block">${k}</span><span class="font-medium text-gray-800 dark:text-gray-200">${escapeHtml(String(info[k]))}</span></div>`;
                }
            }
            metaContainer.innerHTML = countMeta ? metaHTML : '<div class="col-span-full text-gray-400">No document metadata found.</div>';

            renderOutput(extractedText, searchInput.value);

            copyBtn.disabled = false;
            downloadBtn.disabled = false;
            jsonBtn.disabled = false;
            summarizeBtn.disabled = false;
            searchBox.classList.remove('hidden');

            await renderPagePreviews(pdfDoc, selectedPages);

        } catch (err) {
            console.error('PDF Extraction Error:', err);
            output.innerHTML = `<span class="text-red-500 font-sans">❌ Extraction Failed: ${escapeHtml(err.message || 'Unknown error parsing PDF')}</span>`;
        } finally {
            toggleLoading(false);
        }
    }

    async function renderPagePreviews(pdfDoc, pages) {
        previewGrid.innerHTML = '';
        const maxPreviews = Math.min(pages.length, 12);

        for (let i = 0; i < maxPreviews; i++) {
            const pageNum = pages[i];
            try {
                const page = await pdfDoc.getPage(pageNum);
                const viewport = page.getViewport({ scale: 0.25 });
                const canvas = document.createElement('canvas');
                const ctx = canvas.getContext('2d');
                canvas.width = viewport.width;
                canvas.height = viewport.height;
                canvas.className = 'rounded-lg border border-gray-300 dark:border-gray-700 shadow-sm bg-white';

                await page.render({ canvasContext: ctx, viewport }).promise;

                const wrapper = document.createElement('div');
                wrapper.className = 'flex flex-col items-center gap-1';
                const label = document.createElement('span');
                label.textContent = `Pg ${pageNum}`;
                label.className = 'text-xs text-gray-500 font-medium';

                wrapper.appendChild(canvas);
                wrapper.appendChild(label);
                previewGrid.appendChild(wrapper);
            } catch (e) {
                console.warn(`Failed preview for page ${pageNum}`, e);
            }
        }

        if (pages.length > 12) {
            const more = document.createElement('div');
            more.className = 'flex items-center justify-center text-xs text-gray-400 p-4 border border-dashed border-gray-300 dark:border-gray-700 rounded-lg';
            more.textContent = `+${pages.length - 12} more pages`;
            previewGrid.appendChild(more);
        }

        previewSection.classList.remove('hidden');
    }

    function renderOutput(text, query) {
        if (!text) {
            output.innerHTML = '<span class="text-gray-400 italic">No text extracted.</span>';
            return;
        }
        if (!query || query.trim() === '') {
            output.textContent = text;
            matchCount.textContent = '0 matches';
            return;
        }

        const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const regex = new RegExp(`(${escaped})`, 'gi');
        const parts = text.split(regex);
        
        const matches = (text.match(new RegExp(escaped, 'gi')) || []).length;
        matchCount.textContent = `${matches} match${matches === 1 ? '' : 'es'}`;

        const html = parts.map(part => 
            regex.test(part) 
                ? `<mark class="bg-yellow-300 dark:bg-yellow-500/80 text-black rounded px-0.5">${escapeHtml(part)}</mark>`
                : escapeHtml(part)
        ).join('');

        output.innerHTML = html;
    }

    async function summarizeExtractedText(text) {
        if (!text || text.trim().length < 40) {
            summaryBox.innerHTML = '<span class="text-amber-500">⚠️ Text is too short to generate a summary.</span>';
            summarySection.classList.remove('hidden');
            return;
        }

        summarySection.classList.remove('hidden');
        summaryBox.innerHTML = '<span class="text-purple-600 dark:text-purple-400 font-medium">⏳ Generating summary...</span>';
        summarizeBtn.disabled = true;

        try {
            try {
                if (!summarizerPipeline) {
                    const { pipeline } = await import('https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2');
                    summarizerPipeline = await pipeline('summarization', 'Xenova/distilbart-cnn-6-6');
                }
                const result = await summarizerPipeline(text.slice(0, 2000), {
                    max_length: 120,
                    min_length: 30,
                    do_sample: false
                });
                if (result && result[0] && result[0].summary_text) {
                    summaryBox.innerHTML = `<p class="leading-relaxed">${escapeHtml(result[0].summary_text)}</p>`;
                    return;
                }
            } catch (mErr) {
                console.warn('Transformer pipeline fallback triggered:', mErr);
            }

            const sentences = text.split(/(?<=[.?!])\s+/).filter(s => s.trim().length > 15 && !s.startsWith('--- Page'));
            if (sentences.length > 0) {
                const topSentences = sentences.slice(0, Math.min(5, sentences.length));
                summaryBox.innerHTML = `
                    <p class="font-semibold text-purple-600 dark:text-purple-400 mb-2">Key Extracted Highlights:</p>
                    <ul class="list-disc list-inside space-y-1.5">
                        ${topSentences.map(s => `<li>${escapeHtml(s.trim())}</li>`).join('')}
                    </ul>
                `;
            } else {
                summaryBox.textContent = text.slice(0, 300) + '...';
            }
        } catch (err) {
            summaryBox.innerHTML = `<span class="text-red-500">❌ Summary error: ${escapeHtml(err.message)}</span>`;
        } finally {
            summarizeBtn.disabled = false;
        }
    }

    function handleFile(file) {
        if (!file || file.type !== 'application/pdf') {
            output.innerHTML = '<span class="text-red-500 font-sans">⚠️ Please upload a valid PDF file (.pdf).</span>';
            return;
        }

        fileName.textContent = file.name;
        fileSize.textContent = formatBytes(file.size);
        fileInfo.classList.remove('hidden');
        fileInfo.classList.add('flex');

        output.innerHTML = '<span class="text-blue-500 font-sans">📥 File loaded. Click "Extract Text" to process.</span>';
        extractBtn.disabled = false;

        const reader = new FileReader();
        reader.onload = function(e) {
            currentPdfData = e.target.result;
        };
        reader.readAsArrayBuffer(file);
    }

    dropZone.addEventListener('dragover', (e) => {
        e.preventDefault();
        dropZone.classList.add('border-blue-500', 'bg-blue-50/50', 'dark:bg-blue-950/30');
    });

    dropZone.addEventListener('dragleave', () => {
        dropZone.classList.remove('border-blue-500', 'bg-blue-50/50', 'dark:bg-blue-950/30');
    });

    dropZone.addEventListener('drop', (e) => {
        e.preventDefault();
        dropZone.classList.remove('border-blue-500', 'bg-blue-50/50', 'dark:bg-blue-950/30');
        if (e.dataTransfer.files.length) handleFile(e.dataTransfer.files[0]);
    });

    fileInput.addEventListener('change', function() {
        if (this.files.length) handleFile(this.files[0]);
    });

    extractBtn.addEventListener('click', () => {
        if (currentPdfData) processPdf(currentPdfData, pageRange.value);
    });

    copyBtn.addEventListener('click', function() {
        copyToClipboard(currentText, copyBtn);
    });

    copySummaryBtn.addEventListener('click', function() {
        copyToClipboard(summaryBox.textContent, copySummaryBtn);
    });

    downloadBtn.addEventListener('click', () => {
        if (!currentText) return;
        const fn = (fileName.textContent.replace('.pdf', '') || 'extracted') + '_text.txt';
        saveOrDownloadFile(fn, currentText, 'text/plain;charset=utf-8');
    });

    jsonBtn.addEventListener('click', () => {
        if (!currentText) return;
        const payload = {
            fileName: fileName.textContent,
            pageCount: currentNumPages,
            characterCount: currentText.length,
            wordCount: countWords(currentText),
            metadata: currentMetadata,
            text: currentText
        };
        const fn = (fileName.textContent.replace('.pdf', '') || 'extracted') + '_data.json';
        saveOrDownloadFile(fn, JSON.stringify(payload, null, 2), 'application/json;charset=utf-8');
    });

    summarizeBtn.addEventListener('click', () => {
        summarizeExtractedText(currentText);
    });

    searchInput.addEventListener('input', function() {
        renderOutput(currentText, this.value);
    });

    clearBtn.addEventListener('click', () => {
        currentPdfData = null;
        currentText = '';
        currentPdfDoc = null;
        fileInput.value = '';
        fileInfo.classList.add('hidden');
        statsBar.classList.add('hidden');
        metaContainer.classList.add('hidden');
        previewSection.classList.add('hidden');
        searchBox.classList.add('hidden');
        summarySection.classList.add('hidden');
        output.innerHTML = '<span class="text-gray-400 italic font-sans">⬆ Upload a PDF, customize range if needed, then click "Extract Text".</span>';
        extractBtn.disabled = true;
        copyBtn.disabled = true;
        downloadBtn.disabled = true;
        jsonBtn.disabled = true;
        summarizeBtn.disabled = true;
    });

})();
