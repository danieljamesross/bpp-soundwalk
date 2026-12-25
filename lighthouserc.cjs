// Lighthouse CI: audits a fresh build in dist/, as a static host serves it.
// Accessibility, best practices and SEO must score 100. Performance
// only warns: it is simulated on noisy CI machines and swings by several
// points between runs.
const PORT = 4173;

module.exports = {
  ci: {
    collect: {
      startServerCommand: `node scripts/build.mjs && node scripts/serve.mjs ${PORT}`,
      startServerReadyPattern: "Soundwalk on",
      url: [`http://localhost:${PORT}/`],
      numberOfRuns: 1,
      settings: {
        chromeFlags: "--no-sandbox",
      },
    },
    assert: {
      assertions: {
        "categories:accessibility": ["error", { minScore: 1 }],
        "categories:best-practices": ["error", { minScore: 1 }],
        "categories:seo": ["error", { minScore: 1 }],
        "categories:performance": ["warn", { minScore: 0.9 }],
      },
    },
    upload: {
      target: "filesystem",
      outputDir: ".lighthouseci",
    },
  },
};
