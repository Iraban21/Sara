(function (global) {
  "use strict";

  var MAX_MESSAGES_PER_USER = 2;
  var MAX_TOTAL_MESSAGES = 10;
  var DB_NAME = "iphone_voicemail_db";
  var DB_VERSION = 1;
  var STORE_MESSAGES = "messages";
  var STORE_META = "meta";
  var META_KEY = "app_state_v1";

  var THEME_STORAGE_KEY = "voicemail_theme_v1";
  var STARRED_STORAGE_KEY = "voicemail_starred_ids_v1";
  var CONTACTS_STORAGE_KEY = "voicemail_contacts_v2";
  var INTERACTIONS_STORAGE_KEY = "voicemail_interactions_v1";
  var UNWANTED_STORAGE_KEY = "voicemail_unwanted_v1";
  var BLOCKED_LIST_STORAGE_KEY = "voicemail_blocked_list_v1";
  var BLOCKED_LOGS_STORAGE_KEY = "voicemail_blocked_logs_v1";
  var CALL_HISTORY_STORAGE_KEY = "voicemail_call_history_v1";

  var DEFAULT_CONTACTS = [
    {
      id: "14155550142",
      name: "Maya Lin",
      phone: "+1 (415) 555-0142",
      email: "maya.lin@example.com",
      label: "Work",
      notes: "Product lead — call back before 5 PM"
    },
    {
      id: "14155550198",
      name: "Alex Rivera",
      phone: "+1 (415) 555-0198",
      email: "alex.r@example.com",
      label: "Personal",
      notes: "Weekend hiking group"
    },
    {
      id: "12125550115",
      name: "Jordan Patel",
      phone: "+1 (212) 555-0115",
      email: "jordan.patel@example.com",
      label: "Work",
      notes: "NY office partner"
    },
    {
      id: "13105550164",
      name: "Elena Brooks",
      phone: "+1 (310) 555-0164",
      email: "",
      label: "Personal",
      notes: ""
    },
    {
      id: "16505550181",
      name: "Noah Kim",
      phone: "+1 (650) 555-0181",
      email: "noah.kim@example.com",
      label: "Other",
      notes: "Building maintenance"
    },
    {
      id: "12065550137",
      name: "Chloe Davis",
      phone: "+1 (206) 555-0137",
      email: "",
      label: "Personal",
      notes: ""
    }
  ];

  var COMMUNITY_SPAM_NUMBERS = [
    "18005559999",
    "18885550000",
    "19005550199",
    "18445551111"
  ];

  var SUSPICIOUS_PREFIXES = ["1900", "1800555", "1888555", "1844555", "0000"];

  var SPAM_KEYWORDS = [
    "spam",
    "scam",
    "telemarketer",
    "robocall",
    "warranty",
    "fraud",
    "phishing",
    "junk"
  ];

  var LEGACY_DEFAULT_GREETING =
    "The person you are trying to reach is not available. Please leave a message after the tone.";

  var DEFAULT_SETTINGS = {
    ringTimeoutSec: 8,
    maxRecordSec: 45,
    audioSource: "auto",
    speakGreeting: true,
    autoBlockSpam: true,
    theme: "light",
    greetingText:
      "The person you are calling is unavailable. If you would like to leave a message, press 1."
  };

  function lsGetJson(key, fallback) {
    try {
      if (!global.localStorage) return fallback;
      var raw = global.localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (_e) {
      return fallback;
    }
  }

  function lsSetJson(key, value) {
    try {
      if (global.localStorage) {
        global.localStorage.setItem(key, JSON.stringify(value));
      }
    } catch (_e) {}
  }

  function getSavedTheme() {
    try {
      var saved = global.localStorage && global.localStorage.getItem(THEME_STORAGE_KEY);
      if (saved === "light" || saved === "dark") return saved;
    } catch (_e) {}
    return "light";
  }

  function saveTheme(theme) {
    var val = theme === "dark" ? "dark" : "light";
    try {
      if (global.localStorage) {
        global.localStorage.setItem(THEME_STORAGE_KEY, val);
      }
    } catch (_e) {}
    return val;
  }

  function syncStarredIds(messages) {
    var map = {};
    (messages || []).forEach(function (m) {
      if (m && m.starred) {
        map[m.id] = true;
      }
    });
    lsSetJson(STARRED_STORAGE_KEY, map);
  }

  function normalizeCallerId(phoneOrId) {
    var raw = String(phoneOrId || "").trim();
    var digits = raw.replace(/\D/g, "");
    if (digits.length >= 4) {
      return digits;
    }
    return raw.toLowerCase() || "unknown";
  }

  function getInitials(name) {
    var parts = String(name || "?").trim().split(/\s+/).filter(Boolean);
    if (parts.length === 0) return "?";
    if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
    return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
  }

  function sanitizeContact(c) {
    var phone = String((c && c.phone) || "").trim();
    var id = normalizeCallerId((c && c.id) || phone);
    var label = c && (c.label === "Work" || c.label === "Personal" || c.label === "Other")
      ? c.label
      : "Personal";
    return {
      id: id,
      name: String((c && c.name) || "Unknown").trim(),
      phone: phone || id,
      email: String((c && c.email) || "").trim(),
      label: label,
      notes: String((c && c.notes) || "").trim(),
      createdAt: Number((c && c.createdAt) || Date.now())
    };
  }

  function cloneDefaults() {
    return {
      contacts: DEFAULT_CONTACTS.map(sanitizeContact),
      senderCounts: {},
      interactions: {},
      unwantedList: [],
      blockedList: [],
      blockedLogs: [],
      callHistory: [],
      recents: [],
      settings: Object.assign({}, DEFAULT_SETTINGS)
    };
  }

  function getInteraction(interactions, callerId) {
    var norm = normalizeCallerId(callerId);
    var rec = interactions && interactions[norm];
    if (!rec) {
      return { conversations: 0, answered: 0, missed: 0, blocked: 0, lastSeenAt: 0 };
    }
    return {
      conversations: Number(rec.conversations || 0),
      answered: Number(rec.answered || 0),
      missed: Number(rec.missed || 0),
      blocked: Number(rec.blocked || 0),
      lastSeenAt: Number(rec.lastSeenAt || 0)
    };
  }

  function formatActiveStatus(interaction) {
    var info = interaction || { conversations: 0, missed: 0 };
    if (info.conversations > 0) {
      return (
        "Active • " +
        info.conversations +
        (info.conversations === 1 ? " conversation" : " conversations")
      );
    }
    if (info.missed > 0) {
      return "Missed " + info.missed + "x";
    }
    return "First-time caller";
  }

  function isUnwantedCaller(unwantedList, callerId) {
    var norm = normalizeCallerId(callerId);
    return (unwantedList || []).some(function (entry) {
      return normalizeCallerId(entry.id || entry.phone) === norm;
    });
  }

  function isBlockedCaller(blockedList, callerId) {
    var norm = normalizeCallerId(callerId);
    return (blockedList || []).some(function (entry) {
      return normalizeCallerId(entry.id || entry.phone) === norm;
    });
  }

  function detectSpamCaller(caller, interactions) {
    var norm = normalizeCallerId((caller && (caller.id || caller.phone)) || "");
    var nameLower = String((caller && caller.name) || "").toLowerCase();
    var reasons = [];

    if (COMMUNITY_SPAM_NUMBERS.indexOf(norm) !== -1) {
      reasons.push("Community-flagged spam number");
    }

    for (var i = 0; i < SUSPICIOUS_PREFIXES.length; i++) {
      if (norm.indexOf(SUSPICIOUS_PREFIXES[i]) === 0) {
        reasons.push("Suspicious toll/premium prefix");
        break;
      }
    }

    if (/(\d)\1{4,}/.test(norm) || /(012345|123456|234567|987654|876543)/.test(norm)) {
      reasons.push("Repeated or sequential digit pattern");
    }

    for (var k = 0; k < SPAM_KEYWORDS.length; k++) {
      if (nameLower.indexOf(SPAM_KEYWORDS[k]) !== -1) {
        reasons.push("Suspicious caller ID label");
        break;
      }
    }

    var stats = getInteraction(interactions, norm);
    if (stats.missed >= 3 && (stats.answered === 0 || stats.missed / Math.max(1, stats.answered) >= 3)) {
      reasons.push("High unanswered-to-answered ratio (" + stats.missed + " missed)");
    }

    return {
      isSpam: reasons.length > 0,
      reasons: reasons,
      score: Math.min(100, reasons.length * 45)
    };
  }

  function checkQuota(messages, senderCounts, callerId) {
    var totalCount = Array.isArray(messages) ? messages.length : 0;
    var normalizedId = normalizeCallerId(callerId);
    var userSentCount = Number((senderCounts && senderCounts[normalizedId]) || 0);

    if (userSentCount >= MAX_MESSAGES_PER_USER) {
      return {
        allowed: false,
        reason: "USER_LIMIT",
        totalCount: totalCount,
        userSentCount: userSentCount,
        title: "2-Message Limit Reached",
        message:
          "Only 2 messages can be sent by 1 user. This caller has already sent " +
          userSentCount +
          " of " +
          MAX_MESSAGES_PER_USER +
          " allowed messages."
      };
    }

    if (totalCount >= MAX_TOTAL_MESSAGES) {
      return {
        allowed: false,
        reason: "MAILBOX_FULL",
        totalCount: totalCount,
        userSentCount: userSentCount,
        title: "Voicemail Box Full",
        message:
          "Up to " +
          MAX_TOTAL_MESSAGES +
          " voice messages can be recorded. Delete an existing voicemail to free space."
      };
    }

    return {
      allowed: true,
      reason: "OK",
      totalCount: totalCount,
      userSentCount: userSentCount
    };
  }

  function openDb() {
    return new Promise(function (resolve, reject) {
      if (!global.indexedDB) {
        reject(new Error("IndexedDB unavailable"));
        return;
      }
      var req = global.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = function (event) {
        var db = event.target.result;
        if (!db.objectStoreNames.contains(STORE_MESSAGES)) {
          db.createObjectStore(STORE_MESSAGES, { keyPath: "id" });
        }
        if (!db.objectStoreNames.contains(STORE_META)) {
          db.createObjectStore(STORE_META);
        }
      };
      req.onsuccess = function () {
        resolve(req.result);
      };
      req.onerror = function () {
        reject(req.error || new Error("Failed to open IndexedDB"));
      };
    });
  }

  function idbGet(db, storeName, key) {
    return new Promise(function (resolve, reject) {
      var tx = db.transaction(storeName, "readonly");
      var req = tx.objectStore(storeName).get(key);
      req.onsuccess = function () {
        resolve(req.result);
      };
      req.onerror = function () {
        reject(req.error);
      };
    });
  }

  function idbGetAll(db, storeName) {
    return new Promise(function (resolve, reject) {
      var tx = db.transaction(storeName, "readonly");
      var req = tx.objectStore(storeName).getAll();
      req.onsuccess = function () {
        resolve(req.result || []);
      };
      req.onerror = function () {
        reject(req.error);
      };
    });
  }

  function idbPut(db, storeName, value, key) {
    return new Promise(function (resolve, reject) {
      var tx = db.transaction(storeName, "readwrite");
      var store = tx.objectStore(storeName);
      var req = typeof key === "undefined" ? store.put(value) : store.put(value, key);
      req.onsuccess = function () {
        resolve();
      };
      req.onerror = function () {
        reject(req.error);
      };
    });
  }

  function idbDelete(db, storeName, key) {
    return new Promise(function (resolve, reject) {
      var tx = db.transaction(storeName, "readwrite");
      var req = tx.objectStore(storeName).delete(key);
      req.onsuccess = function () {
        resolve();
      };
      req.onerror = function () {
        reject(req.error);
      };
    });
  }

  function idbClear(db, storeName) {
    return new Promise(function (resolve, reject) {
      var tx = db.transaction(storeName, "readwrite");
      var req = tx.objectStore(storeName).clear();
      req.onsuccess = function () {
        resolve();
      };
      req.onerror = function () {
        reject(req.error);
      };
    });
  }

  var dbInstance = null;
  var memoryFallback = {
    messages: [],
    meta: cloneDefaults()
  };

  function syncMetaMirrors(meta) {
    lsSetJson(CONTACTS_STORAGE_KEY, meta.contacts || []);
    lsSetJson(INTERACTIONS_STORAGE_KEY, meta.interactions || {});
    lsSetJson(UNWANTED_STORAGE_KEY, meta.unwantedList || []);
    lsSetJson(BLOCKED_LIST_STORAGE_KEY, meta.blockedList || []);
    lsSetJson(BLOCKED_LOGS_STORAGE_KEY, meta.blockedLogs || []);
    lsSetJson(CALL_HISTORY_STORAGE_KEY, meta.callHistory || []);
  }

  async function initStorage() {
    try {
      dbInstance = await openDb();
      var meta = await idbGet(dbInstance, STORE_META, META_KEY);
      var messages = await idbGetAll(dbInstance, STORE_MESSAGES);
      var defaults = cloneDefaults();

      if (!meta) {
        meta = defaults;
        var lsContacts = lsGetJson(CONTACTS_STORAGE_KEY, null);
        if (Array.isArray(lsContacts)) {
          meta.contacts = lsContacts.map(sanitizeContact);
        }
        meta.interactions = lsGetJson(INTERACTIONS_STORAGE_KEY, {}) || {};
        meta.unwantedList = lsGetJson(UNWANTED_STORAGE_KEY, []) || [];
        meta.blockedList = lsGetJson(BLOCKED_LIST_STORAGE_KEY, []) || [];
        meta.blockedLogs = lsGetJson(BLOCKED_LOGS_STORAGE_KEY, []) || [];
        meta.callHistory = lsGetJson(CALL_HISTORY_STORAGE_KEY, []) || [];
        await idbPut(dbInstance, STORE_META, meta, META_KEY);
      } else {
        meta.contacts = Array.isArray(meta.contacts)
          ? meta.contacts.map(sanitizeContact)
          : defaults.contacts;
        meta.senderCounts = meta.senderCounts || {};
        meta.interactions = meta.interactions || lsGetJson(INTERACTIONS_STORAGE_KEY, {}) || {};
        meta.unwantedList = Array.isArray(meta.unwantedList) ? meta.unwantedList : [];
        meta.blockedList = Array.isArray(meta.blockedList)
          ? meta.blockedList
          : (lsGetJson(BLOCKED_LIST_STORAGE_KEY, []) || []);
        meta.blockedLogs = Array.isArray(meta.blockedLogs) ? meta.blockedLogs : [];
        meta.callHistory = Array.isArray(meta.callHistory)
          ? meta.callHistory
          : (lsGetJson(CALL_HISTORY_STORAGE_KEY, []) || []);
        meta.recents = Array.isArray(meta.recents) ? meta.recents : [];
        meta.settings = Object.assign({}, defaults.settings, meta.settings || {});
        meta.settings.theme = getSavedTheme();
        if (meta.settings.greetingText === LEGACY_DEFAULT_GREETING) {
          meta.settings.greetingText = defaults.greetingText;
        }
      }

      syncMetaMirrors(meta);

      var starredMap = lsGetJson(STARRED_STORAGE_KEY, {});
      messages.forEach(function (m) {
        if (typeof m.starred !== "boolean") {
          m.starred = Boolean(starredMap[m.id]);
        }
      });
      syncStarredIds(messages);

      messages.sort(function (a, b) {
        return b.createdAt - a.createdAt;
      });

      return { messages: messages, meta: meta };
    } catch (_err) {
      var fallbackMeta = cloneDefaults();
      var savedContacts = lsGetJson(CONTACTS_STORAGE_KEY, null);
      if (Array.isArray(savedContacts)) {
        fallbackMeta.contacts = savedContacts.map(sanitizeContact);
      }
      fallbackMeta.interactions = lsGetJson(INTERACTIONS_STORAGE_KEY, {}) || {};
      fallbackMeta.unwantedList = lsGetJson(UNWANTED_STORAGE_KEY, []) || [];
      fallbackMeta.blockedList = lsGetJson(BLOCKED_LIST_STORAGE_KEY, []) || [];
      fallbackMeta.blockedLogs = lsGetJson(BLOCKED_LOGS_STORAGE_KEY, []) || [];
      fallbackMeta.callHistory = lsGetJson(CALL_HISTORY_STORAGE_KEY, []) || [];
      fallbackMeta.settings.theme = getSavedTheme();
      return {
        messages: memoryFallback.messages.slice(),
        meta: fallbackMeta
      };
    }
  }

  async function saveMeta(meta) {
    syncMetaMirrors(meta);
    memoryFallback.meta = JSON.parse(JSON.stringify(meta));
    if (!dbInstance) return;
    await idbPut(dbInstance, STORE_META, meta, META_KEY);
  }

  async function saveMessage(msg) {
    if (!dbInstance) {
      memoryFallback.messages.unshift(msg);
      return;
    }
    await idbPut(dbInstance, STORE_MESSAGES, msg);
  }

  async function deleteMessage(id) {
    if (!dbInstance) {
      memoryFallback.messages = memoryFallback.messages.filter(function (m) {
        return m.id !== id;
      });
      return;
    }
    await idbDelete(dbInstance, STORE_MESSAGES, id);
  }

  async function resetAll() {
    var currentTheme = getSavedTheme();
    var fresh = cloneDefaults();
    fresh.settings.theme = currentTheme;
    syncStarredIds([]);
    syncMetaMirrors(fresh);
    memoryFallback = { messages: [], meta: fresh };
    if (!dbInstance) {
      return { messages: [], meta: fresh };
    }
    await idbClear(dbInstance, STORE_MESSAGES);
    await idbPut(dbInstance, STORE_META, fresh, META_KEY);
    return { messages: [], meta: fresh };
  }

  global.VoicemailStorage = {
    MAX_MESSAGES_PER_USER: MAX_MESSAGES_PER_USER,
    MAX_TOTAL_MESSAGES: MAX_TOTAL_MESSAGES,
    normalizeCallerId: normalizeCallerId,
    getInitials: getInitials,
    sanitizeContact: sanitizeContact,
    getInteraction: getInteraction,
    formatActiveStatus: formatActiveStatus,
    isUnwantedCaller: isUnwantedCaller,
    isBlockedCaller: isBlockedCaller,
    detectSpamCaller: detectSpamCaller,
    getSavedTheme: getSavedTheme,
    saveTheme: saveTheme,
    syncStarredIds: syncStarredIds,
    checkQuota: checkQuota,
    initStorage: initStorage,
    saveMeta: saveMeta,
    saveMessage: saveMessage,
    deleteMessage: deleteMessage,
    resetAll: resetAll
  };
})(window);
