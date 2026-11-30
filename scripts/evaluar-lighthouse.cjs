const fs = require('node:fs');
const files = process.argv.slice(2);
if (!files.length) throw new Error('Indica los informes JSON de Lighthouse.');
for (const file of files) {
  const report = JSON.parse(fs.readFileSync(file,'utf8'));
  for (const key of ['performance','accessibility','best-practices']) {
    const score = report.categories?.[key]?.score;
    console.log(file,key,typeof score === 'number' ? Math.round(score*100) : 'sin medición');
    if (typeof score !== 'number' || score <= .90) process.exitCode = 1;
  }
}
