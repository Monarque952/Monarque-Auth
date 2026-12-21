import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

const manifestPath = fileURLToPath(new URL('../../../release/g5-production-gate.json', import.meta.url));
const reportOnly = process.argv.includes('--report');
const requiredKeys = [
  'g4OperationalEvidence',
  'g6SiperQualification',
  'smtpEndToEnd',
  'vpsRestoreMeasured',
  'secretManagerRotation',
  'riskMatrixAccepted',
  'productionConfigurationReviewed',
];

const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
if (manifest.gate !== 'G5-production' || !['GO', 'NO-GO'].includes(manifest.decision)) {
  throw new Error('Invalid G5 production gate manifest');
}
if (!manifest.requiredEvidence || requiredKeys.some((key) => typeof manifest.requiredEvidence[key] !== 'boolean')) {
  throw new Error('G5 production gate evidence is incomplete');
}
if (!manifest.acceptedRisks || typeof manifest.acceptedRisks !== 'object' || !Array.isArray(manifest.blockers)) {
  throw new Error('G5 production gate risk section is invalid');
}

const missing = requiredKeys.filter((key) => !manifest.requiredEvidence[key]);
const lines = [
  `G5 production decision: ${manifest.decision}`,
  `Reviewed: ${manifest.reviewedAt}`,
  `Source commit: ${manifest.sourceCommit}`,
  `OPS-102 mono-host risk accepted: ${manifest.acceptedRisks.ops102MonoHost === true ? 'yes' : 'no'}`,
  `Required evidence complete: ${missing.length === 0 ? 'yes' : 'no'}`,
];
if (missing.length) lines.push(`Missing evidence: ${missing.join(', ')}`);
for (const blocker of manifest.blockers) lines.push(`Blocker: ${blocker}`);
process.stdout.write(`${lines.join('\n')}\n`);

if (!reportOnly && (manifest.decision !== 'GO' || missing.length > 0)) {
  process.exitCode = 1;
}
