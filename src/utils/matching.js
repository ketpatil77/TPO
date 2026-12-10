const SYNONYM_MAP = new Map([
    // Languages
    ['js', 'javascript'], ['javascript', 'javascript'], ['vanilla js', 'javascript'], ['ecmascript', 'javascript'],
    ['ts', 'typescript'], ['typescript', 'typescript'],
    ['py', 'python'], ['python3', 'python'], ['py3', 'python'], ['python', 'python'],
    ['cpp', 'c++'], ['c plus plus', 'c++'], ['c++', 'c++'],
    ['csharp', 'c#'], ['c sharp', 'c#'], ['c#', 'c#'],
    ['golang', 'go'], ['go lang', 'go'],

    // Web Frameworks & Libraries
    ['node', 'node.js'], ['nodejs', 'node.js'], ['node js', 'node.js'], ['node.js', 'node.js'],
    ['express', 'express.js'], ['expressjs', 'express.js'], ['express.js', 'express.js'],
    ['react', 'react'], ['reactjs', 'react'], ['react.js', 'react'], ['react native', 'react'],
    ['vue', 'vue.js'], ['vuejs', 'vue.js'], ['vue.js', 'vue.js'],
    ['angular', 'angular'], ['angularjs', 'angular'], ['angular.js', 'angular'],
    ['next', 'next.js'], ['nextjs', 'next.js'], ['next.js', 'next.js'],
    ['nuxt', 'nuxt.js'], ['nuxtjs', 'nuxt.js'], ['nuxt.js', 'nuxt.js'],

    // AI / ML / Data Science
    ['ml', 'machine learning'], ['machine-learning', 'machine learning'], ['machine learning', 'machine learning'],
    ['dl', 'deep learning'], ['deep-learning', 'deep learning'], ['deep learning', 'deep learning'],
    ['nlp', 'natural language processing'], ['natural language processing', 'natural language processing'],
    ['cv', 'computer vision'], ['computer-vision', 'computer vision'], ['computer vision', 'computer vision'],
    ['ai', 'artificial intelligence'], ['artificial-intelligence', 'artificial intelligence'], ['artificial intelligence', 'artificial intelligence'],
    ['tf', 'tensorflow'], ['tensorflow', 'tensorflow'],
    ['pytorch', 'pytorch'], ['torch', 'pytorch'],
    ['sklearn', 'scikit-learn'], ['scikit learn', 'scikit-learn'], ['scikit-learn', 'scikit-learn'],

    // Databases
    ['postgres', 'postgresql'], ['postgresql', 'postgresql'], ['pg', 'postgresql'], ['postgres db', 'postgresql'],
    ['mongo', 'mongodb'], ['mongodb', 'mongodb'],
    ['my sql', 'mysql'], ['mysql', 'mysql'],
    ['sqlite3', 'sqlite'], ['sqlite', 'sqlite'],

    // DevOps & Cloud
    ['k8s', 'kubernetes'], ['kubernetes', 'kubernetes'],
    ['docker', 'docker'], ['containerization', 'docker'], ['containers', 'docker'],
    ['aws', 'aws'], ['amazon web services', 'aws'], ['amazon aws', 'aws'],
    ['gcp', 'gcp'], ['google cloud', 'gcp'], ['google cloud platform', 'gcp'],
    ['azure', 'azure'], ['microsoft azure', 'azure'],
    ['cicd', 'ci/cd'], ['ci cd', 'ci/cd'], ['ci/cd', 'ci/cd'], ['continuous integration', 'ci/cd'],

    // Tools & Analytics
    ['powerbi', 'powerbi'], ['power bi', 'powerbi'],
    ['tableau', 'tableau'],
    ['git', 'git'], ['github', 'github'], ['gitlab', 'gitlab']
]);

function normalizeTerm(value) {
    if (!value) return '';
    const raw = String(value).trim().toLowerCase();
    // Clean punctuation except +, #, ., -, /
    const cleaned = raw.replace(/[^a-z0-9+#.\-/ ]/g, '').replace(/\s+/g, ' ').trim();
    return SYNONYM_MAP.get(cleaned) || SYNONYM_MAP.get(raw) || cleaned;
}

function normalizeTerms(values) {
    if (!values) return [];
    const list = Array.isArray(values) ? values : [values];
    return [...new Set(list.map(normalizeTerm).filter(Boolean))];
}

// Keep dotted names and language suffixes intact; treat other punctuation as separators.
function searchableText(value) {
    const tokens = String(value).toLowerCase().match(/\.?[\p{L}\p{N}]+(?:\.[\p{L}\p{N}]+)*(?:\+\+|#)?/gu);
    return tokens ? ` ${tokens.join(' ')} ` : '';
}

const ALIASES_BY_TERM = new Map();
for (const [alias, canonical] of SYNONYM_MAP) {
    if (!ALIASES_BY_TERM.has(canonical)) ALIASES_BY_TERM.set(canonical, new Set([searchableText(canonical)]));
    ALIASES_BY_TERM.get(canonical).add(searchableText(alias));
}

function hasWholeTerm(term, text) {
    const phrases = ALIASES_BY_TERM.get(term) || [searchableText(term)];
    for (const phrase of phrases) {
        if (phrase && text.includes(phrase)) return true;
    }
    return false;
}

/**
 * Checks matching coverage of required/preferred terms against candidate text,
 * accounting for synonyms and variations.
 */
function textCoverage(terms, text) {
    if (!terms || !terms.length) return 1;
    if (!text) return 0;

    const searchText = searchableText(text);
    const matchedCount = terms.filter(term => hasWholeTerm(normalizeTerm(term), searchText)).length;
    return matchedCount / terms.length;
}

function scoreCandidate(student, criteria) {
    const studentSkills = normalizeTerms(student.skills?.map(item => item.skill || item));

    // Combine explicit skills with extracted skills from projects/internships
    const projectText = (student.projects || []).map(p => `${p.title || ''} ${p.summary || ''} ${p.technologies || ''}`).join(' ');
    const internshipText = (student.internships || []).map(i => `${i.company || ''} ${i.role || ''}`).join(' ');
    const certText = (student.certificates || []).map(c => `${c.name || ''} ${c.issuer || ''}`).join(' ');
    const researchText = (student.research_papers || []).map(p => `${p.title || ''} ${p.authors || ''} ${p.publication || ''} ${p.abstract || ''}`).join(' ');
    const allStudentText = `${studentSkills.join(' ')} ${projectText} ${internshipText} ${certText} ${researchText} ${student.activities || ''}`;

    const required = normalizeTerms(criteria.required_skills);
    const preferred = normalizeTerms(criteria.preferred_skills);
    const allowedBranches = normalizeTerms(criteria.branches);

    const searchableProfile = searchableText(allStudentText);
    const matchesSkill = skill => studentSkills.includes(skill) || hasWholeTerm(skill, searchableProfile);
    const missingRequired = required.filter(skill => !matchesSkill(skill));

    const reasons = [];

    if (Number(student.cgpa_overall || 0) < Number(criteria.min_cgpa || 0)) {
        reasons.push(`CGPA (${student.cgpa_overall || 0}) below minimum required (${criteria.min_cgpa})`);
    }
    if (allowedBranches.length && !allowedBranches.includes(normalizeTerm(student.branch))) {
        reasons.push(`Branch '${student.branch}' not in eligible list [${criteria.branches.join(', ')}]`);
    }
    if (criteria.graduation_year && normalizeTerm(student.year) !== normalizeTerm(criteria.graduation_year)) {
        reasons.push(`Graduation year '${student.year}' does not match '${criteria.graduation_year}'`);
    }
    if (missingRequired.length) {
        reasons.push(`Missing required skills: ${missingRequired.join(', ')}`);
    }

    const eligible = reasons.length === 0;
    const targetSkills = [...new Set([...required, ...preferred])];

    const matchedTargetSkills = targetSkills.filter(matchesSkill);

    const skillsScore = targetSkills.length ? matchedTargetSkills.length / targetSkills.length : 1;
    const keywords = normalizeTerms(criteria.keywords);

    const portfolioBonus = (student.projects?.length ? textCoverage(keywords, projectText) * 0.05 : 0) +
        (student.research_papers?.length ? textCoverage(keywords, researchText) * 0.05 : 0);

    const score = eligible ? Math.min(100, Math.round(100 * (
        skillsScore * 0.60 +
        textCoverage(keywords, internshipText) * 0.15 +
        textCoverage(keywords, certText) * 0.10 +
        textCoverage(keywords, student.activities || '') * 0.05 +
        portfolioBonus
    ))) : 0;

    return {
        eligible,
        score,
        matched_skills: matchedTargetSkills,
        missing_required: missingRequired,
        reasons
    };
}

module.exports = { normalizeTerm, normalizeTerms, textCoverage, scoreCandidate, SYNONYM_MAP };
