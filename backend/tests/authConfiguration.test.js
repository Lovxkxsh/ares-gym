import assert from 'node:assert/strict';
import test from 'node:test';
import 'dotenv/config';
import {
  getCookieSettings,
  assertAuthConfiguration,
} from '../config/authConfiguration.js';

function setEnv(key, value) {
  process.env[key] = value;
}

function unsetEnv(key) {
  delete process.env[key];
}

function restoreEnv(saved) {
  for (const [key, value] of Object.entries(saved)) {
    if (value === undefined) {
      unsetEnv(key);
    } else {
      setEnv(key, value);
    }
  }
}

test('getCookieSettings accepts lax, strict, and none sameSite values', () => {
  const saved = {
    NODE_ENV: process.env.NODE_ENV,
    COOKIE_SAME_SITE: process.env.COOKIE_SAME_SITE,
    COOKIE_SECURE: process.env.COOKIE_SECURE,
  };

  try {
    unsetEnv('COOKIE_SECURE');
    unsetEnv('NODE_ENV');

    setEnv('COOKIE_SAME_SITE', 'lax');
    const lax = getCookieSettings({ httpOnly: true, maxAge: 1000 });
    assert.strictEqual(lax.sameSite, 'lax');

    setEnv('COOKIE_SAME_SITE', 'strict');
    const strict = getCookieSettings({ httpOnly: true, maxAge: 1000 });
    assert.strictEqual(strict.sameSite, 'strict');

    setEnv('COOKIE_SAME_SITE', 'none');
    const none = getCookieSettings({ httpOnly: true, maxAge: 1000 });
    assert.strictEqual(none.sameSite, 'none');
  } finally {
    restoreEnv(saved);
  }
});

test('getCookieSettings throws for invalid sameSite', () => {
  const saved = {
    NODE_ENV: process.env.NODE_ENV,
    COOKIE_SAME_SITE: process.env.COOKIE_SAME_SITE,
    COOKIE_SECURE: process.env.COOKIE_SECURE,
  };

  try {
    unsetEnv('COOKIE_SECURE');
    unsetEnv('NODE_ENV');
    setEnv('COOKIE_SAME_SITE', 'invalid');

    assert.throws(() => {
      getCookieSettings({ httpOnly: true, maxAge: 1000 });
    }, /COOKIE_SAME_SITE must be either lax, strict, or none\./);
  } finally {
    restoreEnv(saved);
  }
});

test('getCookieSettings enforces Secure=true when sameSite=none', () => {
  const saved = {
    NODE_ENV: process.env.NODE_ENV,
    COOKIE_SAME_SITE: process.env.COOKIE_SAME_SITE,
    COOKIE_SECURE: process.env.COOKIE_SECURE,
  };

  try {
    unsetEnv('NODE_ENV');
    unsetEnv('COOKIE_SECURE');

    setEnv('COOKIE_SAME_SITE', 'none');
    const result = getCookieSettings({ httpOnly: true, maxAge: 1000 });
    assert.strictEqual(result.sameSite, 'none');
    assert.strictEqual(result.secure, true);
  } finally {
    restoreEnv(saved);
  }
});

test('getCookieSettings enforces Secure=true in production', () => {
  const saved = {
    NODE_ENV: process.env.NODE_ENV,
    COOKIE_SAME_SITE: process.env.COOKIE_SAME_SITE,
    COOKIE_SECURE: process.env.COOKIE_SECURE,
  };

  try {
    unsetEnv('COOKIE_SECURE');
    setEnv('NODE_ENV', 'production');
    setEnv('COOKIE_SAME_SITE', 'lax');

    const result = getCookieSettings({ httpOnly: true, maxAge: 1000 });
    assert.strictEqual(result.sameSite, 'lax');
    assert.strictEqual(result.secure, true);
  } finally {
    restoreEnv(saved);
  }
});

test('getCookieSettings does not enforce Secure when not production and not none', () => {
  const saved = {
    NODE_ENV: process.env.NODE_ENV,
    COOKIE_SAME_SITE: process.env.COOKIE_SAME_SITE,
    COOKIE_SECURE: process.env.COOKIE_SECURE,
  };

  try {
    unsetEnv('NODE_ENV');
    unsetEnv('COOKIE_SECURE');
    setEnv('COOKIE_SAME_SITE', 'lax');

    const result = getCookieSettings({ httpOnly: true, maxAge: 1000 });
    assert.strictEqual(result.sameSite, 'lax');
    assert.strictEqual(result.secure, false);
  } finally {
    restoreEnv(saved);
  }
});

test('getCookieSettings returns all required fields', () => {
  const saved = {
    NODE_ENV: process.env.NODE_ENV,
    COOKIE_SAME_SITE: process.env.COOKIE_SAME_SITE,
    COOKIE_SECURE: process.env.COOKIE_SECURE,
  };

  try {
    unsetEnv('NODE_ENV');
    unsetEnv('COOKIE_SECURE');
    setEnv('COOKIE_SAME_SITE', 'lax');

    const result = getCookieSettings({ httpOnly: true, maxAge: 3600 });
    assert.strictEqual(result.httpOnly, true);
    assert.strictEqual(result.sameSite, 'lax');
    assert.strictEqual(result.path, '/');
    assert.strictEqual(result.maxAge, 3600);
  } finally {
    restoreEnv(saved);
  }
});

test('assertAuthConfiguration validates cookie settings', () => {
  const saved = {
    NODE_ENV: process.env.NODE_ENV,
    COOKIE_SAME_SITE: process.env.COOKIE_SAME_SITE,
    COOKIE_SECURE: process.env.COOKIE_SECURE,
  };

  try {
    unsetEnv('COOKIE_SECURE');
    unsetEnv('NODE_ENV');
    setEnv('COOKIE_SAME_SITE', 'lax');

    // Should not throw when all required env vars are set
    assert.doesNotThrow(() => {
      assertAuthConfiguration();
    });
  } finally {
    restoreEnv(saved);
  }
});
