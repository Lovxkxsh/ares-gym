import { createInterface } from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const backendDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function fail(message, code = 1) {
  console.error(message);
  process.exit(code);
}

function promptHidden(label) {
  return new Promise((resolve, reject) => {
    output.write(label);
    if (!input.isTTY) {
      const fallback = createInterface({ input, output, terminal: false });
      fallback.once('line', (line) => {
        fallback.close();
        resolve(line);
      });
      return;
    }
    const chars = [];
    const cleanup = () => {
      input.setRawMode(false);
      input.pause();
      input.off('data', onData);
    };
    const onData = (chunk) => {
      for (const ch of chunk.toString('utf8')) {
        if (ch === '\r' || ch === '\n') {
          cleanup();
          output.write('\n');
          resolve(chars.join(''));
          return;
        }
        if (ch === '\u0003') {
          cleanup();
          output.write('\n');
          reject(new Error('Cancelled.'));
          return;
        }
        if (ch === '\u007f' || ch === '\b') {
          if (chars.length) {
            chars.pop();
            output.write('\b \b');
          }
          continue;
        }
        if (ch < ' ') continue;
        chars.push(ch);
        output.write('*');
      }
    };
    input.setRawMode(true);
    input.resume();
    input.on('data', onData);
  });
}

function isStrongPassword(password) {
  const length = [...password].length;
  if (length < 12 || length > 72 || Buffer.byteLength(password, 'utf8') > 72) return false;
  const classes = [/[a-z]/.test(password), /[A-Z]/.test(password), /[0-9]/.test(password), /[^A-Za-z0-9]/.test(password)];
  return classes.filter(Boolean).length >= 3;
}

async function main() {
  try {
    process.loadEnvFile(path.join(backendDir, '.env'));
  } catch {
    fail('backend/.env could not be read. Aborting.');
  }

  const setupToken = process.env.OWNER_SETUP_TOKEN;
  if (typeof setupToken !== 'string' || Buffer.byteLength(setupToken, 'utf8') < 32) {
    fail('OWNER_SETUP_TOKEN is not configured in backend/.env with at least 32 bytes. Aborting.');
  }

  const host = process.env.HOST && process.env.HOST !== '0.0.0.0' ? process.env.HOST : '127.0.0.1';
  const baseUrl = `http://${host}:${process.env.PORT || '4000'}`;
  const origin = (process.env.CORS_ORIGINS || 'http://localhost:5173').split(',')[0].trim();

  try {
    const health = await fetch(`${baseUrl}/api/health`);
    if (!health.ok) throw new Error('unhealthy');
  } catch {
    fail('Backend is not reachable. Start it first (npm run dev in backend/), then rerun this script.');
  }

  const rl = createInterface({ input, output });
  const fullName = (await rl.question('Owner full name: ')).trim();
  const emailRaw = (await rl.question('Owner login email: ')).trim();
  rl.close();

  const email = emailRaw.toLowerCase();
  if (fullName.length < 2 || fullName.length > 120 || /[\u0000-\u001f\u007f]/.test(fullName)) {
    fail('Invalid full name (2-120 characters required). Aborting.');
  }
  if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    fail('Invalid email address. Aborting.');
  }

  let password = '';
  for (let attempt = 1; attempt <= 3; attempt += 1) {
    password = await promptHidden('Create Owner password: ');
    const confirmation = await promptHidden('Confirm Owner password: ');
    if (password !== confirmation) {
      console.error('Passwords do not match. Please try again.');
      password = '';
      continue;
    }
    if (!isStrongPassword(password)) {
      console.error('Password must be 12-72 characters and include at least 3 of: lowercase, uppercase, digit, symbol.');
      password = '';
      continue;
    }
    break;
  }
  if (!password) fail('Password entry failed after 3 attempts. Aborting.');

  async function getCsrfToken() {
    const res = await fetch(`${baseUrl}/api/auth/csrf`, { headers: { Origin: origin } });
    const body = await res.json().catch(() => ({}));
    if (!res.ok || typeof body.csrfToken !== 'string') {
      throw new Error(`CSRF bootstrap failed (${res.status}).`);
    }
    return body.csrfToken;
  }

  const csrfToken = await getCsrfToken();
  const setupRes = await fetch(`${baseUrl}/api/owner/setup`, {
    method: 'POST',
    headers: {
      Origin: origin,
      'Content-Type': 'application/json',
      Authorization: `Bearer ${setupToken}`,
      'X-CSRF-Token': csrfToken,
      Cookie: `ares_csrf=${csrfToken}`,
    },
    body: JSON.stringify({ fullName, email, password }),
  });
  const setupBody = await setupRes.json().catch(() => ({}));

  if (setupRes.status === 410) {
    fail('Initial Owner setup is already complete. Nothing was changed.', 2);
  }
  if (!setupRes.ok) {
    fail(`Owner setup failed (${setupRes.status}): ${setupBody.message || 'Unknown error'}`);
  }

  console.log(`Owner account created for ${email}.`);

  let loginVerified = false;
  let dashboardVerified = false;
  try {
    const loginCsrf = await getCsrfToken();
    const loginRes = await fetch(`${baseUrl}/api/owner/login`, {
      method: 'POST',
      headers: {
        Origin: origin,
        'Content-Type': 'application/json',
        'X-CSRF-Token': loginCsrf,
        Cookie: `ares_csrf=${loginCsrf}`,
      },
      body: JSON.stringify({ email, password }),
    });
    if (loginRes.ok) {
      loginVerified = true;
      const cookie = (loginRes.headers.getSetCookie?.() || []).map((c) => c.split(';')[0]).join('; ');
      const dashboardRes = await fetch(`${baseUrl}/api/admin/dashboard`, {
        headers: { Origin: origin, Cookie: cookie },
      });
      dashboardVerified = dashboardRes.ok;
    }
  } catch {
    loginVerified = false;
  }

  console.log(`Login verified: ${loginVerified ? 'yes' : 'no'}`);
  console.log(`Admin dashboard access verified: ${dashboardVerified ? 'yes' : 'no'}`);
  if (!loginVerified || !dashboardVerified) {
    process.exitCode = 1;
  }
}

main().catch((error) => {
  console.error(`Setup failed: ${error.message}`);
  process.exit(1);
});
