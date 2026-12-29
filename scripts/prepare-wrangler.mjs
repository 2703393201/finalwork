import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const sourcePath = path.join(rootDir, 'wrangler.toml');
const localDeployPath = path.join(rootDir, 'wrangler.deploy.toml');

const D1_PLACEHOLDER = '00000000-0000-0000-0000-000000000000';
const KV_PLACEHOLDER = '00000000000000000000000000000000';

const getEnv = (name) => {
  const value = process.env[name]?.trim();
  return value ? value : undefined;
};

const d1DatabaseId = getEnv('D1_DATABASE_ID');
const d1DatabaseName = getEnv('D1_DATABASE_NAME');
const kvNamespaceId = getEnv('KV_NAMESPACE_ID');
const r2BucketName = getEnv('R2_BUCKET_NAME');
const workerName = getEnv('WORKER_NAME');

const hasAnyOverride = Boolean(
  d1DatabaseId || d1DatabaseName || kvNamespaceId || r2BucketName || workerName,
);

const isCI =
  process.env.WORKERS_CI === '1' ||
  process.env.CF_PAGES === '1' ||
  process.env.CI === 'true' ||
  process.env.CI === '1' ||
  process.argv.includes('--in-place');

function splitTomlSections(content) {
  const sections = [];
  const lines = content.split(/(\r?\n)/);
  let currentHeader = '';
  let currentBody = '';

  for (let i = 0; i < lines.length; i += 2) {
    const line = lines[i];
    const eol = lines[i + 1] ?? '';
    if (/^\s*\[\[?[^\]]+\]\]?\s*$/.test(line)) {
      sections.push({ header: currentHeader, body: currentBody });
      currentHeader = line.trim();
      currentBody = line + eol;
    } else {
      currentBody += line + eol;
    }
  }
  sections.push({ header: currentHeader, body: currentBody });
  return sections;
}

function replaceStringKey(sectionBody, key, value, sectionLabel) {
  const regex = new RegExp(`^(\\s*${key}\\s*=\\s*)"[^"]*"`, 'm');
  if (!regex.test(sectionBody)) {
    throw new Error(`[prepare-wrangler] 未在 ${sectionLabel} 中找到字段 "${key}"`);
  }
  return sectionBody.replace(regex, `$1${JSON.stringify(value)}`);
}

const rawContent = fs.readFileSync(sourcePath, 'utf8');
const sections = splitTomlSections(rawContent);
const injectedVars = [];

for (const section of sections) {
  if (section.header === '') {
    if (workerName) {
      section.body = replaceStringKey(section.body, 'name', workerName, '顶层配置');
      injectedVars.push('WORKER_NAME');
    }
  } else if (
    section.header === '[[d1_databases]]' &&
    /^\s*binding\s*=\s*"DB"\s*$/m.test(section.body)
  ) {
    if (d1DatabaseId) {
      section.body = replaceStringKey(
        section.body,
        'database_id',
        d1DatabaseId,
        '[[d1_databases]] (DB)',
      );
      injectedVars.push('D1_DATABASE_ID');
    }
    if (d1DatabaseName) {
      section.body = replaceStringKey(
        section.body,
        'database_name',
        d1DatabaseName,
        '[[d1_databases]] (DB)',
      );
      injectedVars.push('D1_DATABASE_NAME');
    }
  } else if (
    section.header === '[[kv_namespaces]]' &&
    /^\s*binding\s*=\s*"CONFIG"\s*$/m.test(section.body)
  ) {
    if (kvNamespaceId) {
      section.body = replaceStringKey(
        section.body,
        'id',
        kvNamespaceId,
        '[[kv_namespaces]] (CONFIG)',
      );
      injectedVars.push('KV_NAMESPACE_ID');
    }
  } else if (
    section.header === '[[r2_buckets]]' &&
    /^\s*binding\s*=\s*"BUCKET"\s*$/m.test(section.body)
  ) {
    if (r2BucketName) {
      section.body = replaceStringKey(
        section.body,
        'bucket_name',
        r2BucketName,
        '[[r2_buckets]] (BUCKET)',
      );
      injectedVars.push('R2_BUCKET_NAME');
    }
  }
}

const updatedContent = sections.map((section) => section.body).join('');
const missingVars = [];
if (updatedContent.includes(D1_PLACEHOLDER)) missingVars.push('D1_DATABASE_ID');
if (updatedContent.includes(KV_PLACEHOLDER)) missingVars.push('KV_NAMESPACE_ID');

if (isCI) {
  if (missingVars.length > 0) {
    console.error(
      `[prepare-wrangler] 错误：检测到占位资源 ID，请在 Cloudflare Workers Builds 后台（Settings -> Build -> Variables and secrets）配置以下构建变量：${missingVars.join(', ')}`,
    );
    process.exit(1);
  }
  fs.writeFileSync(sourcePath, updatedContent, 'utf8');
  console.log(
    `[prepare-wrangler] 已将构建变量注入 wrangler.toml：${injectedVars.join(', ')}`,
  );
} else if (hasAnyOverride) {
  fs.writeFileSync(localDeployPath, updatedContent, 'utf8');
  console.log(
    `[prepare-wrangler] 已生成 wrangler.deploy.toml（未修改 wrangler.toml），已注入变量：${injectedVars.join(', ')}。可使用 npx wrangler deploy -c wrangler.deploy.toml 部署。`,
  );
} else {
  console.log(
    '[prepare-wrangler] 未检测到部署环境变量，保留本地占位 wrangler.toml。',
  );
}
