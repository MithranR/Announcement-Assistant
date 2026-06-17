const scriptInput = document.getElementById("scriptInput");
const emphasisInput = document.getElementById("emphasisInput");
const startBtn = document.getElementById("startBtn");
const stopBtn = document.getElementById("stopBtn");
const analyzeBtn = document.getElementById("analyzeBtn");
const volumeMeter = document.getElementById("volumeMeter");
const statusText = document.getElementById("statusText");
const transcriptOutput = document.getElementById("transcriptOutput");
const avgVolume = document.getElementById("avgVolume");
const pace = document.getElementById("pace");
const scriptMatch = document.getElementById("scriptMatch");
const languageSelect = document.getElementById("languageSelect");

const feedbackContainer = document.getElementById("feedbackContainer");
const summaryEl = document.getElementById("summary");
const confidenceEl = document.getElementById("confidence");
const strengthsList = document.getElementById("strengthsList");
const improvementsList = document.getElementById("improvementsList");
const practiceDrillEl = document.getElementById("practiceDrill");

const translations = {
  en: {
    addScript: "1) Add Your Script",
    scriptPlaceholder: "Paste your full speech here...",
    emphasisLabel: "Emphasis phrases (comma-separated)",
    emphasisPlaceholder: 'Example: i LOVE bananas and apples, thank you everyone',
    recordPractice: "2) Record Practice",
    meterQuiet: "Quiet",
    meterLoud: "Loud",
    start: "Start",
    stop: "Stop",
    idle: "Idle",
    recording: "Recording... speak naturally.",
    recordingStopped: "Recording stopped. Click Analyze My Speech for coaching.",
    avgVolumeLabel: "Avg Volume",
    paceLabel: "Pace",
    scriptMatchLabel: "Script Match",
    liveTranscript: "Live Transcript",
    transcriptPlaceholder: "Your recognized speech will appear here while recording...",
    analyzeBtn: "Analyze My Speech",
    coachingFeedback: "3) Coaching Feedback",
    strengths: "Strengths",
    improvements: "Improvements",
    practiceDrillLabel: "Practice Drill",
    analyzing: "Generating coaching feedback...",
    ready: "Feedback ready. Practice again and compare improvements.",
    noScript: "Please paste your script before recording.",
    failed: "Could not analyze speech. Try recording again."
  },
  fr: {
    addScript: "1) Ajoutez votre script",
    scriptPlaceholder: "Collez votre discours complet ici...",
    emphasisLabel: "Phrases à accentuer (séparées par des virgules)",
    emphasisPlaceholder: 'Exemple: j\'adore les bananes et les pommes, merci à tous',
    recordPractice: "2) Enregistrez votre pratique",
    meterQuiet: "Silencieux",
    meterLoud: "Fort",
    start: "Démarrer",
    stop: "Arrêter",
    idle: "En attente",
    recording: "Enregistrement en cours... parlez naturellement.",
    recordingStopped: "Enregistrement arrêté. Cliquez sur Analyser pour les conseils.",
    avgVolumeLabel: "Volume moy.",
    paceLabel: "Rythme",
    scriptMatchLabel: "Correspondance",
    liveTranscript: "Transcription en direct",
    transcriptPlaceholder: "Votre discours reconnu apparaîtra ici...",
    analyzeBtn: "Analyser mon discours",
    coachingFeedback: "3) Conseils de coaching",
    strengths: "Forces",
    improvements: "Améliorations",
    practiceDrillLabel: "Exercice de pratique",
    analyzing: "Génération des conseils...",
    ready: "Conseils prêts. Pratiquez à nouveau et comparez les améliorations.",
    noScript: "Veuillez coller votre script avant d'enregistrer.",
    failed: "Impossible d'analyser. Réessayez."
  },
  es: {
    addScript: "1) Agregue su guión",
    scriptPlaceholder: "Pegue su discurso completo aquí...",
    emphasisLabel: "Frases para enfatizar (separadas por comas)",
    emphasisPlaceholder: 'Ejemplo: amo los plátanos y las manzanas, gracias a todos',
    recordPractice: "2) Grabar práctica",
    meterQuiet: "Silencio",
    meterLoud: "Fuerte",
    start: "Comenzar",
    stop: "Detener",
    idle: "Inactivo",
    recording: "Grabando... hable naturalmente.",
    recordingStopped: "Grabación detenida. Haga clic en Analizar para consejos.",
    avgVolumeLabel: "Vol. promedio",
    paceLabel: "Ritmo",
    scriptMatchLabel: "Coincidencia",
    liveTranscript: "Transcripción en vivo",
    transcriptPlaceholder: "Su discurso reconocido aparecerá aquí...",
    analyzeBtn: "Analizar mi discurso",
    coachingFeedback: "3) Consejos de coaching",
    strengths: "Fortalezas",
    improvements: "Mejoras",
    practiceDrillLabel: "Ejercicio de práctica",
    analyzing: "Generando consejos...",
    ready: "Consejos listos. Practique nuevamente y compare mejoras.",
    noScript: "Pegue su guión antes de grabar.",
    failed: "No se pudo analizar. Intente de nuevo."
  }
};

let currentLanguage = localStorage.getItem("appLanguage") || "en";

const speechLocales = {
  en: "en-US",
  fr: "fr-FR",
  es: "es-ES"
};

function updateUILanguage(lang) {
  const t = translations[lang];
  
  // Update text labels
  document.querySelectorAll("[data-label]").forEach((el) => {
    const key = el.dataset.label;
    if (t[key]) {
      el.textContent = t[key];
    }
  });
  
  // Update placeholders
  document.querySelectorAll("[data-placeholder]").forEach((el) => {
    const key = el.dataset.placeholder;
    if (t[key]) {
      if ("placeholder" in el) {
        el.placeholder = t[key];
      } else {
        el.textContent = t[key];
      }
    }
  });
}

function initializeUI() {
  updateUILanguage(currentLanguage);
  languageSelect.value = currentLanguage;
}

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

let mediaStream;
let audioContext;
let analyser;
let source;
let rafId;
let recognition;
let isRecording = false;

let volumeSamples = [];
let speechStartTime = 0;
let transcriptText = "";

function tokenize(text) {
  return (text || "")
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter(Boolean);
}

function calculateScriptMatch(script, transcript) {
  const scriptWords = tokenize(script);
  const spokenWords = tokenize(transcript);

  if (!scriptWords.length || !spokenWords.length) {
    return 0;
  }

  const spokenSet = new Set(spokenWords);
  const matched = scriptWords.filter((w) => spokenSet.has(w)).length;
  return Math.round((matched / scriptWords.length) * 100);
}

function computeMetrics() {
  const durationMinutes = Math.max((Date.now() - speechStartTime) / 60000, 1 / 60);
  const spokenWordCount = tokenize(transcriptText).length;
  const wordsPerMinute = Math.round(spokenWordCount / durationMinutes);

  const avgDb = volumeSamples.length
    ? Math.round(volumeSamples.reduce((sum, sample) => sum + sample, 0) / volumeSamples.length)
    : 0;

  const pauseThresholdMs = 1200;
  const longPauseCount = Math.floor(Math.max(0, (durationMinutes * 60000 - spokenWordCount * 350) / pauseThresholdMs));

  const scriptMatchPercent = calculateScriptMatch(scriptInput.value, transcriptText);

  return {
    averageDb: avgDb,
    wordsPerMinute,
    longPauseCount,
    scriptMatchPercent,
    durationSeconds: Math.round(durationMinutes * 60)
  };
}

function updateStats(metrics) {
  avgVolume.textContent = `${metrics.averageDb} dB`;
  pace.textContent = `${metrics.wordsPerMinute} WPM`;
  scriptMatch.textContent = `${metrics.scriptMatchPercent}%`;
}

function setStatus(text) {
  statusText.textContent = text;
}

function setupSpeechRecognition() {
  if (!SpeechRecognition) {
    setStatus("Speech recognition unsupported in this browser. Use Chrome/Edge desktop.");
    return null;
  }

  const recog = new SpeechRecognition();
  recog.lang = speechLocales[currentLanguage] || "en-US";
  recog.interimResults = true;
  recog.continuous = true;

  recog.onresult = (event) => {
    let interim = "";
    let finalText = "";

    for (let i = event.resultIndex; i < event.results.length; i += 1) {
      const chunk = event.results[i][0].transcript;
      if (event.results[i].isFinal) {
        finalText += `${chunk} `;
      } else {
        interim += chunk;
      }
    }

    transcriptText += finalText;
    transcriptOutput.textContent = `${transcriptText} ${interim}`.trim() || "Listening...";
  };

  recog.onerror = (event) => {
    setStatus(`Recognition error: ${event.error}`);
  };

  return recog;
}

function startVolumeTracking() {
  const data = new Uint8Array(analyser.fftSize);

  const tick = () => {
    analyser.getByteTimeDomainData(data);

    let sumSquares = 0;
    for (let i = 0; i < data.length; i += 1) {
      const centered = (data[i] - 128) / 128;
      sumSquares += centered * centered;
    }

    const rms = Math.sqrt(sumSquares / data.length);
    const db = Math.max(0, Math.round(20 * Math.log10(rms + 0.0001) + 100));
    volumeSamples.push(db);

    const meterPercent = Math.min(100, Math.max(0, db));
    volumeMeter.style.width = `${meterPercent}%`;

    if (isRecording) {
      rafId = requestAnimationFrame(tick);
    }
  };

  rafId = requestAnimationFrame(tick);
}

async function startRecording() {
  try {
    const t = translations[currentLanguage];
    if (!scriptInput.value.trim()) {
      setStatus(t.noScript);
      return;
    }

    transcriptText = "";
    transcriptOutput.textContent = t.transcriptPlaceholder;
    volumeSamples = [];
    speechStartTime = Date.now();
    feedbackContainer.classList.add("hidden");

    mediaStream = await navigator.mediaDevices.getUserMedia({ audio: true });
    audioContext = new AudioContext();
    source = audioContext.createMediaStreamSource(mediaStream);
    analyser = audioContext.createAnalyser();
    analyser.fftSize = 2048;

    source.connect(analyser);
    recognition = setupSpeechRecognition();

    if (recognition) {
      recognition.start();
    }

    isRecording = true;
    startVolumeTracking();

    startBtn.disabled = true;
    stopBtn.disabled = false;
    analyzeBtn.disabled = true;
    setStatus(t.recording);
  } catch (error) {
    console.error(error);
    setStatus("Microphone access failed. Please allow mic permission and try again.");
  }
}

function stopRecording() {
  if (!isRecording) {
    return;
  }

  isRecording = false;

  if (rafId) {
    cancelAnimationFrame(rafId);
  }

  if (recognition) {
    recognition.stop();
  }

  if (mediaStream) {
    mediaStream.getTracks().forEach((track) => track.stop());
  }

  if (audioContext) {
    audioContext.close();
  }

  const metrics = computeMetrics();
  updateStats(metrics);

  const t = translations[currentLanguage];
  startBtn.disabled = false;
  stopBtn.disabled = true;
  analyzeBtn.disabled = false;
  setStatus(t.recordingStopped);
}

function renderList(listElement, items) {
  listElement.innerHTML = "";
  items.forEach((item) => {
    const li = document.createElement("li");
    li.textContent = item;
    listElement.appendChild(li);
  });
}

async function analyzeSpeech() {
  try {
    analyzeBtn.disabled = true;
    const t = translations[currentLanguage];
    setStatus(t.analyzing);

    const metrics = computeMetrics();
    updateStats(metrics);

    const emphasisPhrases = emphasisInput.value
      .split(",")
      .map((phrase) => phrase.trim())
      .filter(Boolean);

    const response = await fetch("/api/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        scriptText: scriptInput.value,
        transcriptText,
        metrics,
        emphasisPhrases,
        language: currentLanguage
      })
    });

    if (!response.ok) {
      throw new Error("Failed to fetch feedback.");
    }

    const data = await response.json();

    summaryEl.textContent = data.summary || "Feedback ready.";
    confidenceEl.textContent = `Confidence score: ${data.confidenceScore ?? "-"}/100`;
    practiceDrillEl.textContent = data.practiceDrill || "No drill provided.";

    renderList(strengthsList, data.strengths || []);
    renderList(improvementsList, data.improvements || []);

    feedbackContainer.classList.remove("hidden");
    setStatus(t.ready);
  } catch (error) {
    console.error(error);
    const t = translations[currentLanguage];
    setStatus(t.failed);
  } finally {
    analyzeBtn.disabled = false;
  }
}

startBtn.addEventListener("click", startRecording);
stopBtn.addEventListener("click", stopRecording);
analyzeBtn.addEventListener("click", analyzeSpeech);

languageSelect.addEventListener("change", (e) => {
  currentLanguage = e.target.value;
  localStorage.setItem("appLanguage", currentLanguage);
  updateUILanguage(currentLanguage);
});

document.addEventListener("DOMContentLoaded", initializeUI);
