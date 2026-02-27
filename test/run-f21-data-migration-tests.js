#!/usr/bin/env node

const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');

const TEST_DIR = __dirname;

const SUITES = [
  {
    name: 'Scheme A Auto Migration',
    file: path.join(TEST_DIR, 'f21-auto-migration-tests.js'),
    reportFile: path.join(TEST_DIR, 'f21-auto-migration-report.json'),
  },
  {
    name: 'Scheme B Manual Export/Import',
    file: path.join(TEST_DIR, 'f21-db-export-import-contract-tests.js'),
    reportFile: path.join(TEST_DIR, 'f21-db-export-import-report.json'),
  },
];

const SUMMARY_FILE = path.join(TEST_DIR, 'f21-data-migration-summary-report.json');

function runSuite(suite) {
  console.log('\n' + '='.repeat(60));
  console.log(`Running: ${suite.name}`);
  console.log('='.repeat(60));

  const result = spawnSync(process.execPath, [suite.file], {
    cwd: path.dirname(TEST_DIR),
    stdio: 'inherit',
    env: process.env,
  });

  const status = result.status === null ? 1 : result.status;
  let report = null;
  if (fs.existsSync(suite.reportFile)) {
    try {
      report = JSON.parse(fs.readFileSync(suite.reportFile, 'utf-8'));
    } catch (error) {
      return {
        name: suite.name,
        success: false,
        error: `Invalid report JSON: ${error.message}`,
      };
    }
  }

  return {
    name: suite.name,
    success: status === 0 && (!report || report.success !== false),
    exitCode: status,
    report,
  };
}

function summarize(results) {
  const summary = {
    generatedAt: new Date().toISOString(),
    suites: results.length,
    allPassed: results.every((r) => r.success),
    statistics: {
      totalTests: 0,
      passedTests: 0,
      failedTests: 0,
      skippedTests: 0,
    },
    results,
  };

  for (const item of results) {
    if (!item.report) continue;
    summary.statistics.totalTests += item.report.totalTests || 0;
    summary.statistics.passedTests += item.report.passedTests || 0;
    summary.statistics.failedTests += item.report.failedTests || 0;
    summary.statistics.skippedTests += item.report.skippedTests || 0;
  }

  return summary;
}

function printSummary(summary) {
  console.log('\n' + '='.repeat(60));
  console.log('F21 Data Migration Test Summary');
  console.log('='.repeat(60));
  console.log(`Suites: ${summary.suites}`);
  console.log(`Total : ${summary.statistics.totalTests}`);
  console.log(`Pass  : ${summary.statistics.passedTests}`);
  console.log(`Fail  : ${summary.statistics.failedTests}`);
  console.log(`Skip  : ${summary.statistics.skippedTests}`);
  console.log(`State : ${summary.allPassed ? 'PASS' : 'FAIL'}`);

  for (const suite of summary.results) {
    if (suite.report) {
      console.log(
        `- ${suite.name}: ${suite.success ? 'PASS' : 'FAIL'} ` +
          `(pass=${suite.report.passedTests}, fail=${suite.report.failedTests}, skip=${suite.report.skippedTests})`
      );
    } else {
      console.log(`- ${suite.name}: ${suite.success ? 'PASS' : 'FAIL'} (no report)`);
    }
  }
  console.log('='.repeat(60));
}

function main() {
  const results = SUITES.map(runSuite);
  const summary = summarize(results);
  fs.writeFileSync(SUMMARY_FILE, JSON.stringify(summary, null, 2), 'utf-8');
  printSummary(summary);
  process.exit(summary.allPassed ? 0 : 1);
}

main();
