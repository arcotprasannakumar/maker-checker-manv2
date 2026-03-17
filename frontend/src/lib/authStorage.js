const AUTH_TOKEN_KEY = "authToken";
const USER_KEY = "user";

function safeGetItem(storage, key) {
  try {
    return storage?.getItem(key) ?? null;
  } catch {
    return null;
  }
}

function isStorageAvailable(storage) {
  if (!storage) {
    return false;
  }

  try {
    const testKey = "__auth_storage_test__";
    storage.setItem(testKey, "1");
    storage.removeItem(testKey);
    return true;
  } catch {
    return false;
  }
}

function getSessionStorage() {
  if (typeof window === "undefined") {
    return null;
  }

  return window.sessionStorage;
}

function getLocalStorage() {
  if (typeof window === "undefined") {
    return null;
  }

  return window.localStorage;
}

function getPrimaryStorage() {
  const sessionStorage = getSessionStorage();
  const localStorage = getLocalStorage();

  if (isStorageAvailable(sessionStorage)) {
    return sessionStorage;
  }

  if (isStorageAvailable(localStorage)) {
    return localStorage;
  }

  return null;
}

export function getAuthToken() {
  const storage = getPrimaryStorage();
  const sessionStorage = getSessionStorage();
  const localStorage = getLocalStorage();

  return (
    safeGetItem(storage, AUTH_TOKEN_KEY) ||
    safeGetItem(sessionStorage, AUTH_TOKEN_KEY) ||
    safeGetItem(localStorage, AUTH_TOKEN_KEY) ||
    null
  );
}

export function getStoredUser() {
  const storage = getPrimaryStorage();
  const sessionStorage = getSessionStorage();
  const localStorage = getLocalStorage();
  const rawUser =
    safeGetItem(storage, USER_KEY) ||
    safeGetItem(sessionStorage, USER_KEY) ||
    safeGetItem(localStorage, USER_KEY);

  if (!rawUser) {
    return null;
  }

  try {
    return JSON.parse(rawUser);
  } catch {
    return null;
  }
}

export function setAuthSession(token, user) {
  const storage = getPrimaryStorage();
  const sessionStorage = getSessionStorage();
  const localStorage = getLocalStorage();

  if (!storage) {
    throw new Error("Browser storage is unavailable.");
  }

  storage.setItem(AUTH_TOKEN_KEY, token);
  storage.setItem(USER_KEY, JSON.stringify(user));

  // If session storage is available, keep local storage clear so tabs stay isolated.
  if (storage === sessionStorage) {
    try {
      localStorage?.removeItem(AUTH_TOKEN_KEY);
      localStorage?.removeItem(USER_KEY);
    } catch {
      // Ignore cleanup failures in browsers that restrict local storage access.
    }
  }
}

export function clearAuthSession() {
  const sessionStorage = getSessionStorage();
  const localStorage = getLocalStorage();

  try {
    sessionStorage?.removeItem(AUTH_TOKEN_KEY);
    sessionStorage?.removeItem(USER_KEY);
  } catch {
    // Ignore cleanup failures.
  }

  try {
    localStorage?.removeItem(AUTH_TOKEN_KEY);
    localStorage?.removeItem(USER_KEY);
  } catch {
    // Ignore cleanup failures.
  }
}
