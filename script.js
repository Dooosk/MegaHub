const app = {
    synth: window.speechSynthesis,
    voices: [],
    currentPos: 0,

    init() {
        this.loadVoices();
        if (speechSynthesis.onvoiceschanged !== undefined) {
            speechSynthesis.onvoiceschanged = () => this.loadVoices();
        }
        this.initEventListeners();
    },

    loadVoices() {
        const allVoices = this.synth.getVoices();
        // Сортировка: Сначала РУ, потом остальные
        this.voices = [
            ...allVoices.filter(v => v.lang.includes('ru')),
            ...allVoices.filter(v => !v.lang.includes('ru'))
        ];
        
        const sel = document.getElementById('voiceSelect');
        sel.innerHTML = this.voices.map((v, i) => 
            `<option value="${i}">${v.lang.includes('ru') ? '🇷🇺 ' : '🌐 '}${v.name}</option>`
        ).join('');
    },

    initEventListeners() {
        const inputs = ['rate', 'pitch', 'volume'];
        inputs.forEach(id => {
            document.getElementById(id).oninput = (e) => {
                document.getElementById(id.charAt(0) + 'Val').innerText = e.target.value;
                if (this.synth.speaking) this.updateOnTheFly();
            };
        });

        document.getElementById('filePicker').onchange = (e) => this.handleFileUpload(e);
    },

    async handleFileUpload(e) {
        const file = e.target.files[0];
        if (!file) return;
        const status = document.getElementById('statusBar');
        const editor = document.getElementById('mainEditor');
        const ext = file.name.split('.').pop().toLowerCase();
        
        status.innerText = "Обработка файла...";

        if (ext === 'txt') {
            const r = new FileReader();
            r.onload = (ev) => { editor.value = ev.target.result; status.innerText = "TXT готов"; };
            r.readAsText(file);
        } 
        else if (ext === 'docx') {
            const r = new FileReader();
            r.onload = (ev) => {
                mammoth.extractRawText({arrayBuffer: ev.target.result})
                    .then(res => { editor.value = res.value; status.innerText = "Word документ готов"; });
            };
            r.readAsArrayBuffer(file);
        }
        else if (ext === 'pdf') {
            const r = new FileReader();
            r.onload = async function() {
                const typedarray = new Uint8Array(this.result);
                pdfjsLib.GlobalWorkerOptions.workerSrc = 'https://cdnjs.cloudflare.com/ajax/libs/pdf.js/2.10.377/pdf.worker.min.js';
                const pdf = await pdfjsLib.getDocument(typedarray).promise;
                let t = "";
                for (let i = 1; i <= pdf.numPages; i++) {
                    const p = await pdf.getPage(i);
                    const c = await p.getTextContent();
                    t += c.items.map(it => it.str).join(" ") + " ";
                }
                editor.value = t;
                status.innerText = "PDF документ готов";
            };
            r.readAsArrayBuffer(file);
        }
    },

    updateOnTheFly() {
        const text = document.getElementById('mainEditor').value;
        this.speak(text.substring(this.currentPos));
    },

    speak(text) {
        if (!text.trim()) return;
        this.synth.cancel();

        const u = new SpeechSynthesisUtterance(text);
        u.voice = this.voices[document.getElementById('voiceSelect').value];
        u.rate = document.getElementById('rate').value;
        u.pitch = document.getElementById('pitch').value;
        u.volume = document.getElementById('volume').value;

        u.onboundary = (e) => { this.currentPos = e.charIndex; };
        u.onstart = () => document.getElementById('statusBar').innerText = "Статус: Читаю...";
        u.onend = () => document.getElementById('statusBar').innerText = "Статус: Завершено";

        this.synth.speak(u);
    },

    readAll() { this.currentPos = 0; this.speak(document.getElementById('mainEditor').value); },

    readSelected() {
        const area = document.getElementById('mainEditor');
        const sel = area.value.substring(area.selectionStart, area.selectionEnd);
        if (sel) this.speak(sel); else alert("Выделите фрагмент текста!");
    },

    stop() { this.synth.cancel(); this.currentPos = 0; document.getElementById('statusBar').innerText = "Статус: Остановлено"; }
};

// Запуск приложения
app.init();