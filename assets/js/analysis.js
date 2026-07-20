const AnalysisEngine = {
    analyzeAnswer(answer, confidence, question) {
        const wordCount = answer.trim().split(/\s+/).length;
        const hasSpecificExamples = /example|instance|case|specific|project|experience|once|when/i.test(answer);
        const hasMetrics = /\d+|percent|increase|decrease|improved|reduced|saved|grew/i.test(answer);
        const hasStructure = /first|second|third|next|finally|additionally|moreover|furthermore/i.test(answer);
        const hasSTAR = /situation|task|action|result/i.test(answer);
        const hasKeywords = /team|collaborate|communicate|problem|solution|challenge|learn|growth/i.test(answer);

        let score = 30;
        let strengths = [];
        let improvements = [];

        if (wordCount < 20) {
            improvements.push('Your answer is too brief. Aim for 100-200 words for a comprehensive response.');
            score -= 10;
        } else if (wordCount >= 50 && wordCount <= 300) {
            strengths.push('Good level of detail in your response.');
            score += 15;
        } else if (wordCount > 300) {
            improvements.push('Your answer is quite long. Try to be more concise while keeping key points.');
            score += 5;
        }

        if (hasSpecificExamples) {
            strengths.push('Great use of specific examples to illustrate your points.');
            score += 15;
        } else {
            improvements.push('Include specific examples from your experience to strengthen your answer.');
        }

        if (hasMetrics) {
            strengths.push('Excellent use of quantifiable metrics to demonstrate impact.');
            score += 10;
        } else {
            improvements.push('Try to include measurable outcomes or metrics when possible.');
        }

        if (hasStructure || hasSTAR) {
            strengths.push('Good structured approach to answering the question.');
            score += 10;
        } else {
            improvements.push('Consider using the STAR method (Situation, Task, Action, Result) for behavioral questions.');
        }

        if (hasKeywords) {
            strengths.push('Good use of relevant professional keywords.');
            score += 5;
        }

        if (confidence < 30) {
            improvements.push('Try to sound more confident. Even if uncertain, present your thoughts assertively.');
            score -= 5;
        } else if (confidence > 70) {
            strengths.push('Strong confidence level in your response.');
            score += 5;
        }

        score = Math.max(10, Math.min(100, score));

        return {
            score: Math.round(score),
            strengths: strengths.length > 0 ? strengths : ['Response completed.'],
            improvements: improvements.length > 0 ? improvements : ['Consider adding more detail for a stronger answer.']
        };
    },

    generateOverallFeedback(results) {
        const totalScore = results.reduce((sum, r) => sum + r.score, 0);
        const avgScore = totalScore / results.length;

        const allStrengths = results.flatMap(r => r.strengths);
        const allImprovements = results.flatMap(r => r.improvements);

        const topStrengths = this.getTopItems(allStrengths);
        const topImprovements = this.getTopItems(allImprovements);

        return {
            overallScore: Math.round(avgScore),
            topStrengths,
            topImprovements,
            recommendations: this.generateRecommendations(avgScore, topImprovements)
        };
    },

    getTopItems(items) {
        const frequency = {};
        items.forEach(item => {
            const normalized = item.toLowerCase().replace(/[.!,]/g, '');
            frequency[normalized] = (frequency[normalized] || 0) + 1;
        });

        return Object.entries(frequency)
            .sort((a, b) => b[1] - a[1])
            .slice(0, 3)
            .map(([item]) => items.find(i => i.toLowerCase().includes(item)));
    },

    generateRecommendations(avgScore, improvements) {
        const recommendations = [];

        if (avgScore < 50) {
            recommendations.push('Practice answering common interview questions out loud.');
            recommendations.push('Research the company and role thoroughly before interviews.');
            recommendations.push('Prepare specific examples from your experience using the STAR method.');
        } else if (avgScore < 70) {
            recommendations.push('Focus on adding more quantifiable achievements to your answers.');
            recommendations.push('Work on structuring your responses more clearly.');
            recommendations.push('Practice active listening and addressing all parts of the question.');
        } else {
            recommendations.push('Fine-tune your responses with more specific metrics and outcomes.');
            recommendations.push('Practice handling follow-up questions and deeper technical queries.');
            recommendations.push('Work on storytelling to make your answers more memorable.');
        }

        return recommendations;
    },

    calculateConfidenceTrend(results) {
        if (results.length < 2) return 0;
        const firstHalf = results.slice(0, Math.floor(results.length / 2));
        const secondHalf = results.slice(Math.floor(results.length / 2));
        const firstAvg = firstHalf.reduce((sum, r) => sum + r.confidence, 0) / firstHalf.length;
        const secondAvg = secondHalf.reduce((sum, r) => sum + r.confidence, 0) / secondHalf.length;
        return Math.round(secondAvg - firstAvg);
    },

    getScoreColor(score) {
        if (score >= 80) return 'var(--success-color)';
        if (score >= 60) return 'var(--primary-color)';
        if (score >= 40) return 'var(--warning-color)';
        return 'var(--danger-color)';
    },

    getScoreLabel(score) {
        if (score >= 80) return 'Excellent';
        if (score >= 60) return 'Good';
        if (score >= 40) return 'Fair';
        return 'Needs Improvement';
    }
};
