const test = require('node:test');
const assert = require('node:assert/strict');
const { normalizeTerm, textCoverage, scoreCandidate } = require('../src/utils/matching');

test('normalizes common skill aliases', () => {
    assert.equal(normalizeTerm('JS'), 'javascript');
    assert.equal(normalizeTerm('Postgres'), 'postgresql');
});

test('hard criteria reject ineligible student', () => {
    const result = scoreCandidate({ branch: 'Civil', year: '2026', cgpa_overall: 6, skills: [] }, {
        branches: ['Computer Engineering'], min_cgpa: 7, graduation_year: '2026', required_skills: ['JavaScript'], preferred_skills: [], keywords: []
    });
    assert.equal(result.eligible, false);
    assert.equal(result.score, 0);
    assert.ok(result.reasons.length >= 2);
});

test('eligible student receives explainable weighted score', () => {
    const result = scoreCandidate({
        branch: 'Computer Engineering', year: 'Final Year', cgpa_overall: 8.5,
        skills: [{ skill: 'JS' }, { skill: 'SQL' }],
        internships: [{ company: 'Acme', role: 'Backend API Intern' }],
        certificates: [{ name: 'Cloud API', issuer: 'AWS' }], activities: 'Built backend API'
    }, {
        branches: ['Computer Engineering'], min_cgpa: 7, graduation_year: null,
        required_skills: ['javascript'], preferred_skills: ['sql'], keywords: ['backend', 'api']
    });
    assert.equal(result.eligible, true);
    assert.equal(result.score, 85);
    assert.deepEqual(result.missing_required, []);
});


test('text coverage only counts whole skills, not unrelated substrings', () => {
    assert.equal(textCoverage(['JavaScript', 'Go', 'SQL'], 'JSON Django NoSQL'), 0);
    assert.equal(textCoverage(['C', 'C#', '.NET'], 'C++ and net revenue'), 0);
    assert.equal(textCoverage(['C++', 'C#', '.NET'], 'Built with C++17, C# and .NET.'), 1);
});

test('text coverage keeps aliases, skill phrases, and separators', () => {
    assert.equal(textCoverage(
        ['JavaScript', 'PostgreSQL', 'Machine Learning', 'CI/CD', 'Node.js', 'Python', 'SQL'],
        'JS, Postgres, machine-learning, CI / CD, Node.js, and Python/SQL'
    ), 1);
});

test('unrelated profile text does not satisfy required placement skills', () => {
    const student = { projects: [{ title: 'Django app', technologies: 'JSON, NoSQL' }] };
    const criteria = { required_skills: ['JavaScript', 'Go'], preferred_skills: ['SQL'] };
    const result = scoreCandidate(student, criteria);

    assert.equal(result.eligible, false);
    assert.equal(result.score, 0);
    assert.deepEqual(result.missing_required, ['javascript', 'go']);
    assert.deepEqual(result.matched_skills, []);
});
