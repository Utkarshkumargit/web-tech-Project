
const POSITIVE_WORDS = [
  "love","loved","loving","like","liked","great","good","excellent","amazing","awesome",
  "fantastic","wonderful","brilliant","superb","outstanding","perfect","best","happy",
  "glad","pleased","delighted","excited","enjoy","enjoyed","enjoying","beautiful",
  "nice","helpful","helpful","recommend","recommended","positive","incredible","magnificent",
  "impressive","satisfied","satisfying","satisfied","pleasant","pleasant","thankful",
  "grateful","appreciate","appreciated","fabulous","terrific","splendid","marvelous",
  "exceptional","remarkable","extraordinary","favorite","favourite","refreshing","useful",
  "efficient","reliable","trustworthy","honest","friendly","kind","generous","caring",
  "polite","professional","quality","fast","quick","easy","smooth","clean","clear",
  "comfortable","convenient","affordable","worth","worthy","win","winning","success",
  "successful","improve","improved","better","best","flawless","neat","cool","fun"
];

const NEGATIVE_WORDS = [
  "hate","hated","hating","dislike","bad","terrible","awful","horrible","dreadful",
  "worst","poor","sad","unhappy","disappointed","disappointing","frustrating","frustrated",
  "angry","annoyed","annoying","upset","useless","waste","wasted","broken","defective",
  "faulty","ugly","disgusting","disgusted","pathetic","ridiculous","absurd","stupid",
  "fail","failed","failing","failure","slow","sluggish","difficult","hard","confusing",
  "confused","complicated","overpriced","expensive","cheap","rude","unprofessional",
  "dishonest","unreliable","wrong","false","fake","scam","lied","lies","misleading",
  "problem","problems","issue","issues","trouble","error","errors","bug","bugs","crash",
  "broken","dirty","messy","uncomfortable","inconvenient","regret","regrets","regretted",
  "never","avoid","avoid","return","returned","refund","damaged","missing","lost",
  "delay","delayed","late","tardy","ignored","neglected","terrible","painful"
];

const NEGATORS = ["not","no","never","neither","nor","nobody","nothing","nowhere",
                  "hardly","barely","scarcely","without","isn't","aren't","wasn't",
                  "weren't","don't","doesn't","didn't","can't","cannot","couldn't",
                  "won't","wouldn't","shouldn't","haven't","hasn't","hadn't"];

const INTENSIFIERS = ["very","really","extremely","absolutely","totally","completely",
                      "highly","so","quite","deeply","incredibly","truly","utterly",
                      "especially","particularly","seriously","terribly","awfully"];

// ───────────────────────────────────

function analyzeWithNLP(text) {
  const words = text.toLowerCase().match(/\b[a-z']+\b/g) || [];
  
  let score = 0;
  let signalWords = [];
  let posCount = 0;
  let negCount = 0;

  words.forEach((word, i) => {
    const prev  = words[i - 1] || "";
    const prev2 = words[i - 2] || "";
    const isNegated   = NEGATORS.includes(prev) || NEGATORS.includes(prev2);
    const isIntensified = INTENSIFIERS.includes(prev) || INTENSIFIERS.includes(prev2);
    const multiplier   = isIntensified ? 1.5 : 1;

    if (POSITIVE_WORDS.includes(word)) {
      const val = isNegated ? -1 * multiplier : 1 * multiplier;
      score += val;
      signalWords.push({ word, type: isNegated ? "negative" : "positive" });
      isNegated ? negCount++ : posCount++;
    } else if (NEGATIVE_WORDS.includes(word)) {
      const val = isNegated ? 1 * multiplier : -1 * multiplier;
      score += val;
      signalWords.push({ word, type: isNegated ? "positive" : "negative" });
      isNegated ? posCount++ : negCount++;
    }
  });

 
  let sentiment, label;
  if (score > 0.5)       { sentiment = "pos"; label = "Positive"; }
  else if (score < -0.5) { sentiment = "neg"; label = "Negative"; }
  else                   { sentiment = "neu"; label = "Neutral";  }

  
  const total = posCount + negCount || 1;
  const rawConf = Math.min(95, 50 + Math.abs(score) * 12 + total * 4);
  const confidence = Math.round(rawConf);


  const reasoning = buildReasoning(text, sentiment, score, signalWords, posCount, negCount, words.length);

  return { sentiment, label, confidence, reasoning, signal_words: signalWords.slice(0, 8) };
}

function buildReasoning(text, sentiment, score, signals, posCount, negCount, wordCount) {
  const posWords = signals.filter(s => s.type === "positive").map(s => s.word);
  const negWords = signals.filter(s => s.type === "negative").map(s => s.word);

  if (sentiment === "pos") {
    if (posWords.length > 0)
      return `The text carries a positive tone. Strong positive signals detected: "${posWords.slice(0,3).join('", "')}". The overall language reflects satisfaction or enthusiasm.`;
    return "The text leans positive based on its overall tone and word choice.";
  }
  if (sentiment === "neg") {
    if (negWords.length > 0)
      return `The text expresses a negative sentiment. Key negative indicators: "${negWords.slice(0,3).join('", "')}". The language suggests dissatisfaction or frustration.`;
    return "The text leans negative based on its overall tone and phrasing.";
  }
  if (signals.length === 0)
    return `No strong sentiment signals were detected in the ${wordCount}-word text. The language appears factual or descriptive.`;
  return `Mixed signals detected — ${posCount} positive and ${negCount} negative indicators roughly balance out, resulting in a neutral classification.`;
}

// ─── STORAGE ──────────────────────────────────────────────────

function getData() {
  return JSON.parse(localStorage.getItem("sai_data") || '{"positive":0,"neutral":0,"negative":0}');
}
function saveData(d) {
  localStorage.setItem("sai_data", JSON.stringify(d));
}
function getHistory() {
  return JSON.parse(localStorage.getItem("sai_history") || "[]");
}
function saveHistory(h) {
  localStorage.setItem("sai_history", JSON.stringify(h.slice(-50)));
}
function clearAllData() {
  localStorage.removeItem("sai_data");
  localStorage.removeItem("sai_history");
}

function recordResult(text, result) {
  const d = getData();
  if (result.sentiment === "pos") d.positive++;
  else if (result.sentiment === "neg") d.negative++;
  else d.neutral++;
  saveData(d);

  const h = getHistory();
  h.push({
    text, sentiment: result.sentiment,
    conf: result.confidence,
    reasoning: result.reasoning,
    time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
  });
  saveHistory(h);
}

// ──────────────────────────────────────────────────

function getTotal() {
  const d = getData();
  return d.positive + d.neutral + d.negative;
}
function getPct(val) {
  const t = getTotal() || 1;
  return Math.round(val / t * 100);
}
function getDominant() {
  const d = getData();
  const t = getTotal();
  if (!t) return "—";
  if (d.positive >= d.neutral && d.positive >= d.negative) return "Positive";
  if (d.negative >= d.neutral) return "Negative";
  return "Neutral";
}
function sentimentLabel(s) {
  return s === "pos" ? "Positive" : s === "neg" ? "Negative" : "Neutral";
}
function sentimentColor(s) {
  return s === "pos" ? "#16a34a" : s === "neg" ? "#dc2626" : "#d97706";
}
function escHtml(str) {
  return String(str).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;");
}
function updateSidebarTotal() {
  const el = document.getElementById("sidebar-total");
  if (el) el.textContent = getTotal();
}

function buildHistoryHTML(hist, limit, showConf, clickable) {
  if (!hist.length) {
    return `<div class="empty-state"><div class="empty-icon">📋</div><div>No analyses yet</div></div>`;
  }
  return hist.slice(0, limit).map(h => {
    const preview = escHtml(h.text.slice(0, 65)) + (h.text.length > 65 ? "…" : "");
    const onclick = clickable ? `onclick="loadFromHistory('${escHtml(h.text.slice(0,80)).replace(/'/g,"&#39;")}')"` : "";
    const lbl = sentimentLabel(h.sentiment);
    const col = sentimentColor(h.sentiment);
    return `
      <div class="history-item" ${onclick}>
        <div class="hi-dot" style="background:${col};"></div>
        <div class="hi-body">
          <div class="hi-text">${preview}</div>
          <div class="hi-meta">${h.time}${showConf ? " · " + h.conf + "% confidence" : ""}</div>
        </div>
        <div class="hi-label" style="color:${col};">${lbl}</div>
      </div>`;
  }).join("");
}

function buildDonutChart(canvasId, d) {
  const ctx = document.getElementById(canvasId);
  if (!ctx || typeof Chart === "undefined") return null;
  return new Chart(ctx, {
    type: "doughnut",
    data: {
      labels: ["Positive","Neutral","Negative"],
      datasets: [{ data: [d.positive||0.001, d.neutral||0.001, d.negative||0.001],
        backgroundColor: ["#16a34a","#d97706","#dc2626"], borderWidth: 0, hoverOffset: 4 }]
    },
    options: { cutout: "70%", plugins: { legend: { display: false },
      tooltip: { callbacks: { label: c => ` ${c.label}: ${c.raw===0.001?0:c.raw}` } } }, responsive: false }
  });
}

function buildBarChart(canvasId, d) {
  const ctx = document.getElementById(canvasId);
  if (!ctx || typeof Chart === "undefined") return null;

  return new Chart(ctx, {
    type: "bar",
    data: {
      labels: ["Positive","Neutral","Negative"],
      datasets: [{
        data: [d.positive, d.neutral, d.negative],
        backgroundColor: ["#16a34a","#d97706","#dc2626"],
        borderRadius: 6,
        borderSkipped: false
      }]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false, 
      plugins: {
        legend: { display: false }
      },
      scales: {
        x: {
          grid: { display: false }
        },
        y: {
          beginAtZero: true,
          ticks: { stepSize: 1 },
          grid: { color: "#f1f5f9" }
        }
      }
    }
  });
}