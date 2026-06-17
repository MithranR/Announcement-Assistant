const express = require("express");
const path = require("path");
const dotenv = require("dotenv");
const OpenAI = require("openai");

dotenv.config();

const app = express();
const port = process.env.PORT || 3000;

app.use(express.json({ limit: "4mb" }));
app.use(express.static(path.join(__dirname, "public")));

const openai = process.env.OPENAI_API_KEY
  ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY })
  : null;
const openaiModel = process.env.OPENAI_MODEL || "gpt-4.1";

function extractTranscriptSignals(scriptText, transcriptText) {
  const normalize = (text) =>
    (text || "")
      .toLowerCase()
      .replace(/[^a-z0-9\s']/g, " ")
      .replace(/\s+/g, " ")
      .trim();

  const scriptTokens = normalize(scriptText).split(" ").filter(Boolean);
  const transcriptTokens = normalize(transcriptText).split(" ").filter(Boolean);

  const fillerWords = ["um", "uh", "like", "you know", "actually", "basically", "literally"];

  const transcriptTextNorm = ` ${normalize(transcriptText)} `;
  const fillerCounts = fillerWords.reduce((acc, phrase) => {
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/\s+/g, "\\s+");
    const matches = transcriptTextNorm.match(new RegExp(`\\s${escaped}\\s`, "g"));
    acc[phrase] = matches ? matches.length : 0;
    return acc;
  }, {});

  const scriptSet = new Set(scriptTokens);
  const transcriptSet = new Set(transcriptTokens);

  const missingScriptWords = [...scriptSet].filter((word) => !transcriptSet.has(word)).slice(0, 35);
  const offScriptWords = [...transcriptSet].filter((word) => !scriptSet.has(word)).slice(0, 35);

  const sentenceChunks = transcriptText
    .split(/[.!?]+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const avgWordsPerSentence = sentenceChunks.length
    ? Math.round(
        sentenceChunks
          .map((s) => s.split(/\s+/).filter(Boolean).length)
          .reduce((sum, n) => sum + n, 0) / sentenceChunks.length
      )
    : 0;

  return {
    wordCount: transcriptTokens.length,
    avgWordsPerSentence,
    fillerCounts,
    missingScriptWords,
    offScriptWords
  };
}

const feedbackTranslations = {
  en: {
    summary: "Rule-based coaching (AI unavailable)",
    volumeLow: "Speak louder overall. Target 60+ dB. Your voice lacks projection for a large room.",
    volumeOk: "Volume is adequate, but add 5-10 dB projection to dominate the space more confidently.",
    volumeGood: "Excellent volume control. Vary it slightly (raise for emphasis, lower for intimacy) to add dynamics.",
    pacingFast: "You're rushing through content. Slow down 20-30%; audiences need time to absorb ideas.",
    pacingNormal: "Pacing is strong. Maintain this rhythm and add intentional pauses after key statements.",
    pacingSlow: "Pacing is too slow; listeners disengage. Reduce pauses and increase energy 15-20%.",
    scriptDrift: "Major script drift detected. Rehearse transitions and practice staying on track. Rewrite unclear sections.",
    scriptGood: "Strong script adherence. Now work on inflection and emphasis to match intent, not just words.",
    pauseIssue: "Too many long pauses or dead air. Prepare transitions between sections and use pauses strategically.",
    emphasisAdvice: (phrases) => `Emphasize these phrases with raised pitch, volume, and deliberate pacing: ${phrases.map((p) => `"${p}"`).join(", ")}. Record and compare.`,
    defaultNotes: "Solid foundation. Next: add vocal variety, strategic pausing, and emotional tone shifts."
  },
  fr: {
    summary: "Coaching basé sur règles (IA indisponible)",
    volumeLow: "Parlez plus fort. Visez 60+ dB. Votre voix manque de projection pour une grande salle.",
    volumeOk: "Volume adéquat, mais augmentez la projection de 5-10 dB pour dominer l'espace plus confiant.",
    volumeGood: "Excellent contrôle du volume. Variez-le légèrement (augmentez pour l'emphase, baissez pour l'intimité).",
    pacingFast: "Vous allez trop vite. Ralentissez de 20-30%; le public a besoin de temps pour assimiler.",
    pacingNormal: "Rythme excellent. Maintenez ce rythme et ajoutez des pauses intentionnelles après les points clés.",
    pacingSlow: "Rythme trop lent; l'audience se désintéresse. Réduisez les pauses et augmentez l'énergie de 15-20%.",
    scriptDrift: "Dérive majeure du script détectée. Entraînez-vous sur les transitions et la cohérence.",
    scriptGood: "Excellente adhérence au script. Maintenant, travaillez l'intonation et l'emphase.",
    pauseIssue: "Trop de pauses longues. Préparez les transitions et utilisez les pauses stratégiquement.",
    emphasisAdvice: (phrases) => `Mettez l'accent sur ces phrases avec intonation, volume et rythme délibérés: ${phrases.map((p) => `"${p}"`).join(", ")}.`,
    defaultNotes: "Bonne base. Ensuite: variété vocale, pauses stratégiques, et shifts tonals émotionnels."
  },
  es: {
    summary: "Coaching basado en reglas (IA no disponible)",
    volumeLow: "Hable más fuerte. Apunte a 60+ dB. Su voz carece de proyección para una sala grande.",
    volumeOk: "Volumen adecuado, pero agregue 5-10 dB de proyección para dominar el espacio más confiado.",
    volumeGood: "Excelente control de volumen. Varíelo ligeramente (aumente para énfasis, reduzca para intimidad).",
    pacingFast: "Va demasiado rápido. Reduzca la velocidad 20-30%; la audiencia necesita tiempo para asimilar.",
    pacingNormal: "Ritmo excelente. Mantenga este ritmo y agregue pausas intencionales después de puntos clave.",
    pacingSlow: "Ritmo demasiado lento; el público se desinteresa. Reduzca pausas y aumente energía 15-20%.",
    scriptDrift: "Desviación importante del script detectada. Ensaye transiciones y mantenga la coherencia.",
    scriptGood: "Excelente adherencia al script. Ahora, trabaje en la entonación y el énfasis.",
    pauseIssue: "Demasiadas pausas largas. Prepare transiciones y use pausas estratégicamente.",
    emphasisAdvice: (phrases) => `Enfatice estas frases con tono, volumen y ritmo deliberados: ${phrases.map((p) => `"${p}"`).join(", ")}.`,
    defaultNotes: "Buen punto de partida. Siguiente: variedad vocal, pausas estratégicas, y cambios tonales emocionales."
  }
};

function buildFallbackFeedback(payload, language = "en") {
  const t = feedbackTranslations[language] || feedbackTranslations.en;
  const notes = [];
  const { metrics, scriptText, transcriptText, emphasisPhrases } = payload;

  if (metrics.averageDb < 50) {
    notes.push(t.volumeLow);
  } else if (metrics.averageDb >= 50 && metrics.averageDb < 60) {
    notes.push(t.volumeOk);
  } else if (metrics.averageDb >= 60) {
    notes.push(t.volumeGood);
  }

  if (metrics.wordsPerMinute > 170) {
    notes.push(t.pacingFast);
  } else if (metrics.wordsPerMinute >= 130 && metrics.wordsPerMinute <= 160) {
    notes.push(t.pacingNormal);
  } else if (metrics.wordsPerMinute < 95) {
    notes.push(t.pacingSlow);
  }

  if (metrics.scriptMatchPercent < 70) {
    notes.push(t.scriptDrift);
  } else if (metrics.scriptMatchPercent >= 85) {
    notes.push(t.scriptGood);
  }

  if (metrics.longPauseCount > 5) {
    notes.push(t.pauseIssue);
  }

  if (emphasisPhrases.length > 0) {
    notes.push(t.emphasisAdvice(emphasisPhrases));
  }

  if (notes.length === 0) {
    notes.push(t.defaultNotes);
  }

  return {
    summary: t.summary,
    strengths: [
      metrics.scriptMatchPercent >= 80 ? "Script adherence strong" : "Recorded and measured delivery",
      "Metrics gathered for actionable improvement",
      metrics.averageDb >= 60 ? "Good vocal projection" : "Foundation laid for voice control"
    ],
    improvements: notes.slice(0, 7),
    practiceDrill:
      language === "en"
        ? "Record one paragraph 3× in succession: slow, normal, then with exaggerated emphasis. Compare recordings."
        : language === "fr"
          ? "Enregistrez un paragraphe 3 fois de suite: lent, normal, puis avec emphase exagérée. Comparez."
          : "Grabe un párrafo 3 veces seguidas: lento, normal, luego con énfasis exagerado. Compara.",
    confidenceScore: Math.max(35, Math.min(90, Math.round((metrics.scriptMatchPercent + (70 - Math.abs(metrics.wordsPerMinute - 130))) / 2)))
  };
}

app.post("/api/feedback", async (req, res) => {
  try {
    const { scriptText, transcriptText, metrics, emphasisPhrases, language = "en" } = req.body;

    if (!scriptText || !transcriptText || !metrics) {
      return res.status(400).json({ error: "Missing script, transcript, or metrics." });
    }

    const payload = {
      scriptText,
      transcriptText,
      metrics,
      emphasisPhrases: Array.isArray(emphasisPhrases) ? emphasisPhrases : []
    };
    const transcriptSignals = extractTranscriptSignals(scriptText, transcriptText);

    if (!openai) {
      return res.json(buildFallbackFeedback(payload, language));
    }

    const langInstructions = {
      en: "English",
      fr: "French",
      es: "Spanish"
    };

    const langLabel = langInstructions[language] || "English";

    const prompt = `You are an elite professional speaking coach with 20+ years of experience coaching executives and public speakers.
Your task is to provide high-quality, nuanced, ChatGPT-level coaching feedback in ${langLabel}.

Analyze this speech practice session and return ONLY valid JSON (no markdown, no extra text) with this exact structure:
{
  "summary": "string - 1-2 sentences summarizing overall delivery quality",
  "strengths": ["string", "string", "string"] - exactly 3 specific strengths observed,
  "improvements": ["string", "string", "string", "string", "string"] - exactly 5-7 specific, actionable improvements,
  "practiceDrill": "string - a specific, measurable 5-minute drill to practice",
  "confidenceScore": number - 0-100 representing delivery confidence and polish
}

CRITICAL FEEDBACK RULES:
1. Address loudness/projection: Use the averageDb metric. Provide specific dB targets.
2. Address pacing: Reference wordsPerMinute. Recommend optimal WPM for the content.
3. Address script adherence: Comment on the scriptMatchPercent. If low, diagnose specific issues.
4. Address long pauses: Note any dead air and suggest transitions to fill it.
5. If emphasisPhrases provided, give DETAILED technique for emphasizing each (pitch change, volume shift, pacing change).
6. Be SPECIFIC and ACTIONABLE: Never generic. Reference actual words or metrics from the data.
7. Prioritize feedback that will have the biggest impact in the next practice session.
8. Each improvement item must include these 3 parts in one sentence: diagnosis, why it matters, exact next-take fix.
9. If transcriptSignals indicate filler words or script drift, call them out explicitly with examples.

EMPHASIS TECHNIQUE SPECIFICS (very important):
- For each emphasis phrase, suggest: raise pitch by X semitones, increase volume by X dB, and add X% slower pacing
- Example: "For 'I LOVE bananas': raise pitch 4 semitones, add 8 dB volume, and extend the vowel 'oooove' by 200ms"

DATA TO ANALYZE:
SCRIPT: ${scriptText}
TRANSCRIPT: ${transcriptText}
METRICS: ${JSON.stringify(metrics, null, 2)}
TRANSCRIPT_SIGNALS: ${JSON.stringify(transcriptSignals, null, 2)}
EMPHASIS_PHRASES: ${JSON.stringify(payload.emphasisPhrases)}

Remember: This speaker wants to improve FAST. Give them the top 5 things they can fix in their next take.`;

    const completion = await openai.chat.completions.create({
      model: openaiModel,
      temperature: 0.3,
      response_format: { type: "json_object" },
      messages: [
        {
          role: "system",
          content:
            `You are an elite speaking coach providing feedback in ${langLabel}. ` +
            "You produce concrete, non-generic coaching and always tie advice to observed evidence. Return only valid JSON."
        },
        { role: "user", content: prompt }
      ]
    });

    const content = completion.choices?.[0]?.message?.content;
    const parsed = JSON.parse(content || "{}");

    return res.json({
      summary: parsed.summary || "Feedback generated.",
      strengths: Array.isArray(parsed.strengths) ? parsed.strengths.slice(0, 5) : [],
      improvements: Array.isArray(parsed.improvements) ? parsed.improvements.slice(0, 7) : [],
      practiceDrill: parsed.practiceDrill || "Practice with deliberate pauses and vocal contrast.",
      confidenceScore: Number.isFinite(parsed.confidenceScore)
        ? Math.max(0, Math.min(100, Math.round(parsed.confidenceScore)))
        : 65
    });
  } catch (error) {
    console.error("Feedback generation failed:", error);
    return res.status(500).json({ error: "Unable to generate feedback." });
  }
});

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

app.listen(port, () => {
  console.log(`Announcement Assistant running on http://localhost:${port}`);
});
