let currentInterview = {
    role: '',
    experience: '',
    questions: [],
    currentQuestionIndex: 0,
    results: [],
    timer: null,
    seconds: 0
};

const savedReports = JSON.parse(localStorage.getItem('interviewReports') || '[]');

function showSection(sectionId) {
    document.querySelectorAll('.section').forEach(s => s.classList.remove('active'));
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('active'));
    
    document.getElementById(sectionId).classList.add('active');
    document.querySelector(`[data-section="${sectionId}"]`).classList.add('active');

    if (sectionId === 'reports') {
        renderReports();
    }
}

document.querySelectorAll('.nav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        showSection(btn.dataset.section);
    });
});

function startInterview() {
    showSection('interview');
    document.getElementById('setup-screen').classList.remove('hidden');
    document.getElementById('interview-screen').classList.add('hidden');
    document.getElementById('results-screen').classList.add('hidden');
}

function beginInterview() {
    const role = document.getElementById('role-select').value;
    const experience = document.getElementById('experience-select').value;
    const count = parseInt(document.getElementById('question-count').value);

    currentInterview = {
        role,
        experience,
        questions: shuffleArray([...interviewQuestions[role][experience]]).slice(0, count),
        currentQuestionIndex: 0,
        results: [],
        timer: null,
        seconds: 0
    };

    document.getElementById('setup-screen').classList.add('hidden');
    document.getElementById('interview-screen').classList.remove('hidden');

    document.getElementById('interview-role').textContent = formatRole(role) + ' - ' + formatExperience(experience);
    
    startTimer();
    loadQuestion();
}

function loadQuestion() {
    const question = currentInterview.questions[currentInterview.currentQuestionIndex];
    const total = currentInterview.questions.length;
    const current = currentInterview.currentQuestionIndex + 1;

    document.getElementById('current-question').textContent = question;
    document.getElementById('question-progress').textContent = `Question ${current} of ${total}`;
    document.getElementById('answer-input').value = '';
    document.getElementById('confidence-fill').style.width = '50%';
    document.getElementById('confidence-value').textContent = '50%';
    document.getElementById('feedback-panel').classList.add('hidden');
}

document.getElementById('answer-input').addEventListener('input', function() {
    updateConfidenceEstimate(this.value);
});

document.querySelector('.confidence-bar').addEventListener('click', function(e) {
    const rect = this.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const percentage = Math.round((x / rect.width) * 100);
    document.getElementById('confidence-fill').style.width = percentage + '%';
    document.getElementById('confidence-value').textContent = percentage + '%';
});

function updateConfidenceEstimate(answer) {
    const wordCount = answer.trim().split(/\s+/).length;
    let confidence = 50;

    if (wordCount > 20) confidence += 10;
    if (wordCount > 50) confidence += 10;
    if (wordCount > 100) confidence += 10;
    if (wordCount < 10) confidence -= 20;

    const hasExamples = /example|instance|specific/i.test(answer);
    if (hasExamples) confidence += 5;

    confidence = Math.max(10, Math.min(95, confidence));

    document.getElementById('confidence-fill').style.width = confidence + '%';
    document.getElementById('confidence-value').textContent = confidence + '%';
}

function submitAnswer() {
    const answer = document.getElementById('answer-input').value.trim();
    const confidence = parseInt(document.getElementById('confidence-value').textContent);
    const question = currentInterview.questions[currentInterview.currentQuestionIndex];

    if (!answer) {
        alert('Please provide an answer before submitting.');
        return;
    }

    const analysis = AnalysisEngine.analyzeAnswer(answer, confidence, question);

    currentInterview.results.push({
        question,
        answer,
        confidence,
        ...analysis
    });

    showFeedback(analysis);
}

function showFeedback(analysis) {
    document.getElementById('feedback-panel').classList.remove('hidden');
    document.getElementById('answer-score').textContent = analysis.score + '% - ' + AnalysisEngine.getScoreLabel(analysis.score);
    document.getElementById('answer-score').style.color = AnalysisEngine.getScoreColor(analysis.score);
    document.getElementById('answer-strengths').textContent = analysis.strengths.join(' ');
    document.getElementById('answer-improvements').textContent = analysis.improvements.join(' ');
}

function skipQuestion() {
    const question = currentInterview.questions[currentInterview.currentQuestionIndex];
    
    currentInterview.results.push({
        question,
        answer: '[Skipped]',
        confidence: 0,
        score: 0,
        strengths: [],
        improvements: ['Question was skipped.']
    });

    nextQuestion();
}

function nextQuestion() {
    currentInterview.currentQuestionIndex++;

    if (currentInterview.currentQuestionIndex >= currentInterview.questions.length) {
        finishInterview();
    } else {
        loadQuestion();
    }
}

function finishInterview() {
    stopTimer();
    
    const feedback = AnalysisEngine.generateOverallFeedback(currentInterview.results);
    const confidenceTrend = AnalysisEngine.calculateConfidenceTrend(currentInterview.results);
    const avgConfidence = Math.round(currentInterview.results.reduce((sum, r) => sum + r.confidence, 0) / currentInterview.results.length);

    document.getElementById('interview-screen').classList.add('hidden');
    document.getElementById('results-screen').classList.remove('hidden');

    document.getElementById('final-score').textContent = feedback.overallScore + '%';
    document.getElementById('final-score').style.color = AnalysisEngine.getScoreColor(feedback.overallScore);
    document.getElementById('questions-answered').textContent = currentInterview.results.filter(r => r.answer !== '[Skipped]').length;
    document.getElementById('avg-confidence').textContent = avgConfidence + '%';
    document.getElementById('time-taken').textContent = formatTime(currentInterview.seconds);

    const breakdown = document.getElementById('results-breakdown');
    breakdown.innerHTML = currentInterview.results.map((r, i) => `
        <div class="result-item">
            <div class="result-item-header">
                <span class="result-item-question">Q${i + 1}: ${r.question.substring(0, 80)}...</span>
                <span class="result-item-score" style="color: ${AnalysisEngine.getScoreColor(r.score)}">${r.score}%</span>
            </div>
        </div>
    `).join('');

    const suggestionsList = document.getElementById('suggestions-list');
    const suggestions = [
        ...feedback.topImprovements.slice(0, 3),
        ...feedback.recommendations.slice(0, 2)
    ];
    suggestionsList.innerHTML = suggestions.map(s => `
        <div class="suggestion-item">
            <i class="fas fa-lightbulb"></i>
            <p>${s}</p>
        </div>
    `).join('');
}

function saveAndGoHome() {
    const feedback = AnalysisEngine.generateOverallFeedback(currentInterview.results);
    const avgConfidence = Math.round(currentInterview.results.reduce((sum, r) => sum + r.confidence, 0) / currentInterview.results.length);

    const report = {
        id: Date.now(),
        date: new Date().toISOString(),
        role: currentInterview.role,
        experience: currentInterview.experience,
        score: feedback.overallScore,
        avgConfidence,
        timeTaken: currentInterview.seconds,
        questionsCount: currentInterview.questions.length,
        results: currentInterview.results,
        feedback
    };

    savedReports.push(report);
    localStorage.setItem('interviewReports', JSON.stringify(savedReports));

    showSection('home');
}

function startTimer() {
    currentInterview.seconds = 0;
    updateTimerDisplay();
    currentInterview.timer = setInterval(() => {
        currentInterview.seconds++;
        updateTimerDisplay();
    }, 1000);
}

function stopTimer() {
    if (currentInterview.timer) {
        clearInterval(currentInterview.timer);
        currentInterview.timer = null;
    }
}

function updateTimerDisplay() {
    document.getElementById('timer').textContent = formatTime(currentInterview.seconds);
}

function formatTime(seconds) {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
}

function formatRole(role) {
    return role.split('-').map(w => w.charAt(0).toUpperCase() + w.slice(1)).join(' ');
}

function formatExperience(exp) {
    const labels = { junior: 'Junior', mid: 'Mid-Level', senior: 'Senior' };
    return labels[exp] || exp;
}

function shuffleArray(array) {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
}

function renderReports() {
    const noReports = document.getElementById('no-reports');
    const reportsContent = document.getElementById('reports-content');

    if (savedReports.length === 0) {
        noReports.classList.remove('hidden');
        reportsContent.classList.add('hidden');
        return;
    }

    noReports.classList.add('hidden');
    reportsContent.classList.remove('hidden');

    document.getElementById('total-interviews').textContent = savedReports.length;
    
    const avgScore = Math.round(savedReports.reduce((sum, r) => sum + r.score, 0) / savedReports.length);
    document.getElementById('overall-avg-score').textContent = avgScore + '%';

    if (savedReports.length >= 2) {
        const recent = savedReports.slice(-3).reduce((sum, r) => sum + r.score, 0) / Math.min(3, savedReports.length);
        const older = savedReports.slice(0, Math.min(3, savedReports.length)).reduce((sum, r) => sum + r.score, 0) / Math.min(3, savedReports.length);
        const trend = Math.round(recent - older);
        document.getElementById('improvement-trend').textContent = (trend >= 0 ? '+' : '') + trend + '%';
        document.getElementById('improvement-trend').style.color = trend >= 0 ? 'var(--success-color)' : 'var(--danger-color)';
    }

    const reportsList = document.getElementById('reports-list');
    reportsList.innerHTML = savedReports.slice().reverse().map(report => `
        <div class="report-item">
            <div class="report-item-info">
                <span class="report-item-role">${formatRole(report.role)} - ${formatExperience(report.experience)}</span>
                <span class="report-item-date">${new Date(report.date).toLocaleDateString()} at ${new Date(report.date).toLocaleTimeString()}</span>
            </div>
            <span class="report-item-score" style="color: ${AnalysisEngine.getScoreColor(report.score)}">${report.score}%</span>
        </div>
    `).join('');

    drawProgressChart();
}

function drawProgressChart() {
    const canvas = document.getElementById('progress-chart');
    const ctx = canvas.getContext('2d');
    
    canvas.width = canvas.parentElement.clientWidth - 50;
    canvas.height = 200;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    if (savedReports.length === 0) return;

    const padding = 40;
    const graphWidth = canvas.width - padding * 2;
    const graphHeight = canvas.height - padding * 2;

    ctx.strokeStyle = '#334155';
    ctx.lineWidth = 1;

    for (let i = 0; i <= 4; i++) {
        const y = padding + (graphHeight / 4) * i;
        ctx.beginPath();
        ctx.moveTo(padding, y);
        ctx.lineTo(canvas.width - padding, y);
        ctx.stroke();

        ctx.fillStyle = '#94a3b8';
        ctx.font = '12px Inter';
        ctx.textAlign = 'right';
        ctx.fillText((100 - i * 25) + '%', padding - 10, y + 4);
    }

    const scores = savedReports.map(r => r.score);
    const pointSpacing = graphWidth / Math.max(scores.length - 1, 1);

    ctx.beginPath();
    ctx.strokeStyle = '#6366f1';
    ctx.lineWidth = 3;
    ctx.lineJoin = 'round';

    scores.forEach((score, i) => {
        const x = padding + i * pointSpacing;
        const y = padding + graphHeight - (score / 100) * graphHeight;
        
        if (i === 0) {
            ctx.moveTo(x, y);
        } else {
            ctx.lineTo(x, y);
        }
    });

    ctx.stroke();

    const gradient = ctx.createLinearGradient(0, padding, 0, canvas.height - padding);
    gradient.addColorStop(0, 'rgba(99, 102, 241, 0.3)');
    gradient.addColorStop(1, 'rgba(99, 102, 241, 0)');

    ctx.lineTo(padding + (scores.length - 1) * pointSpacing, canvas.height - padding);
    ctx.lineTo(padding, canvas.height - padding);
    ctx.closePath();
    ctx.fillStyle = gradient;
    ctx.fill();

    scores.forEach((score, i) => {
        const x = padding + i * pointSpacing;
        const y = padding + graphHeight - (score / 100) * graphHeight;

        ctx.beginPath();
        ctx.arc(x, y, 6, 0, Math.PI * 2);
        ctx.fillStyle = '#6366f1';
        ctx.fill();
        ctx.strokeStyle = '#0f172a';
        ctx.lineWidth = 2;
        ctx.stroke();
    });
}

window.addEventListener('resize', () => {
    if (!document.getElementById('reports').classList.contains('hidden')) {
        drawProgressChart();
    }
});

showSection('home');
