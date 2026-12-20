(function (global) {
  "use strict";

  var Storage = global.VoicemailStorage;
  var AudioEngine = global.VoicemailAudio;

  var state = {
    messages: [],
    meta: null,
    selectedCallerId: "",
    activeTab: "contacts",
    recentsFilter: "all",
    contactSearchQuery: "",
    expandedMessageId: null,
    playingMessageId: null,
    playbackRate: 1,
    activeContactId: null,
    editingContactId: null,
    pendingDeleteContactId: null,
    exportMessageId: null,
    notifTargetTab: "voicemail",
    notifMessageId: null,
    notifBannerTimerId: null,
    busyTimerId: null,
    activeCallTimerId: null,
    outgoingTimerId: null,
    ringIntervalId: null,
    promptIntervalId: null,
    recordIntervalId: null,
    activeRecorder: null,
    promptKeyHandler: null,
    flowToken: 0,
    inCallFlow: false,
    objectUrls: {}
  };

  var audioPlayer = new Audio();
  audioPlayer.preload = "auto";
  audioPlayer.volume = 1.0;
  audioPlayer.playsInline = true;

  var els = {};

  function $(id) {
    return document.getElementById(id);
  }

  function cacheElements() {
    [
      "statusTime", "dynamicIsland", "islandLabel", "metaThemeColor",
      "pushNotificationBanner", "pushNotifTapBtn", "pushNotifIcon", "pushNotifBadgeLabel",
      "pushNotifTitle", "pushNotifSub", "pushNotifCloseBtn",
      "mailboxQuotaPill", "mailboxQuotaText", "activeCallerQuotaText",
      "themeToggleBtn", "themeToggleIcon", "themeToggleLabel",
      "contactSearchInput", "contactsList", "contactsEmpty", "addContactToggleBtn", "emptyAddContactBtn",
      "recentsFilterBar", "recentsList", "recentsEmpty", "recentsEmptyTitle", "recentsEmptyDesc", "clearHistoryBtn",
      "voicemailList", "voicemailEmpty", "voicemailSubtitle", "clearReadBtn", "quickTriggerCallBtn",
      "favoritesList", "favoritesEmpty", "favoritesBadge",
      "addUnwantedForm", "unwantedNameInput", "unwantedPhoneInput",
      "unwantedList", "unwantedEmpty", "unwantedCountLabel",
      "blockedLogsList", "blockedLogsEmpty", "blockedLogsCountLabel", "clearBlockedLogsBtn",
      "settingsBlockedSection", "blockedSectionToggleBtn", "blockedSectionBody", "blockedSectionCountPill", "blockedSectionChevron",
      "addBlockedForm", "blockedNameInput", "blockedPhoneInput",
      "blockedContactsCountLabel", "blockedContactsList", "blockedContactsEmpty",
      "settingsUnwantedSection", "unwantedSectionToggleBtn", "unwantedSectionBody", "unwantedSectionCountPill", "unwantedSectionChevron",
      "unreadBadge",
      "contactDetailSheet", "closeContactDetailBtn", "contactDetailCallBtn",
      "contactDetailAvatar", "contactDetailName", "contactDetailLabelBadge",
      "contactDetailPhone", "contactDetailEmail", "contactDetailNotes",
      "contactDetailActiveBadge", "contactDetailCountBadge", "contactDetailStatusBadge", "contactDetailStats",
      "contactDetailEditBtn", "contactDetailUnwantedBtn", "contactDetailBlockBtn", "contactDetailDeleteBtn",
      "contactDetailList", "contactDetailEmpty",
      "contactFormModal", "contactFormTitle", "contactFormCancelBtn", "contactModalForm",
      "contactFormName", "contactFormPhone", "contactFormEmail", "contactFormLabel", "contactFormNotes",
      "contactFormBackBtn", "contactFormSubmitBtn",
      "confirmDeleteModal", "confirmDeleteText", "cancelDeleteBtn", "confirmDeleteBtn",
      "confirmClearHistoryModal", "cancelClearHistoryBtn", "confirmClearHistoryBtn",
      "exportModalOverlay", "exportMetaSummary", "closeExportModalBtn",
      "exportFilesBtn", "exportDriveBtn", "exportRecorderBtn", "exportHelperTip",
      "themeSelect", "autoBlockSpamToggle", "enableNotifBtn", "notifStatusDesc",
      "ringTimeoutSelect", "maxRecordSelect", "audioSourceSelect", "speakGreetingToggle", "greetingInput", "resetAllDataBtn",
      "incomingCallOverlay", "incomingAvatar", "incomingCallSubtitle", "incomingCallerName",
      "incomingCallerNumber", "incomingActiveBadge", "ringCountdownSec",
      "skipToVoicemailBtn", "declineCallBtn", "acceptCallBtn",
      "activeCallOverlay", "activeCallAvatar", "activeCallName", "activeCallTimer", "endActiveCallBtn",
      "outgoingCallOverlay", "outgoingAvatar", "outgoingCallStatus", "outgoingCallerName",
      "outgoingCallerNumber", "outgoingCallTimer", "endOutgoingCallBtn",
      "voicemailPromptOverlay", "promptAttemptLabel", "promptCallerName", "promptCallerNumber",
      "promptGreetingText", "promptCountdownText", "promptProgressBar", "promptMailboxQuotaText", "promptCallerQuotaText",
      "inCallKeypad", "pressOneKeyBtn", "cancelPromptCallBtn",
      "voicemailRecordOverlay", "vmStatusText", "vmRecDot", "vmCallerName", "vmCallerNumber",
      "vmGreetingBubble", "recordMailboxQuotaText", "recordCallerQuotaText", "vmRecordTimer", "liveWaveformCanvas", "vmSourceTag", "vmTranscriptLive",
      "stopRecordingBtn", "vmStopBtnLabel",
      "quotaBlockedOverlay", "blockedTitle", "blockedReasonText", "dismissBlockedBtn",
      "busyCallOverlay", "busyAvatar", "busyCallerName", "busyCallerNumber", "busyAnnouncementText", "dismissBusyBtn",
      "iosToast",
      "simTotalRecorded", "simTotalProgress", "simCallerSent", "simCallerProgress",
      "simCallerSelect", "simTriggerCallBtn", "simInstantMissedBtn", "simOutgoingCallBtn",
      "simLogAnsweredBtn", "simTestSpamBtn", "simCustomPhoneInput", "simCallCustomBtn",
      "simResetCallerBtn", "simResetAllBtn"
    ].forEach(function (id) {
      els[id] = $(id);
    });
  }

  function formatDuration(totalSec) {
    var sec = Math.max(0, Math.round(totalSec || 0));
    var mins = Math.floor(sec / 60);
    var rem = sec % 60;
    return String(mins).padStart(2, "0") + ":" + String(rem).padStart(2, "0");
  }

  function formatTimestamp(ts) {
    var d = new Date(ts);
    var now = new Date();
    var diffSec = Math.floor((now.getTime() - d.getTime()) / 1000);
    if (diffSec < 45) return "Just now";
    if (d.toDateString() === now.toDateString()) {
      return d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    }
    return d.toLocaleDateString([], { month: "short", day: "numeric" });
  }

  function formatCallHistoryTime(ts) {
    var d = new Date(ts);
    var now = new Date();
    var timeStr = d.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    if (d.toDateString() === now.toDateString()) {
      return timeStr;
    }
    return d.toLocaleDateString([], { month: "short", day: "numeric" }) + ", " + timeStr;
  }

  function updateStatusClock() {
    if (!els.statusTime) return;
    var now = new Date();
    els.statusTime.textContent = now.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false
    });
  }

  var toastTimer = null;
  function showToast(msg) {
    if (!els.iosToast) return;
    els.iosToast.textContent = msg;
    els.iosToast.classList.remove("hidden");
    if (toastTimer) global.clearTimeout(toastTimer);
    toastTimer = global.setTimeout(function () {
      els.iosToast.classList.add("hidden");
    }, 3400);
  }

  function setDynamicIsland(mode, label) {
    els.dynamicIsland.classList.remove("ringing", "recording");
    if (mode === "ringing") els.dynamicIsland.classList.add("ringing");
    if (mode === "recording") els.dynamicIsland.classList.add("recording");
    els.islandLabel.textContent = label;
  }

  function getSelectedCaller() {
    var contacts = state.meta.contacts || [];
    for (var i = 0; i < contacts.length; i++) {
      if (contacts[i].id === state.selectedCallerId) {
        return contacts[i];
      }
    }
    return contacts[0] || { id: "unknown", name: "Unknown Caller", phone: "Unknown" };
  }

  function findContactByNumber(phoneOrId) {
    var norm = Storage.normalizeCallerId(phoneOrId);
    return (state.meta.contacts || []).find(function (c) {
      return Storage.normalizeCallerId(c.id || c.phone) === norm;
    }) || null;
  }

  function getCallerSentCount(callerId) {
    var norm = Storage.normalizeCallerId(callerId);
    return Number((state.meta.senderCounts && state.meta.senderCounts[norm]) || 0);
  }

  function getContactVoicemails(contactId) {
    var norm = Storage.normalizeCallerId(contactId);
    return state.messages.filter(function (m) {
      return Storage.normalizeCallerId(m.callerId) === norm;
    });
  }

  function getMessageAudioUrl(msg) {
    if (!msg || !msg.blob) return "";
    if (!state.objectUrls[msg.id]) {
      state.objectUrls[msg.id] = URL.createObjectURL(msg.blob);
    }
    return state.objectUrls[msg.id];
  }

  function revokeMessageUrl(id) {
    if (state.objectUrls[id]) {
      URL.revokeObjectURL(state.objectUrls[id]);
      delete state.objectUrls[id];
    }
  }

  function switchTab(tabName) {
    state.activeTab = tabName;
    closeContactDetail();
    closeExportModal();
    closeContactFormModal();
    closeConfirmDeleteModal();
    closeConfirmClearHistoryModal();
    document.querySelectorAll(".tab-btn").forEach(function (btn) {
      btn.classList.toggle("active", btn.getAttribute("data-tab") === tabName);
    });
    document.querySelectorAll(".tab-view").forEach(function (view) {
      view.classList.toggle("active", view.id === "view-" + tabName);
    });
  }

  function applyTheme(theme) {
    var val = Storage.saveTheme(theme);
    document.documentElement.setAttribute("data-theme", val);
    if (els.metaThemeColor) {
      els.metaThemeColor.setAttribute("content", val === "dark" ? "#0f0a1a" : "#ffffff");
    }
    if (els.themeToggleIcon) {
      els.themeToggleIcon.textContent = val === "dark" ? "🌙" : "☀️";
    }
    if (els.themeToggleLabel) {
      els.themeToggleLabel.textContent = val === "dark" ? "Dark" : "Light";
    }
    if (els.themeSelect) {
      els.themeSelect.value = val;
    }
    if (state.meta && state.meta.settings) {
      state.meta.settings.theme = val;
    }
  }

  function updateNotificationStatusUi() {
    if (!els.notifStatusDesc || !els.enableNotifBtn) return;
    if (!("Notification" in global)) {
      els.notifStatusDesc.textContent = "OS notifications unsupported in this browser (in-app banner active)";
      els.enableNotifBtn.disabled = true;
      els.enableNotifBtn.textContent = "N/A";
      return;
    }
    var perm = global.Notification.permission;
    if (perm === "granted") {
      els.notifStatusDesc.textContent = "OS push alerts enabled for voicemails & spam";
      els.enableNotifBtn.textContent = "Enabled";
    } else if (perm === "denied") {
      els.notifStatusDesc.textContent = "Blocked in browser settings (in-app banner still active)";
      els.enableNotifBtn.textContent = "Blocked";
    } else {
      els.notifStatusDesc.textContent = "Tap Enable for OS alerts on voicemails & blocked spam";
      els.enableNotifBtn.textContent = "Enable";
    }
  }

  function requestNotificationPermissionOnGesture() {
    if (!("Notification" in global)) return;
    if (global.Notification.permission === "default") {
      try {
        var res = global.Notification.requestPermission();
        if (res && typeof res.then === "function") {
          res.then(updateNotificationStatusUi).catch(function () {});
        }
      } catch (_e) {}
    }
  }

  function hidePushBanner() {
    if (state.notifBannerTimerId !== null) {
      global.clearTimeout(state.notifBannerTimerId);
      state.notifBannerTimerId = null;
    }
    if (els.pushNotificationBanner) {
      els.pushNotificationBanner.classList.add("hidden");
    }
  }

  function dispatchOsNotification(title, body, tag, onClickTargetTab, messageId) {
    if (!("Notification" in global) || global.Notification.permission !== "granted") return;
    var notifOpts = {
      body: body,
      icon: "./icon-192.png",
      badge: "./icon-192.png",
      tag: tag
    };
    if ("serviceWorker" in navigator && navigator.serviceWorker.controller) {
      navigator.serviceWorker.ready
        .then(function (reg) {
          return reg.showNotification(title, notifOpts);
        })
        .catch(function () {});
    } else {
      try {
        var osNotif = new global.Notification(title, notifOpts);
        osNotif.onclick = function () {
          global.focus();
          if (messageId) {
            openVoicemailFromNotification(messageId);
          } else {
            hidePushBanner();
            switchTab(onClickTargetTab || "blocked");
          }
        };
      } catch (_e) {}
    }
  }

  function triggerNewVoicemailNotification(msg) {
    if (!msg) return;
    state.notifMessageId = msg.id;
    state.notifTargetTab = "voicemail";
    els.pushNotifIcon.classList.remove("alert");
    els.pushNotifBadgeLabel.textContent = "VOICEMAIL";
    els.pushNotifTitle.textContent = "New Voicemail from " + msg.callerName + " • " + formatDuration(msg.durationSec);
    els.pushNotifSub.textContent = "Tap to open & listen";
    els.pushNotificationBanner.classList.remove("hidden");

    if (state.notifBannerTimerId !== null) {
      global.clearTimeout(state.notifBannerTimerId);
    }
    state.notifBannerTimerId = global.setTimeout(hidePushBanner, 7500);

    dispatchOsNotification(
      "New Voicemail from " + msg.callerName,
      "Duration: " + formatDuration(msg.durationSec) + " • Tap to listen",
      msg.id,
      "voicemail",
      msg.id
    );
  }

  function triggerAlertNotification(badgeLabel, titleText, subText, targetTab, sendOsPush) {
    state.notifMessageId = null;
    state.notifTargetTab = targetTab || "blocked";
    els.pushNotifIcon.classList.add("alert");
    els.pushNotifBadgeLabel.textContent = badgeLabel;
    els.pushNotifTitle.textContent = titleText;
    els.pushNotifSub.textContent = subText;
    els.pushNotificationBanner.classList.remove("hidden");

    if (state.notifBannerTimerId !== null) {
      global.clearTimeout(state.notifBannerTimerId);
    }
    state.notifBannerTimerId = global.setTimeout(hidePushBanner, 7500);

    if (sendOsPush) {
      dispatchOsNotification(badgeLabel, titleText, "blk_" + Date.now(), state.notifTargetTab, null);
    }
  }

  function openVoicemailFromNotification(id) {
    hidePushBanner();
    closeContactDetail();
    closeExportModal();
    state.expandedMessageId = id;
    switchTab("voicemail");
    playVoicemail(id, true);
  }

  async function recordInteraction(callerId, outcome) {
    var norm = Storage.normalizeCallerId(callerId);
    if (!state.meta.interactions) state.meta.interactions = {};
    var cur = Storage.getInteraction(state.meta.interactions, norm);

    if (outcome === "answered") {
      cur.answered += 1;
      cur.conversations += 1;
    } else if (outcome === "voicemail") {
      cur.missed += 1;
      cur.conversations += 1;
    } else if (outcome === "missed") {
      cur.missed += 1;
    } else if (outcome === "blocked") {
      cur.blocked += 1;
    }

    cur.lastSeenAt = Date.now();
    state.meta.interactions[norm] = cur;
    await Storage.saveMeta(state.meta);
    return cur;
  }

  function getActiveBadgeClass(interaction) {
    if (interaction.conversations > 0) return "active-badge";
    if (interaction.missed > 0) return "active-badge missed-warn";
    return "active-badge first-time";
  }

  function sortContactsList(contacts) {
    return (contacts || []).slice().sort(function (a, b) {
      return String(a.name || "").localeCompare(String(b.name || ""), undefined, { sensitivity: "base" });
    });
  }

  function renderQuotas() {
    var total = state.messages.length;
    var maxTotal = Storage.MAX_TOTAL_MESSAGES;
    var maxUser = Storage.MAX_MESSAGES_PER_USER;
    var caller = getSelectedCaller();
    var callerSent = getCallerSentCount(caller.id);
    var totalText = total + " / " + maxTotal + " Recorded";
    var callerText = (caller.name ? caller.name.split(" ")[0] : "Caller") + ": " + callerSent + " / " + maxUser;

    els.mailboxQuotaText.textContent = totalText;
    els.mailboxQuotaPill.classList.toggle("full", total >= maxTotal);
    els.activeCallerQuotaText.textContent = callerText;

    if (els.promptMailboxQuotaText) els.promptMailboxQuotaText.textContent = totalText;
    if (els.recordMailboxQuotaText) els.recordMailboxQuotaText.textContent = totalText;

    els.simTotalRecorded.textContent = total + " / " + maxTotal;
    els.simTotalProgress.style.width = Math.min(100, (total / maxTotal) * 100) + "%";
    els.simTotalProgress.classList.toggle("full", total >= maxTotal);

    els.simCallerSent.textContent = callerSent + " / " + maxUser;
    els.simCallerProgress.style.width = Math.min(100, (callerSent / maxUser) * 100) + "%";
    els.simCallerProgress.classList.toggle("full", callerSent >= maxUser);

    if (total > 0) {
      els.unreadBadge.textContent = String(total);
      els.unreadBadge.classList.remove("hidden");
    } else {
      els.unreadBadge.classList.add("hidden");
    }

    var favCount = state.messages.filter(function (m) {
      return Boolean(m.starred);
    }).length;
    if (favCount > 0) {
      els.favoritesBadge.textContent = String(favCount);
      els.favoritesBadge.classList.remove("hidden");
    } else {
      els.favoritesBadge.classList.add("hidden");
    }
  }

  function renderSimulatorSelect() {
    var select = els.simCallerSelect;
    var prev = state.selectedCallerId;
    var sorted = sortContactsList(state.meta.contacts);
    select.innerHTML = "";
    sorted.forEach(function (c) {
      var opt = document.createElement("option");
      opt.value = c.id;
      var sent = getCallerSentCount(c.id);
      var inter = Storage.getInteraction(state.meta.interactions, c.id);
      var isBlocked = Storage.isBlockedCaller(state.meta.blockedList, c.id);
      var isUnwanted = Storage.isUnwantedCaller(state.meta.unwantedList, c.id);
      var blockedTag = isBlocked ? " [Blocked]" : isUnwanted ? " [Unwanted]" : "";
      opt.textContent =
        c.name +
        " (" +
        c.phone +
        ") — " +
        sent +
        "/" +
        Storage.MAX_MESSAGES_PER_USER +
        " • " +
        inter.conversations +
        " conv" +
        blockedTag;
      select.appendChild(opt);
    });
    if (prev && sorted.some(function (c) { return c.id === prev; })) {
      select.value = prev;
    } else if (sorted.length) {
      state.selectedCallerId = sorted[0].id;
      select.value = state.selectedCallerId;
    } else {
      state.selectedCallerId = "";
    }
  }

  function createStarSvg(filled) {
    var ns = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("fill", filled ? "currentColor" : "none");
    svg.setAttribute("stroke", "currentColor");
    svg.setAttribute("stroke-width", "1.9");
    var poly = document.createElementNS(ns, "polygon");
    poly.setAttribute("points", "12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2");
    svg.appendChild(poly);
    return svg;
  }

  async function toggleStarVoicemail(id) {
    var target = state.messages.find(function (m) {
      return m.id === id;
    });
    if (!target) return;
    target.starred = !target.starred;
    await Storage.saveMessage(target);
    Storage.syncStarredIds(state.messages);
    renderAll();
    showToast(target.starred ? "Added to Favorites" : "Removed from Favorites");
  }

  function createVoicemailCard(msg, scope) {
    var isExpanded = state.expandedMessageId === msg.id;
    var isPlaying = state.playingMessageId === msg.id && !audioPlayer.paused;
    var sentCount = getCallerSentCount(msg.callerId);

    var card = document.createElement("article");
    card.className = "vm-card" + (isExpanded ? " expanded" : "");
    card.setAttribute("role", "listitem");
    card.setAttribute("data-vm-card-id", msg.id);

    var top = document.createElement("div");
    top.className = "vm-card-top";
    top.addEventListener("click", function () {
      toggleExpandVoicemail(msg.id);
    });

    var dot = document.createElement("span");
    dot.className = "unread-dot" + (msg.read ? " read" : "");

    var starBtn = document.createElement("button");
    starBtn.type = "button";
    starBtn.className = "star-btn" + (msg.starred ? " starred" : "");
    starBtn.setAttribute("aria-label", msg.starred ? "Unstar voicemail" : "Star voicemail");
    starBtn.title = msg.starred ? "Remove from Favorites" : "Add to Favorites";
    starBtn.appendChild(createStarSvg(Boolean(msg.starred)));
    starBtn.addEventListener("click", function (e) {
      e.stopPropagation();
      toggleStarVoicemail(msg.id);
    });

    var mainInfo = document.createElement("div");
    mainInfo.className = "vm-main-info";

    var nameRow = document.createElement("div");
    nameRow.className = "vm-name-row";

    var nameEl = document.createElement("span");
    nameEl.className = "vm-caller";
    nameEl.textContent = msg.callerName;

    var badgeMini = document.createElement("span");
    badgeMini.className = "vm-badge-mini";
    badgeMini.textContent = sentCount + "/" + Storage.MAX_MESSAGES_PER_USER + " sent";

    nameRow.appendChild(nameEl);
    nameRow.appendChild(badgeMini);

    var subEl = document.createElement("div");
    subEl.className = "vm-sub";
    subEl.textContent = msg.callerPhone + (msg.sourceType === "simulated" ? " • Sim Voice" : "");

    mainInfo.appendChild(nameRow);
    mainInfo.appendChild(subEl);

    var metaRight = document.createElement("div");
    metaRight.className = "vm-meta-right";

    var timeEl = document.createElement("div");
    timeEl.className = "vm-time";
    timeEl.textContent = formatTimestamp(msg.createdAt);

    var durEl = document.createElement("div");
    durEl.className = "vm-dur";
    durEl.textContent = formatDuration(msg.durationSec);

    metaRight.appendChild(timeEl);
    metaRight.appendChild(durEl);

    top.appendChild(dot);
    top.appendChild(starBtn);
    top.appendChild(mainInfo);
    top.appendChild(metaRight);
    card.appendChild(top);

    if (isExpanded) {
      var player = document.createElement("div");
      player.className = "vm-player";

      var transcript = document.createElement("div");
      transcript.className = "vm-transcript";
      transcript.textContent =
        msg.transcript && msg.transcript.trim()
          ? '“' + msg.transcript.trim() + '”'
          : "Voice Message (" + formatDuration(msg.durationSec) + ") • Caller-only recording";
      player.appendChild(transcript);

      var wave = document.createElement("div");
      wave.className = "vm-wave-bars";
      var peaks = Array.isArray(msg.peaks) && msg.peaks.length ? msg.peaks : new Array(32).fill(0.35);
      var effectiveDur = (audioPlayer.duration && isFinite(audioPlayer.duration))
        ? audioPlayer.duration
        : Math.max(1, msg.durationSec || 1);
      var progressRatio = 0;
      if (state.playingMessageId === msg.id) {
        progressRatio = Math.min(1, audioPlayer.currentTime / effectiveDur);
      }
      peaks.forEach(function (pk, idx) {
        var bar = document.createElement("span");
        bar.className = "vm-wave-bar" + (idx / peaks.length < progressRatio ? " played" : "");
        bar.style.height = Math.round(Math.max(4, pk * 26)) + "px";
        wave.appendChild(bar);
      });
      player.appendChild(wave);

      var scrubberRow = document.createElement("div");
      scrubberRow.className = "vm-scrubber-row";

      var curLabel = document.createElement("span");
      curLabel.className = "vm-time-label";
      curLabel.setAttribute("data-vm-cur-time", msg.id);
      curLabel.id = "curTime-" + scope + "-" + msg.id;
      curLabel.textContent =
        state.playingMessageId === msg.id ? formatDuration(audioPlayer.currentTime) : "00:00";

      var scrubber = document.createElement("input");
      scrubber.type = "range";
      scrubber.min = "0";
      scrubber.max = "100";
      scrubber.value = String(Math.round(progressRatio * 100));
      scrubber.className = "vm-scrubber";
      scrubber.setAttribute("aria-label", "Seek voice message");
      scrubber.addEventListener("input", function () {
        if (state.playingMessageId !== msg.id) {
          playVoicemail(msg.id, true);
        }
        var dur = (audioPlayer.duration && isFinite(audioPlayer.duration))
          ? audioPlayer.duration
          : Math.max(1, msg.durationSec || 1);
        audioPlayer.currentTime = (Number(scrubber.value) / 100) * dur;
      });

      var totLabel = document.createElement("span");
      totLabel.className = "vm-time-label";
      totLabel.textContent = formatDuration(msg.durationSec);

      scrubberRow.appendChild(curLabel);
      scrubberRow.appendChild(scrubber);
      scrubberRow.appendChild(totLabel);
      player.appendChild(scrubberRow);

      var ctrls = document.createElement("div");
      ctrls.className = "vm-player-controls";

      var leftCtrls = document.createElement("div");
      leftCtrls.className = "vm-ctrl-left";

      var playBtn = document.createElement("button");
      playBtn.type = "button";
      playBtn.className = "play-pill-btn";
      playBtn.textContent = isPlaying ? "❚❚" : "▶";
      playBtn.setAttribute("aria-label", isPlaying ? "Pause voicemail" : "Play voicemail");
      playBtn.addEventListener("click", function () {
        playVoicemail(msg.id);
      });

      var speedBtn = document.createElement("button");
      speedBtn.type = "button";
      speedBtn.className = "speed-btn";
      speedBtn.textContent = state.playbackRate + "x";
      speedBtn.addEventListener("click", function () {
        var next = state.playbackRate === 1 ? 1.5 : state.playbackRate === 1.5 ? 2 : 1;
        state.playbackRate = next;
        audioPlayer.playbackRate = next;
        renderAll();
      });

      leftCtrls.appendChild(playBtn);
      leftCtrls.appendChild(speedBtn);

      var rightCtrls = document.createElement("div");
      rightCtrls.className = "vm-ctrl-left";

      var exportBtn = document.createElement("button");
      exportBtn.type = "button";
      exportBtn.className = "icon-action-btn export-btn";
      exportBtn.textContent = "Move / Save";
      exportBtn.addEventListener("click", function () {
        openExportModal(msg.id);
      });

      var callBackBtn = document.createElement("button");
      callBackBtn.type = "button";
      callBackBtn.className = "icon-action-btn callback";
      callBackBtn.textContent = "Call Back";
      callBackBtn.addEventListener("click", function () {
        closeContactDetail();
        startOutgoingCall({ id: msg.callerId, name: msg.callerName, phone: msg.callerPhone });
      });

      var delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "icon-action-btn delete";
      delBtn.textContent = "Delete";
      delBtn.addEventListener("click", function () {
        deleteVoicemail(msg.id);
      });

      rightCtrls.appendChild(exportBtn);
      rightCtrls.appendChild(callBackBtn);
      rightCtrls.appendChild(delBtn);

      ctrls.appendChild(leftCtrls);
      ctrls.appendChild(rightCtrls);
      player.appendChild(ctrls);
      card.appendChild(player);
    }

    return card;
  }

  function renderContacts() {
    var list = els.contactsList;
    list.innerHTML = "";

    var query = (state.contactSearchQuery || "").trim().toLowerCase();
    var filtered = sortContactsList(state.meta.contacts).filter(function (c) {
      if (!query) return true;
      return (
        c.name.toLowerCase().indexOf(query) !== -1 ||
        c.phone.toLowerCase().indexOf(query) !== -1 ||
        (c.label && c.label.toLowerCase().indexOf(query) !== -1)
      );
    });

    els.contactsEmpty.classList.toggle("hidden", filtered.length > 0);

    filtered.forEach(function (c) {
      var contactMsgs = getContactVoicemails(c.id);
      var vmCount = contactMsgs.length;
      var interaction = Storage.getInteraction(state.meta.interactions, c.id);

      var row = document.createElement("div");
      row.className = "list-row clickable";
      row.setAttribute("role", "listitem");
      row.addEventListener("click", function () {
        openContactDetail(c.id);
      });

      var left = document.createElement("div");
      left.className = "row-left";

      var avatar = document.createElement("div");
      avatar.className = "avatar-sm";
      avatar.textContent = Storage.getInitials(c.name);

      var info = document.createElement("div");
      info.style.minWidth = "0";

      var title = document.createElement("div");
      title.className = "row-title";
      title.textContent = c.name;

      var sub = document.createElement("div");
      sub.className = "row-sub";
      sub.textContent = c.phone + " • " + (c.label || "Personal");

      var badgesRow = document.createElement("div");
      badgesRow.className = "contact-meta-badges";

      var activeBadge = document.createElement("span");
      activeBadge.className = getActiveBadgeClass(interaction);
      activeBadge.textContent = Storage.formatActiveStatus(interaction);
      badgesRow.appendChild(activeBadge);

      if (vmCount > 0) {
        var vmTag = document.createElement("span");
        vmTag.className = "quota-tag";
        vmTag.textContent = vmCount + (vmCount === 1 ? " voicemail" : " voicemails");
        badgesRow.appendChild(vmTag);
      }

      info.appendChild(title);
      info.appendChild(sub);
      info.appendChild(badgesRow);
      left.appendChild(avatar);
      left.appendChild(info);

      var right = document.createElement("div");
      right.className = "row-right";

      var callBtn = document.createElement("button");
      callBtn.type = "button";
      callBtn.className = "call-chip-btn";
      callBtn.textContent = "Call";
      callBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        requestNotificationPermissionOnGesture();
        state.selectedCallerId = c.id;
        renderAll();
        startOutgoingCall(c);
      });

      right.appendChild(callBtn);

      row.appendChild(left);
      row.appendChild(right);
      list.appendChild(row);
    });
  }

  function getCallTypeMeta(callType) {
    switch (callType) {
      case "outgoing":
        return { cls: "outgoing", label: "↗ Outgoing" };
      case "answered":
        return { cls: "answered", label: "↙ Incoming (Answered)" };
      case "voicemail":
        return { cls: "voicemail", label: "🎙️ Voicemail Left" };
      case "blocked_spam":
        return { cls: "blocked", label: "🛡️ Blocked (Spam)" };
      case "blocked_unwanted":
        return { cls: "blocked", label: "🚫 Rejected (Unwanted)" };
      default:
        return { cls: "missed", label: "↙ Missed" };
    }
  }

  function renderRecents() {
    var list = els.recentsList;
    if (!list) return;
    list.innerHTML = "";

    var allHistory = state.meta.callHistory || [];
    var filter = state.recentsFilter || "all";
    var filtered = allHistory.filter(function (entry) {
      if (filter === "all") return true;
      if (filter === "missed") return entry.callType === "missed";
      if (filter === "voicemail") return entry.callType === "voicemail";
      return true;
    });

    if (els.recentsFilterBar) {
      els.recentsFilterBar.querySelectorAll(".filter-pill").forEach(function (pill) {
        var isActive = pill.getAttribute("data-filter") === filter;
        pill.classList.toggle("active", isActive);
        pill.setAttribute("aria-selected", isActive ? "true" : "false");
      });
    }

    var isEmpty = filtered.length === 0;
    els.recentsEmpty.classList.toggle("hidden", !isEmpty);
    if (isEmpty) {
      els.recentsEmptyTitle.textContent =
        filter === "all" ? "No Call History Yet" : "No Matching Calls";
      els.recentsEmptyDesc.textContent =
        filter === "all"
          ? "Incoming, outgoing, missed, voicemail, and blocked calls will appear here."
          : "No calls recorded under this filter yet.";
    }

    filtered.forEach(function (entry) {
      var savedContact = findContactByNumber(entry.callerId || entry.callerPhone);
      var displayName = savedContact ? savedContact.name : (entry.callerName || entry.callerPhone);
      var displayPhone = savedContact ? savedContact.phone : entry.callerPhone;
      var meta = getCallTypeMeta(entry.callType);

      var hasVoicemail = Boolean(
        entry.voicemailId &&
          state.messages.some(function (m) {
            return m.id === entry.voicemailId;
          })
      );

      var row = document.createElement("div");
      row.className = "list-row clickable";
      row.setAttribute("role", "listitem");
      row.addEventListener("click", function () {
        if (savedContact) {
          openContactDetail(savedContact.id);
        } else {
          openContactFormModal({
            id: "",
            name: entry.callerName && entry.callerName !== entry.callerPhone ? entry.callerName : "",
            phone: displayPhone,
            email: "",
            label: "Personal",
            notes: ""
          });
        }
      });

      var left = document.createElement("div");
      left.className = "row-left";

      var avatar = document.createElement("div");
      avatar.className = "avatar-sm";
      avatar.textContent = Storage.getInitials(displayName);

      var info = document.createElement("div");
      info.style.minWidth = "0";

      var title = document.createElement("div");
      title.className = "row-title" + (entry.callType === "missed" || entry.callType === "blocked_spam" || entry.callType === "blocked_unwanted" ? " missed" : "");
      title.textContent = displayName;

      var sub = document.createElement("div");
      sub.className = "row-sub";
      var durPart = typeof entry.durationSec === "number" && entry.durationSec > 0
        ? " • " + formatDuration(entry.durationSec)
        : "";
      sub.textContent = formatCallHistoryTime(entry.timestamp) + durPart;

      var badgeWrap = document.createElement("div");
      badgeWrap.className = "contact-meta-badges";
      var badgeEl = document.createElement("span");
      badgeEl.className = "call-type-badge " + meta.cls;
      badgeEl.textContent = meta.label;
      badgeWrap.appendChild(badgeEl);

      if (!savedContact) {
        var unsavedTag = document.createElement("span");
        unsavedTag.className = "vm-badge-mini";
        unsavedTag.textContent = "Tap to Save";
        badgeWrap.appendChild(unsavedTag);
      }

      info.appendChild(title);
      info.appendChild(sub);
      info.appendChild(badgeWrap);
      left.appendChild(avatar);
      left.appendChild(info);

      var right = document.createElement("div");
      right.className = "recents-row-actions";

      if (hasVoicemail) {
        var playVmBtn = document.createElement("button");
        playVmBtn.type = "button";
        playVmBtn.className = "play-vm-chip";
        playVmBtn.textContent = "▶ Play";
        playVmBtn.title = "Play recorded voicemail";
        playVmBtn.addEventListener("click", function (e) {
          e.stopPropagation();
          openVoicemailFromNotification(entry.voicemailId);
        });
        right.appendChild(playVmBtn);
      }

      var callBtn = document.createElement("button");
      callBtn.type = "button";
      callBtn.className = "call-chip-btn";
      callBtn.textContent = "Call";
      callBtn.addEventListener("click", function (e) {
        e.stopPropagation();
        requestNotificationPermissionOnGesture();
        startOutgoingCall(
          savedContact || { id: entry.callerId, name: displayName, phone: displayPhone }
        );
      });
      right.appendChild(callBtn);

      row.appendChild(left);
      row.appendChild(right);
      list.appendChild(row);
    });
  }

  function renderVoicemails() {
    var list = els.voicemailList;
    list.innerHTML = "";
    var hasMessages = state.messages.length > 0;
    els.voicemailEmpty.classList.toggle("hidden", hasMessages);

    state.messages.forEach(function (msg) {
      list.appendChild(createVoicemailCard(msg, "inbox"));
    });
  }

  function renderFavorites() {
    var list = els.favoritesList;
    list.innerHTML = "";
    var starred = state.messages.filter(function (m) {
      return Boolean(m.starred);
    });
    els.favoritesEmpty.classList.toggle("hidden", starred.length > 0);
    starred.forEach(function (msg) {
      list.appendChild(createVoicemailCard(msg, "fav"));
    });
  }

  function renderBlockedTab() {
    var blockedList = state.meta.blockedList || [];
    var unwanted = state.meta.unwantedList || [];
    var logs = state.meta.blockedLogs || [];

    if (els.blockedSectionCountPill) {
      els.blockedSectionCountPill.textContent = blockedList.length + " blocked • " + logs.length + " log";
    }
    if (els.unwantedSectionCountPill) {
      els.unwantedSectionCountPill.textContent = unwanted.length + " unwanted";
    }

    // 1. Blocked Contacts List
    els.blockedContactsCountLabel.textContent =
      blockedList.length + (blockedList.length === 1 ? " number" : " numbers");
    els.blockedContactsList.innerHTML = "";
    els.blockedContactsEmpty.classList.toggle("hidden", blockedList.length > 0);

    blockedList.forEach(function (item) {
      var row = document.createElement("div");
      row.className = "list-row";
      row.setAttribute("role", "listitem");

      var left = document.createElement("div");
      left.className = "row-left";

      var avatar = document.createElement("div");
      avatar.className = "avatar-sm";
      avatar.textContent = Storage.getInitials(item.name || item.phone);

      var info = document.createElement("div");
      var title = document.createElement("div");
      title.className = "row-title";
      title.textContent = item.name || item.phone;

      var sub = document.createElement("div");
      sub.className = "row-sub";
      sub.textContent = item.phone + " • Full block (silently dropped)";

      info.appendChild(title);
      info.appendChild(sub);
      left.appendChild(avatar);
      left.appendChild(info);

      var right = document.createElement("div");
      right.className = "row-right";
      var unblockBtn = document.createElement("button");
      unblockBtn.type = "button";
      unblockBtn.className = "call-chip-btn";
      unblockBtn.textContent = "Unblock";
      unblockBtn.addEventListener("click", function () {
        unblockBlockedNumber(item.id, item);
      });
      right.appendChild(unblockBtn);

      row.appendChild(left);
      row.appendChild(right);
      els.blockedContactsList.appendChild(row);
    });

    // 2. Unwanted List
    els.unwantedCountLabel.textContent =
      unwanted.length + (unwanted.length === 1 ? " number" : " numbers");
    els.unwantedList.innerHTML = "";
    els.unwantedEmpty.classList.toggle("hidden", unwanted.length > 0);

    unwanted.forEach(function (item) {
      var row = document.createElement("div");
      row.className = "list-row";
      row.setAttribute("role", "listitem");

      var left = document.createElement("div");
      left.className = "row-left";

      var avatar = document.createElement("div");
      avatar.className = "avatar-sm";
      avatar.textContent = Storage.getInitials(item.name || item.phone);

      var info = document.createElement("div");
      var title = document.createElement("div");
      title.className = "row-title";
      title.textContent = item.name || item.phone;

      var sub = document.createElement("div");
      sub.className = "row-sub";
      sub.textContent = item.phone + " • Busy announcement → Missed Call";

      info.appendChild(title);
      info.appendChild(sub);
      left.appendChild(avatar);
      left.appendChild(info);

      var right = document.createElement("div");
      right.className = "row-right";
      var restoreBtn = document.createElement("button");
      restoreBtn.type = "button";
      restoreBtn.className = "call-chip-btn";
      restoreBtn.textContent = "Remove";
      restoreBtn.addEventListener("click", function () {
        removeUnwantedNumber(item.id, item);
      });
      right.appendChild(restoreBtn);

      row.appendChild(left);
      row.appendChild(right);
      els.unwantedList.appendChild(row);
    });

    var logs = state.meta.blockedLogs || [];
    els.blockedLogsCountLabel.textContent =
      logs.length + (logs.length === 1 ? " event" : " events");
    els.blockedLogsList.innerHTML = "";
    els.blockedLogsEmpty.classList.toggle("hidden", logs.length > 0);

    logs.forEach(function (log) {
      var row = document.createElement("div");
      row.className = "list-row";
      row.setAttribute("role", "listitem");

      var left = document.createElement("div");
      left.className = "row-left";

      var avatar = document.createElement("div");
      avatar.className = "avatar-sm";
      avatar.textContent = log.type === "spam" ? "!" : "✕";

      var info = document.createElement("div");
      var titleRow = document.createElement("div");
      titleRow.className = "vm-name-row";

      var title = document.createElement("span");
      title.className = "row-title missed";
      title.textContent = log.callerName || log.callerPhone;

      var badge = document.createElement("span");
      badge.className = log.type === "unwanted" ? "unwanted-badge" : "spam-badge";
      badge.textContent = log.badge || (log.type === "spam" ? "Spam Detected" : log.type === "blocked" ? "Blocked Contact" : "Unwanted List");

      titleRow.appendChild(title);
      titleRow.appendChild(badge);

      var sub = document.createElement("div");
      sub.className = "row-sub";
      sub.textContent = log.callerPhone + " • " + (log.reason || "Automatically rejected");

      info.appendChild(titleRow);
      info.appendChild(sub);
      left.appendChild(avatar);
      left.appendChild(info);

      var right = document.createElement("div");
      right.className = "row-right";
      var timeEl = document.createElement("span");
      timeEl.className = "vm-time";
      timeEl.textContent = formatTimestamp(log.timestamp);
      right.appendChild(timeEl);

      row.appendChild(left);
      row.appendChild(right);
      els.blockedLogsList.appendChild(row);
    });
  }

  function openContactDetail(contactId) {
    state.activeContactId = contactId;
    renderContactDetail();
    els.contactDetailSheet.classList.remove("hidden");
  }

  function closeContactDetail() {
    state.activeContactId = null;
    if (els.contactDetailSheet) {
      els.contactDetailSheet.classList.add("hidden");
    }
  }

  function renderContactDetail() {
    if (!state.activeContactId) return;
    var contact = (state.meta.contacts || []).find(function (c) {
      return c.id === state.activeContactId;
    });
    if (!contact) {
      closeContactDetail();
      return;
    }

    var contactMsgs = getContactVoicemails(contact.id);
    var interaction = Storage.getInteraction(state.meta.interactions, contact.id);
    var sent = getCallerSentCount(contact.id);
    var isBlocked = Storage.isBlockedCaller(state.meta.blockedList, contact.id);
    var isUnwanted = Storage.isUnwantedCaller(state.meta.unwantedList, contact.id);

    els.contactDetailAvatar.textContent = Storage.getInitials(contact.name);
    els.contactDetailName.textContent = contact.name;
    els.contactDetailLabelBadge.textContent = contact.label || "Personal";
    els.contactDetailPhone.textContent = contact.phone;

    if (contact.email) {
      els.contactDetailEmail.textContent = contact.email;
      els.contactDetailEmail.classList.remove("hidden");
    } else {
      els.contactDetailEmail.classList.add("hidden");
    }

    if (contact.notes) {
      els.contactDetailNotes.textContent = contact.notes;
      els.contactDetailNotes.classList.remove("hidden");
    } else {
      els.contactDetailNotes.classList.add("hidden");
    }

    els.contactDetailActiveBadge.className = getActiveBadgeClass(interaction);
    els.contactDetailActiveBadge.textContent = Storage.formatActiveStatus(interaction);

    els.contactDetailCountBadge.textContent =
      contactMsgs.length === 0
        ? "No voicemails"
        : contactMsgs.length + (contactMsgs.length === 1 ? " voicemail" : " voicemails");
    els.contactDetailCountBadge.className =
      "quota-tag" + (contactMsgs.length === 0 ? " empty-tag" : "");

    if (isBlocked) {
      els.contactDetailStatusBadge.className = "spam-badge";
      els.contactDetailStatusBadge.textContent = "Blocked";
    } else if (isUnwanted) {
      els.contactDetailStatusBadge.className = "unwanted-badge";
      els.contactDetailStatusBadge.textContent = "Unwanted";
    } else {
      els.contactDetailStatusBadge.className = "hidden";
      els.contactDetailStatusBadge.textContent = "";
    }

    els.contactDetailStats.textContent =
      interaction.answered +
      " answered • " +
      interaction.missed +
      " missed • " +
      sent +
      "/" +
      Storage.MAX_MESSAGES_PER_USER +
      " voicemails sent";

    els.contactDetailUnwantedBtn.textContent = isUnwanted ? "✓ Remove from Unwanted" : "🔕 Add to Unwanted";
    els.contactDetailBlockBtn.textContent = isBlocked ? "✓ Unblock" : "🚫 Block Contact";

    els.contactDetailCallBtn.onclick = function () {
      requestNotificationPermissionOnGesture();
      closeContactDetail();
      state.selectedCallerId = contact.id;
      renderAll();
      startOutgoingCall(contact);
    };

    els.contactDetailEditBtn.onclick = function () {
      openContactFormModal(contact);
    };

    els.contactDetailUnwantedBtn.onclick = function () {
      if (isUnwanted) {
        removeUnwantedNumber(contact.id, contact);
      } else {
        addNumberToUnwanted(contact.name, contact.phone);
      }
    };

    els.contactDetailBlockBtn.onclick = function () {
      if (isBlocked) {
        unblockBlockedNumber(contact.id, contact);
      } else {
        addNumberToBlocked(contact.name, contact.phone);
      }
    };

    els.contactDetailDeleteBtn.onclick = function () {
      openConfirmDeleteModal(contact);
    };

    els.contactDetailList.innerHTML = "";
    els.contactDetailEmpty.classList.toggle("hidden", contactMsgs.length > 0);
    contactMsgs.forEach(function (msg) {
      els.contactDetailList.appendChild(createVoicemailCard(msg, "contact"));
    });
  }

  function openContactFormModal(contactToEdit) {
    var isEditing = Boolean(contactToEdit && contactToEdit.id);
    state.editingContactId = isEditing ? contactToEdit.id : null;
    els.contactFormTitle.textContent = isEditing ? "Edit Contact" : "New Contact";
    els.contactFormSubmitBtn.textContent = isEditing ? "Save Changes" : "Save Contact";
    els.contactFormName.value = contactToEdit ? (contactToEdit.name || "") : "";
    els.contactFormPhone.value = contactToEdit ? (contactToEdit.phone || "") : "";
    els.contactFormEmail.value = contactToEdit ? (contactToEdit.email || "") : "";
    els.contactFormLabel.value = contactToEdit ? (contactToEdit.label || "Personal") : "Personal";
    els.contactFormNotes.value = contactToEdit ? (contactToEdit.notes || "") : "";
    els.contactFormModal.classList.remove("hidden");
    els.contactFormName.focus();
  }

  function closeContactFormModal() {
    state.editingContactId = null;
    if (els.contactFormModal) {
      els.contactFormModal.classList.add("hidden");
    }
  }

  function openConfirmDeleteModal(contact) {
    state.pendingDeleteContactId = contact.id;
    els.confirmDeleteText.textContent =
      "Delete \"" +
      contact.name +
      "\" (" +
      contact.phone +
      ")? Existing voicemails left by this caller will be kept in Voicemails.";
    els.confirmDeleteModal.classList.remove("hidden");
  }

  function closeConfirmDeleteModal() {
    state.pendingDeleteContactId = null;
    if (els.confirmDeleteModal) {
      els.confirmDeleteModal.classList.add("hidden");
    }
  }

  function openConfirmClearHistoryModal() {
    if (!(state.meta.callHistory && state.meta.callHistory.length)) {
      showToast("Call history is already empty.");
      return;
    }
    els.confirmClearHistoryModal.classList.remove("hidden");
  }

  function closeConfirmClearHistoryModal() {
    if (els.confirmClearHistoryModal) {
      els.confirmClearHistoryModal.classList.add("hidden");
    }
  }

  async function addNumberToBlocked(name, phone) {
    var norm = Storage.normalizeCallerId(phone);
    if (Storage.isBlockedCaller(state.meta.blockedList, norm)) {
      showToast("This contact is already Blocked.");
      return;
    }
    if (!state.meta.blockedList) state.meta.blockedList = [];
    // Keep Blocked and Unwanted mutually exclusive
    state.meta.unwantedList = (state.meta.unwantedList || []).filter(function (u) {
      return Storage.normalizeCallerId(u.id || u.phone) !== norm;
    });
    state.meta.blockedList.unshift({
      id: norm,
      name: String(name || "").trim() || phone,
      phone: phone,
      addedAt: Date.now()
    });
    await Storage.saveMeta(state.meta);
    renderAll();
    showToast("Blocked " + (name || phone) + " (Full Block)");
  }

  async function unblockBlockedNumber(id, itemMeta) {
    var norm = Storage.normalizeCallerId(id);
    state.meta.blockedList = (state.meta.blockedList || []).filter(function (b) {
      return Storage.normalizeCallerId(b.id || b.phone) !== norm;
    });
    if (!findContactByNumber(norm) && itemMeta && (itemMeta.phone || itemMeta.name)) {
      var restored = Storage.sanitizeContact({
        id: norm,
        name: itemMeta.name || itemMeta.phone,
        phone: itemMeta.phone || itemMeta.name,
        label: "Personal"
      });
      state.meta.contacts.unshift(restored);
    }
    await Storage.saveMeta(state.meta);
    renderAll();
    showToast("Unblocked " + ((itemMeta && (itemMeta.name || itemMeta.phone)) || norm));
  }

  async function addNumberToUnwanted(name, phone) {
    var norm = Storage.normalizeCallerId(phone);
    if (Storage.isUnwantedCaller(state.meta.unwantedList, norm)) {
      showToast("This number is already on your Unwanted List.");
      return;
    }
    // Keep Blocked and Unwanted mutually exclusive
    state.meta.blockedList = (state.meta.blockedList || []).filter(function (b) {
      return Storage.normalizeCallerId(b.id || b.phone) !== norm;
    });
    state.meta.unwantedList.unshift({
      id: norm,
      name: String(name || "").trim() || phone,
      phone: phone,
      addedAt: Date.now()
    });
    await Storage.saveMeta(state.meta);
    renderAll();
    showToast("Added " + (name || phone) + " to Unwanted List");
  }

  async function removeUnwantedNumber(id, itemMeta) {
    var norm = Storage.normalizeCallerId(id);
    state.meta.unwantedList = (state.meta.unwantedList || []).filter(function (u) {
      return Storage.normalizeCallerId(u.id || u.phone) !== norm;
    });
    if (!findContactByNumber(norm) && itemMeta && (itemMeta.phone || itemMeta.name)) {
      var restored = Storage.sanitizeContact({
        id: norm,
        name: itemMeta.name || itemMeta.phone,
        phone: itemMeta.phone || itemMeta.name,
        label: "Personal"
      });
      state.meta.contacts.unshift(restored);
    }
    await Storage.saveMeta(state.meta);
    renderAll();
    showToast("Removed " + ((itemMeta && (itemMeta.name || itemMeta.phone)) || norm) + " from Unwanted List.");
  }

  function renderSettings() {
    var s = state.meta.settings;
    els.ringTimeoutSelect.value = String(s.ringTimeoutSec);
    els.maxRecordSelect.value = String(s.maxRecordSec);
    els.audioSourceSelect.value = s.audioSource;
    els.speakGreetingToggle.checked = Boolean(s.speakGreeting);
    els.autoBlockSpamToggle.checked = s.autoBlockSpam !== false;
    els.greetingInput.value = s.greetingText;
    if (els.themeSelect) {
      els.themeSelect.value = s.theme || Storage.getSavedTheme();
    }
    updateNotificationStatusUi();
  }

  function renderAll() {
    renderQuotas();
    renderSimulatorSelect();
    renderContacts();
    renderRecents();
    renderVoicemails();
    renderFavorites();
    renderBlockedTab();
    if (state.activeContactId) {
      renderContactDetail();
    }
  }

  async function markMessageRead(id) {
    var target = state.messages.find(function (m) {
      return m.id === id;
    });
    if (target && !target.read) {
      target.read = true;
      await Storage.saveMessage(target);
      renderQuotas();
    }
  }

  function toggleExpandVoicemail(id) {
    if (state.expandedMessageId === id) {
      state.expandedMessageId = null;
      if (state.playingMessageId === id) {
        audioPlayer.pause();
      }
    } else {
      state.expandedMessageId = id;
      markMessageRead(id);
    }
    renderAll();
  }

  function playVoicemail(id, forceStart) {
    var msg = state.messages.find(function (m) {
      return m.id === id;
    });
    if (!msg) return;
    AudioEngine.unlockAudioAndSpeech();
    markMessageRead(id);

    if (state.playingMessageId === id && !forceStart) {
      if (audioPlayer.paused) {
        audioPlayer.volume = 1.0;
        audioPlayer.play().catch(function () {
          showToast("Tap play again to listen to voice message.");
        });
      } else {
        audioPlayer.pause();
      }
      renderAll();
      return;
    }

    var url = getMessageAudioUrl(msg);
    if (!url) {
      showToast("Audio clip unavailable for this message.");
      return;
    }
    state.playingMessageId = id;
    audioPlayer.pause();
    audioPlayer.src = url;
    audioPlayer.volume = 1.0;
    audioPlayer.muted = false;
    audioPlayer.playbackRate = state.playbackRate;
    audioPlayer.load();
    audioPlayer.play().catch(function () {
      showToast("Tap play again to allow audio playback.");
    });
    renderAll();
  }

  function getFileExtensionFromMime(mime) {
    var m = String(mime || "").toLowerCase();
    if (m.indexOf("mp4") !== -1 || m.indexOf("m4a") !== -1) return "m4a";
    if (m.indexOf("ogg") !== -1) return "ogg";
    if (m.indexOf("wav") !== -1) return "wav";
    return "webm";
  }

  function buildExportFilename(msg) {
    var safeCaller = String(msg.callerName || "Caller")
      .trim()
      .replace(/[^a-zA-Z0-9_-]+/g, "_")
      .replace(/^_+|_+$/g, "") || "Caller";
    var d = new Date(msg.createdAt || Date.now());
    var dateStr =
      d.getFullYear() +
      "-" +
      String(d.getMonth() + 1).padStart(2, "0") +
      "-" +
      String(d.getDate()).padStart(2, "0") +
      "_" +
      String(d.getHours()).padStart(2, "0") +
      "-" +
      String(d.getMinutes()).padStart(2, "0");
    var ext = getFileExtensionFromMime(msg.blob && msg.blob.type);
    return "voicemail_" + safeCaller + "_" + dateStr + "." + ext;
  }

  function downloadBlobFile(blob, filename) {
    var url = URL.createObjectURL(blob);
    var link = document.createElement("a");
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    global.setTimeout(function () {
      URL.revokeObjectURL(url);
    }, 2500);
  }

  function openExportModal(msgId) {
    var msg = state.messages.find(function (m) {
      return m.id === msgId;
    });
    if (!msg || !msg.blob) {
      showToast("Audio file is unavailable for this message.");
      return;
    }
    state.exportMessageId = msgId;
    var filename = buildExportFilename(msg);
    els.exportMetaSummary.textContent = msg.callerName + " • " + formatDuration(msg.durationSec) + " • " + filename;
    els.exportHelperTip.classList.add("hidden");
    els.exportHelperTip.textContent = "";
    els.exportModalOverlay.classList.remove("hidden");
  }

  function closeExportModal() {
    state.exportMessageId = null;
    if (els.exportModalOverlay) {
      els.exportModalOverlay.classList.add("hidden");
    }
  }

  function showExportTip(text) {
    els.exportHelperTip.textContent = text;
    els.exportHelperTip.classList.remove("hidden");
  }

  async function tryWebShareAudio(msg, filename, titleText) {
    if (!global.navigator || typeof global.navigator.share !== "function" || typeof global.File === "undefined") {
      return { status: "unsupported" };
    }
    var fileType = (msg.blob && msg.blob.type) || "audio/webm";
    var file = new global.File([msg.blob], filename, { type: fileType });
    if (global.navigator.canShare && !global.navigator.canShare({ files: [file] })) {
      return { status: "unsupported" };
    }
    try {
      await global.navigator.share({
        files: [file],
        title: titleText,
        text: "Voice message from " + msg.callerName + " (" + formatDuration(msg.durationSec) + ")"
      });
      return { status: "shared" };
    } catch (err) {
      if (err && err.name === "AbortError") {
        return { status: "aborted" };
      }
      return { status: "unsupported" };
    }
  }

  async function handleExportSaveToFiles() {
    var msg = state.messages.find(function (m) {
      return m.id === state.exportMessageId;
    });
    if (!msg || !msg.blob) return;
    var filename = buildExportFilename(msg);
    downloadBlobFile(msg.blob, filename);
    showExportTip("Saved \"" + filename + "\" directly to your device Downloads / Files folder.");
    showToast("Saved " + filename);
  }

  async function handleExportToDrive() {
    var msg = state.messages.find(function (m) {
      return m.id === state.exportMessageId;
    });
    if (!msg || !msg.blob) return;
    var filename = buildExportFilename(msg);
    var res = await tryWebShareAudio(msg, filename, "Save Voicemail to Google Drive");
    if (res.status === "shared") {
      showToast("Shared voicemail to Google Drive.");
      closeExportModal();
      return;
    }
    if (res.status === "aborted") return;

    downloadBlobFile(msg.blob, filename);
    global.open("https://drive.google.com/drive/my-drive", "_blank", "noopener,noreferrer");
    showExportTip(
      "Downloaded \"" +
        filename +
        "\" and opened Google Drive in a new tab. Click '+ New → File upload' (or drag the downloaded file) to save it to Drive."
    );
  }

  async function handleExportToRecorderApp() {
    var msg = state.messages.find(function (m) {
      return m.id === state.exportMessageId;
    });
    if (!msg || !msg.blob) return;
    var filename = buildExportFilename(msg);
    var res = await tryWebShareAudio(msg, filename, "Open Voicemail in Recorder / Audio App");
    if (res.status === "shared") {
      showToast("Sent voicemail to selected audio app.");
      closeExportModal();
      return;
    }
    if (res.status === "aborted") return;

    downloadBlobFile(msg.blob, filename);
    showExportTip(
      "Desktop browsers restrict direct app handoff. Downloaded \"" +
        filename +
        "\" — double-click it in your Downloads folder to open it in your default Recorder / Media Player app."
    );
  }

  async function deleteVoicemail(id) {
    if (state.playingMessageId === id) {
      audioPlayer.pause();
      audioPlayer.removeAttribute("src");
      state.playingMessageId = null;
    }
    if (state.expandedMessageId === id) {
      state.expandedMessageId = null;
    }
    revokeMessageUrl(id);
    state.messages = state.messages.filter(function (m) {
      return m.id !== id;
    });
    await Storage.deleteMessage(id);
    Storage.syncStarredIds(state.messages);
    renderAll();
    showToast("Voicemail deleted (" + state.messages.length + "/" + Storage.MAX_TOTAL_MESSAGES + " stored)");
  }

  async function logCallHistory(entry) {
    if (!state.meta.callHistory) state.meta.callHistory = [];
    var norm = Storage.normalizeCallerId(entry.callerId || entry.callerPhone);
    var saved = findContactByNumber(norm);
    state.meta.callHistory.unshift({
      id: "ch_" + Date.now() + "_" + Math.random().toString(16).slice(2, 6),
      callerId: norm,
      callerName: saved ? saved.name : (entry.callerName || entry.callerPhone),
      callerPhone: saved ? saved.phone : (entry.callerPhone || entry.callerId),
      timestamp: Date.now(),
      callType: entry.callType,
      durationSec: typeof entry.durationSec === "number" ? entry.durationSec : null,
      voicemailId: entry.voicemailId || null,
      detail: entry.detail || ""
    });
    if (state.meta.callHistory.length > 100) {
      state.meta.callHistory = state.meta.callHistory.slice(0, 100);
    }
    await Storage.saveMeta(state.meta);
  }

  async function addBlockedLog(caller, type, badge, reason, options) {
    var opts = options || {};
    if (!state.meta.blockedLogs) state.meta.blockedLogs = [];
    state.meta.blockedLogs.unshift({
      id: "blk_" + Date.now() + "_" + Math.random().toString(16).slice(2, 6),
      callerId: Storage.normalizeCallerId(caller.id || caller.phone),
      callerName: caller.name || caller.phone,
      callerPhone: caller.phone,
      type: type,
      badge: badge,
      reason: reason,
      timestamp: Date.now()
    });
    if (state.meta.blockedLogs.length > 50) {
      state.meta.blockedLogs = state.meta.blockedLogs.slice(0, 50);
    }

    if (opts.silent) {
      await Storage.saveMeta(state.meta);
      return;
    }

    await recordInteraction(caller.id || caller.phone, "blocked");
    if (type === "spam") {
      await logCallHistory({
        callerId: caller.id || caller.phone,
        callerName: caller.name || caller.phone,
        callerPhone: caller.phone,
        callType: "blocked_spam",
        detail: reason
      });
    }
  }

  function clearCallTimers() {
    if (state.ringIntervalId !== null) {
      global.clearInterval(state.ringIntervalId);
      state.ringIntervalId = null;
    }
    if (state.promptIntervalId !== null) {
      global.clearInterval(state.promptIntervalId);
      state.promptIntervalId = null;
    }
    if (state.activeCallTimerId !== null) {
      global.clearInterval(state.activeCallTimerId);
      state.activeCallTimerId = null;
    }
    if (state.outgoingTimerId !== null) {
      global.clearInterval(state.outgoingTimerId);
      state.outgoingTimerId = null;
    }
    if (state.busyTimerId !== null) {
      global.clearTimeout(state.busyTimerId);
      state.busyTimerId = null;
    }
    if (state.recordIntervalId !== null) {
      global.clearInterval(state.recordIntervalId);
      state.recordIntervalId = null;
    }
    if (state.promptKeyHandler) {
      document.removeEventListener("keydown", state.promptKeyHandler);
      state.promptKeyHandler = null;
    }
    AudioEngine.stopRingtone();
    AudioEngine.stopSpeech();
  }

  function hideAllOverlays() {
    els.incomingCallOverlay.classList.add("hidden");
    els.activeCallOverlay.classList.add("hidden");
    els.outgoingCallOverlay.classList.add("hidden");
    els.voicemailPromptOverlay.classList.add("hidden");
    els.voicemailRecordOverlay.classList.add("hidden");
    els.quotaBlockedOverlay.classList.add("hidden");
    els.busyCallOverlay.classList.add("hidden");
  }

  function startOutgoingCall(caller) {
    if (state.inCallFlow) {
      showToast("A call or recording is already in progress.");
      return;
    }

    var callerObj = {
      id: Storage.normalizeCallerId(caller.id || caller.phone),
      name: caller.name || caller.phone,
      phone: caller.phone || caller.id
    };
    var saved = findContactByNumber(callerObj.id);
    if (saved) {
      callerObj.name = saved.name;
      callerObj.phone = saved.phone;
    }

    if (Storage.isBlockedCaller(state.meta.blockedList, callerObj.id)) {
      showToast("Contact is Blocked. Unblock them in Profile or Settings to place a call.");
      return;
    }

    AudioEngine.unlockAudioAndSpeech();
    state.flowToken += 1;
    var token = state.flowToken;
    state.inCallFlow = true;

    hideAllOverlays();
    els.outgoingAvatar.textContent = Storage.getInitials(callerObj.name);
    els.outgoingCallStatus.textContent = "Calling...";
    els.outgoingCallerName.textContent = callerObj.name;
    els.outgoingCallerNumber.textContent = callerObj.phone;
    els.outgoingCallTimer.textContent = "00:00";
    els.outgoingCallOverlay.classList.remove("hidden");
    setDynamicIsland("ringing", "Calling...");

    var seconds = 0;
    var connected = false;
    state.outgoingTimerId = global.setInterval(function () {
      if (state.flowToken !== token) return;
      seconds += 1;
      if (!connected && seconds >= 2) {
        connected = true;
        els.outgoingCallStatus.textContent = "Connected";
        setDynamicIsland("ringing", "On Call");
      }
      els.outgoingCallTimer.textContent = formatDuration(seconds);
    }, 1000);

    els.endOutgoingCallBtn.onclick = async function () {
      if (state.flowToken !== token) return;
      clearCallTimers();
      hideAllOverlays();
      setDynamicIsland("idle", "Ready");
      state.inCallFlow = false;

      var talkSec = Math.max(1, seconds);
      var updated = await recordInteraction(callerObj.id, "answered");
      await logCallHistory({
        callerId: callerObj.id,
        callerName: callerObj.name,
        callerPhone: callerObj.phone,
        callType: "outgoing",
        durationSec: talkSec
      });
      renderAll();
      showToast("Outgoing call ended (" + formatDuration(talkSec) + ") • " + Storage.formatActiveStatus(updated));
    };
  }

  async function startIncomingCall(caller, options) {
    var opts = options || {};
    if (state.inCallFlow) {
      showToast("A call or recording is already in progress.");
      return;
    }

    var callerObj = {
      id: Storage.normalizeCallerId(caller.id || caller.phone),
      name: caller.name || caller.phone,
      phone: caller.phone || caller.id
    };
    var displayName = callerObj.name && callerObj.name !== callerObj.phone
      ? callerObj.name
      : callerObj.phone;

    // 1. Check Blocked Contacts (Full Block) -> Silently drop immediately (no ring, no prompt, no busy msg, no conversation increment)
    if (Storage.isBlockedCaller(state.meta.blockedList, callerObj.id)) {
      await addBlockedLog(callerObj, "blocked", "Blocked Contact", "Silently dropped (Full Block)", { silent: true });
      renderAll();
      return;
    }

    // 2. Check Unwanted List (Soft Reject) -> Busy announcement ("The user is busy on another call."), logged & notified strictly as Missed Call
    if (Storage.isUnwantedCaller(state.meta.unwantedList, callerObj.id)) {
      AudioEngine.unlockAudioAndSpeech();
      var busyText = "The user is busy on another call.";

      await recordInteraction(callerObj.id, "missed");
      await logCallHistory({
        callerId: callerObj.id,
        callerName: callerObj.name,
        callerPhone: callerObj.phone,
        callType: "missed"
      });
      renderAll();

      // Show Missed Call banner + OS Notification (never mentioning Rejected or Unwanted)
      var missedTitle = "Missed Call from " + displayName;
      triggerAlertNotification("MISSED CALL", missedTitle, "Tap to view Recents", "recents", true);

      // Show & speak caller busy announcement without ringing or Press 1 prompt
      state.flowToken += 1;
      var busyToken = state.flowToken;
      state.inCallFlow = true;
      hideAllOverlays();
      els.busyAvatar.textContent = Storage.getInitials(callerObj.name);
      els.busyCallerName.textContent = callerObj.name;
      els.busyCallerNumber.textContent = callerObj.phone;
      els.busyAnnouncementText.textContent = "“" + busyText + "”";
      els.busyCallOverlay.classList.remove("hidden");
      setDynamicIsland("idle", "Busy");
      AudioEngine.speakText(busyText, state.meta.settings.speakGreeting);

      function closeBusyScreen() {
        if (state.flowToken !== busyToken) return;
        clearCallTimers();
        hideAllOverlays();
        setDynamicIsland("idle", "Ready");
        state.inCallFlow = false;
      }

      els.dismissBusyBtn.onclick = closeBusyScreen;
      state.busyTimerId = global.setTimeout(closeBusyScreen, 3000);
      return;
    }

    // 3. Auto-Detect & Auto-Block Spam Calls
    if (state.meta.settings.autoBlockSpam !== false) {
      var spamCheck = Storage.detectSpamCaller(callerObj, state.meta.interactions);
      if (spamCheck.isSpam) {
        var reasonText = spamCheck.reasons.join(" • ");
        await addBlockedLog(callerObj, "spam", "Spam Detected", reasonText);
        renderAll();
        var spamMsg = "Blocked Spam Call: " + displayName + " has been automatically blocked.";
        triggerAlertNotification("SPAM BLOCKED", spamMsg, reasonText, "settings", true);
        showToast(spamMsg);
        return;
      }
    }

    AudioEngine.unlockAudioAndSpeech();
    state.flowToken += 1;
    var token = state.flowToken;
    state.inCallFlow = true;

    if (opts.skipRing) {
      triggerUnansweredVoicemail(callerObj, token);
      return;
    }

    var interaction = Storage.getInteraction(state.meta.interactions, callerObj.id);
    var remaining = Number(state.meta.settings.ringTimeoutSec) || 8;
    els.incomingAvatar.textContent = Storage.getInitials(callerObj.name);
    els.incomingCallerName.textContent = callerObj.name;
    els.incomingCallerNumber.textContent = callerObj.phone;
    els.incomingActiveBadge.textContent = Storage.formatActiveStatus(interaction);
    els.ringCountdownSec.textContent = String(remaining);

    hideAllOverlays();
    els.incomingCallOverlay.classList.remove("hidden");
    setDynamicIsland("ringing", "Incoming Call");
    AudioEngine.startRingtone();

    state.ringIntervalId = global.setInterval(function () {
      if (state.flowToken !== token) return;
      remaining -= 1;
      els.ringCountdownSec.textContent = String(Math.max(0, remaining));
      if (remaining <= 0) {
        clearCallTimers();
        triggerUnansweredVoicemail(callerObj, token);
      }
    }, 1000);

    els.acceptCallBtn.onclick = function () {
      if (state.flowToken !== token) return;
      acceptIncomingCall(callerObj, token);
    };

    els.declineCallBtn.onclick = function () {
      if (state.flowToken !== token) return;
      clearCallTimers();
      triggerUnansweredVoicemail(callerObj, token);
    };

    els.skipToVoicemailBtn.onclick = function () {
      if (state.flowToken !== token) return;
      clearCallTimers();
      triggerUnansweredVoicemail(callerObj, token);
    };
  }

  async function acceptIncomingCall(caller, token) {
    clearCallTimers();
    hideAllOverlays();
    els.activeCallOverlay.classList.remove("hidden");
    els.activeCallAvatar.textContent = Storage.getInitials(caller.name);
    els.activeCallName.textContent = caller.name;
    els.activeCallTimer.textContent = "00:00";
    setDynamicIsland("ringing", "On Call");

    var seconds = 0;
    state.activeCallTimerId = global.setInterval(function () {
      if (state.flowToken !== token) return;
      seconds += 1;
      els.activeCallTimer.textContent = formatDuration(seconds);
    }, 1000);

    var updated = await recordInteraction(caller.id, "answered");
    renderAll();

    els.endActiveCallBtn.onclick = async function () {
      if (state.flowToken !== token) return;
      clearCallTimers();
      hideAllOverlays();
      setDynamicIsland("idle", "Ready");
      state.inCallFlow = false;
      await logCallHistory({
        callerId: caller.id,
        callerName: caller.name,
        callerPhone: caller.phone,
        callType: "answered",
        durationSec: Math.max(1, seconds)
      });
      renderAll();
      showToast("Call ended (" + formatDuration(seconds) + ") • " + Storage.formatActiveStatus(updated));
    };
  }

  async function triggerUnansweredVoicemail(caller, token) {
    if (state.flowToken !== token) return;
    hideAllOverlays();

    var quota = Storage.checkQuota(state.messages, state.meta.senderCounts, caller.id);
    if (!quota.allowed) {
      await recordInteraction(caller.id, "missed");
      await logCallHistory({
        callerId: caller.id,
        callerName: caller.name,
        callerPhone: caller.phone,
        callType: "missed"
      });
      renderAll();
      els.blockedTitle.textContent = quota.title;
      els.blockedReasonText.textContent = quota.message;
      els.quotaBlockedOverlay.classList.remove("hidden");
      setDynamicIsland("idle", "Limit Reached");
      AudioEngine.speakText(quota.message, state.meta.settings.speakGreeting);

      els.dismissBlockedBtn.onclick = function () {
        AudioEngine.stopSpeech();
        hideAllOverlays();
        setDynamicIsland("idle", "Ready");
        state.inCallFlow = false;
      };
      return;
    }

    // 3-Prompt "Press 1" Gate (0s, 10s, 20s across 30s)
    var promptText =
      state.meta.settings.greetingText ||
      "The person you are calling is unavailable. If you would like to leave a message, press 1.";
    var totalWindowSec = 30;
    var intervalSec = 10;
    var elapsed = 0;
    var promptAccepted = false;

    var activeCallerSent = getCallerSentCount(caller.id);
    var activeCallerFirst = caller.name ? caller.name.split(" ")[0] : "Caller";
    els.promptCallerName.textContent = caller.name;
    els.promptCallerNumber.textContent = caller.phone;
    els.promptGreetingText.textContent = "“" + promptText + "”";
    els.promptAttemptLabel.textContent = "Prompt Attempt 1 / 3";
    els.promptCountdownText.textContent = "10s (30s total)";
    els.promptProgressBar.style.width = "100%";
    els.promptMailboxQuotaText.textContent = state.messages.length + " / " + Storage.MAX_TOTAL_MESSAGES + " Recorded";
    els.promptCallerQuotaText.textContent = activeCallerFirst + ": " + activeCallerSent + " / " + Storage.MAX_MESSAGES_PER_USER;
    els.voicemailPromptOverlay.classList.remove("hidden");
    setDynamicIsland("ringing", "Press 1 to Record");

    function updatePromptUi(secElapsed) {
      var attempt = Math.min(3, Math.floor(secElapsed / intervalSec) + 1);
      var attemptRem = intervalSec - (secElapsed % intervalSec);
      var totalRem = Math.max(0, totalWindowSec - secElapsed);
      els.promptAttemptLabel.textContent = "Prompt Attempt " + attempt + " / 3";
      els.promptCountdownText.textContent = attemptRem + "s (" + totalRem + "s total)";
      els.promptProgressBar.style.width = ((totalRem / totalWindowSec) * 100) + "%";
    }

    function speakPromptAttempt() {
      if (promptAccepted || state.flowToken !== token) return;
      AudioEngine.speakText(promptText, state.meta.settings.speakGreeting);
    }

    function acceptPromptAndRecord() {
      if (promptAccepted || state.flowToken !== token) return;
      promptAccepted = true;
      clearCallTimers();
      AudioEngine.unlockAudioAndSpeech();
      AudioEngine.playDtmfTone("1");
      global.setTimeout(function () {
        if (state.flowToken !== token) return;
        startCallerVoicemailRecording(caller, token);
      }, 220);
    }

    function handleKeypadDigit(digit) {
      if (promptAccepted || state.flowToken !== token) return;
      if (digit === "1") {
        acceptPromptAndRecord();
      } else {
        AudioEngine.playDtmfTone(digit);
        showToast("Press 1 to leave a voice message.");
      }
    }

    var keys = els.inCallKeypad.querySelectorAll(".dtmf-key");
    keys.forEach(function (btn) {
      btn.onclick = function () {
        handleKeypadDigit(btn.getAttribute("data-digit"));
      };
    });

    state.promptKeyHandler = function (e) {
      if (promptAccepted || state.flowToken !== token) return;
      if (e.key === "1" || e.code === "Numpad1") {
        e.preventDefault();
        acceptPromptAndRecord();
      }
    };
    document.addEventListener("keydown", state.promptKeyHandler);

    els.cancelPromptCallBtn.onclick = async function () {
      if (promptAccepted || state.flowToken !== token) return;
      promptAccepted = true;
      clearCallTimers();
      hideAllOverlays();
      setDynamicIsland("idle", "Ready");
      state.inCallFlow = false;
      await recordInteraction(caller.id, "missed");
      await logCallHistory({
        callerId: caller.id,
        callerName: caller.name,
        callerPhone: caller.phone,
        callType: "missed"
      });
      renderAll();
      showToast("Call ended with no voicemail recorded.");
    };

    updatePromptUi(0);
    speakPromptAttempt();

    state.promptIntervalId = global.setInterval(async function () {
      if (promptAccepted || state.flowToken !== token) return;
      elapsed += 1;

      if (elapsed >= totalWindowSec) {
        promptAccepted = true;
        clearCallTimers();
        hideAllOverlays();
        setDynamicIsland("idle", "Ready");
        state.inCallFlow = false;
        await recordInteraction(caller.id, "missed");
        await logCallHistory({
          callerId: caller.id,
          callerName: caller.name,
          callerPhone: caller.phone,
          callType: "missed"
        });
        renderAll();
        showToast("Call ended — caller did not press 1 within 30s.");
        return;
      }

      updatePromptUi(elapsed);

      if (elapsed === 10 || elapsed === 20) {
        speakPromptAttempt();
      }
    }, 1000);
  }

  async function startCallerVoicemailRecording(caller, token) {
    if (state.flowToken !== token) return;
    hideAllOverlays();

    var maxRecSec = Number(state.meta.settings.maxRecordSec) || 45;
    var activeCallerSent = getCallerSentCount(caller.id);
    var activeCallerFirst = caller.name ? caller.name.split(" ")[0] : "Caller";
    els.vmCallerName.textContent = caller.name;
    els.vmCallerNumber.textContent = caller.phone;
    els.vmGreetingBubble.textContent = "Tone playing... Speak after the beep to leave your message.";
    els.recordMailboxQuotaText.textContent = state.messages.length + " / " + Storage.MAX_TOTAL_MESSAGES + " Recorded";
    els.recordCallerQuotaText.textContent = activeCallerFirst + ": " + activeCallerSent + " / " + Storage.MAX_MESSAGES_PER_USER;
    els.vmStatusText.textContent = "Beep Tone...";
    els.vmRecDot.classList.remove("live");
    els.vmRecordTimer.textContent = "00:00 / " + formatDuration(maxRecSec);
    els.vmSourceTag.textContent = "Waiting for beep before recording...";
    els.vmTranscriptLive.textContent = "";
    els.vmStopBtnLabel.textContent = "Cancel";
    els.voicemailRecordOverlay.classList.remove("hidden");
    setDynamicIsland("recording", "Tone...");

    var abortedBeforeRecord = false;
    els.stopRecordingBtn.onclick = async function () {
      abortedBeforeRecord = true;
      clearCallTimers();
      hideAllOverlays();
      setDynamicIsland("idle", "Ready");
      state.inCallFlow = false;
      await recordInteraction(caller.id, "missed");
      await logCallHistory({
        callerId: caller.id,
        callerName: caller.name,
        callerPhone: caller.phone,
        callType: "missed"
      });
      renderAll();
      showToast("Caller hung up before leaving a message.");
    };

    await AudioEngine.playBeepTone();
    if (abortedBeforeRecord || state.flowToken !== token) return;

    try {
      els.vmGreetingBubble.textContent = "Recording caller voice message only. Tap Hang Up & Save when finished.";
      els.vmStatusText.textContent = "Recording Voice Message";
      els.vmRecDot.classList.add("live");
      els.vmStopBtnLabel.textContent = "Hang Up & Save";
      setDynamicIsland("recording", "Recording");

      var recorderHandle = await AudioEngine.startVoiceRecording({
        audioSource: state.meta.settings.audioSource,
        canvas: els.liveWaveformCanvas,
        onTranscript: function (text) {
          els.vmTranscriptLive.textContent = text ? "“" + text + "”" : "";
        }
      });

      state.activeRecorder = recorderHandle;
      els.vmSourceTag.textContent =
        recorderHandle.sourceType === "microphone"
          ? "Audio source: Live Microphone (Speak now)"
          : "Audio source: Simulated Caller Voice (Mic unavailable/off)";

      var elapsed = 0;
      var finishing = false;

      async function finishAndSaveRecording() {
        if (finishing || state.flowToken !== token) return;
        finishing = true;
        clearCallTimers();

        var result = await recorderHandle.stop();
        state.activeRecorder = null;
        hideAllOverlays();
        setDynamicIsland("idle", "Ready");
        state.inCallFlow = false;

        if (!result) return;

        var finalQuota = Storage.checkQuota(state.messages, state.meta.senderCounts, caller.id);
        if (!finalQuota.allowed) {
          showToast(finalQuota.title);
          return;
        }

        var normId = Storage.normalizeCallerId(caller.id);
        var msgRecord = {
          id: "vm_" + Date.now() + "_" + Math.random().toString(16).slice(2, 6),
          callerId: normId,
          callerName: caller.name,
          callerPhone: caller.phone,
          createdAt: Date.now(),
          durationSec: result.durationSec,
          peaks: result.peaks,
          transcript: result.transcript || "",
          sourceType: result.sourceType,
          read: false,
          starred: false,
          blob: result.blob
        };

        await Storage.saveMessage(msgRecord);
        state.messages.unshift(msgRecord);
        state.meta.senderCounts[normId] = (state.meta.senderCounts[normId] || 0) + 1;
        await recordInteraction(normId, "voicemail");
        await logCallHistory({
          callerId: normId,
          callerName: caller.name,
          callerPhone: caller.phone,
          callType: "voicemail",
          durationSec: result.durationSec,
          voicemailId: msgRecord.id
        });

        state.expandedMessageId = msgRecord.id;
        switchTab("voicemail");
        renderAll();
        triggerNewVoicemailNotification(msgRecord);

        showToast(
          "Saved voicemail from " +
            caller.name +
            " (" +
            state.meta.senderCounts[normId] +
            "/" +
            Storage.MAX_MESSAGES_PER_USER +
            " user • " +
            state.messages.length +
            "/" +
            Storage.MAX_TOTAL_MESSAGES +
            " total)"
        );
      }

      state.recordIntervalId = global.setInterval(function () {
        if (state.flowToken !== token) return;
        elapsed += 1;
        els.vmRecordTimer.textContent = formatDuration(elapsed) + " / " + formatDuration(maxRecSec);
        if (elapsed >= maxRecSec) {
          finishAndSaveRecording();
        }
      }, 1000);

      els.stopRecordingBtn.onclick = finishAndSaveRecording;
    } catch (err) {
      clearCallTimers();
      hideAllOverlays();
      setDynamicIsland("idle", "Ready");
      state.inCallFlow = false;
      await recordInteraction(caller.id, "missed");
      await logCallHistory({
        callerId: caller.id,
        callerName: caller.name,
        callerPhone: caller.phone,
        callType: "missed"
      });
      renderAll();
      showToast("Microphone blocked: switch Audio Source to Auto or Simulated in Settings.");
    }
  }

  function bindEvents() {
    document.querySelectorAll(".tab-btn").forEach(function (btn) {
      btn.addEventListener("click", function () {
        switchTab(btn.getAttribute("data-tab"));
      });
    });

    audioPlayer.addEventListener("timeupdate", function () {
      if (!state.playingMessageId) return;
      var msg = state.messages.find(function (m) {
        return m.id === state.playingMessageId;
      });
      var formattedCur = formatDuration(audioPlayer.currentTime);
      document.querySelectorAll('[data-vm-cur-time="' + state.playingMessageId + '"]').forEach(function (el) {
        el.textContent = formattedCur;
      });
      var effectiveDur = (audioPlayer.duration && isFinite(audioPlayer.duration))
        ? audioPlayer.duration
        : (msg ? Math.max(1, msg.durationSec || 1) : 1);
      var ratio = Math.min(1, audioPlayer.currentTime / effectiveDur);
      document.querySelectorAll('[data-vm-card-id="' + state.playingMessageId + '"]').forEach(function (card) {
        var scrubber = card.querySelector(".vm-scrubber");
        if (scrubber) scrubber.value = String(Math.round(ratio * 100));
        var bars = card.querySelectorAll(".vm-wave-bar");
        bars.forEach(function (bar, idx) {
          bar.classList.toggle("played", idx / bars.length < ratio);
        });
      });
    });

    audioPlayer.addEventListener("ended", function () {
      state.playingMessageId = null;
      renderAll();
    });

    audioPlayer.addEventListener("error", function () {
      state.playingMessageId = null;
      renderAll();
      showToast("Could not play this audio clip on this browser.");
    });

    els.themeToggleBtn.addEventListener("click", async function () {
      var next = document.documentElement.getAttribute("data-theme") === "dark" ? "light" : "dark";
      applyTheme(next);
      await Storage.saveMeta(state.meta);
    });

    els.themeSelect.addEventListener("change", async function () {
      applyTheme(els.themeSelect.value);
      await Storage.saveMeta(state.meta);
    });

    els.enableNotifBtn.addEventListener("click", function () {
      if (!("Notification" in global)) {
        showToast("Browser notifications not supported; in-app alerts are active.");
        return;
      }
      if (global.Notification.permission === "granted") {
        showToast("OS notifications are already enabled.");
        return;
      }
      global.Notification.requestPermission().then(function (perm) {
        updateNotificationStatusUi();
        showToast(perm === "granted" ? "OS alerts enabled!" : "Permission " + perm + "; in-app banner active.");
      }).catch(function () {});
    });

    els.pushNotifTapBtn.addEventListener("click", function () {
      if (state.notifMessageId) {
        openVoicemailFromNotification(state.notifMessageId);
      } else {
        var target = state.notifTargetTab || "settings";
        hidePushBanner();
        switchTab(target);
        if (target === "settings" && els.blockedSectionBody && els.blockedSectionToggleBtn) {
          els.blockedSectionBody.classList.remove("hidden");
          els.blockedSectionToggleBtn.setAttribute("aria-expanded", "true");
          els.settingsBlockedSection.scrollIntoView({ behavior: "smooth", block: "nearest" });
        }
      }
    });

    if (els.blockedSectionToggleBtn && els.blockedSectionBody) {
      els.blockedSectionToggleBtn.addEventListener("click", function () {
        var isHidden = els.blockedSectionBody.classList.toggle("hidden");
        els.blockedSectionToggleBtn.setAttribute("aria-expanded", isHidden ? "false" : "true");
      });
    }

    if (els.unwantedSectionToggleBtn && els.unwantedSectionBody) {
      els.unwantedSectionToggleBtn.addEventListener("click", function () {
        var isHidden = els.unwantedSectionBody.classList.toggle("hidden");
        els.unwantedSectionToggleBtn.setAttribute("aria-expanded", isHidden ? "false" : "true");
      });
    }

    els.pushNotifCloseBtn.addEventListener("click", function () {
      hidePushBanner();
    });

    // Contact Search & CRUD
    els.contactSearchInput.addEventListener("input", function () {
      state.contactSearchQuery = els.contactSearchInput.value;
      renderContacts();
    });

    els.addContactToggleBtn.addEventListener("click", function () {
      openContactFormModal(null);
    });

    els.emptyAddContactBtn.addEventListener("click", function () {
      openContactFormModal(null);
    });

    els.contactFormCancelBtn.addEventListener("click", closeContactFormModal);
    els.contactFormBackBtn.addEventListener("click", closeContactFormModal);
    els.contactFormModal.addEventListener("click", function (e) {
      if (e.target === els.contactFormModal) closeContactFormModal();
    });

    els.contactModalForm.addEventListener("submit", async function (e) {
      e.preventDefault();
      var name = els.contactFormName.value.trim();
      var phone = els.contactFormPhone.value.trim();
      var email = els.contactFormEmail.value.trim();
      var label = els.contactFormLabel.value;
      var notes = els.contactFormNotes.value.trim();
      if (!name || !phone) return;

      var newId = Storage.normalizeCallerId(phone);

      if (state.editingContactId) {
        var oldId = state.editingContactId;
        var conflict = state.meta.contacts.some(function (c) {
          return c.id === newId && c.id !== oldId;
        });
        if (conflict) {
          showToast("Another contact already uses that phone number.");
          return;
        }
        state.meta.contacts = state.meta.contacts.map(function (c) {
          if (c.id !== oldId) return c;
          return Storage.sanitizeContact({
            id: newId,
            name: name,
            phone: phone,
            email: email,
            label: label,
            notes: notes,
            createdAt: c.createdAt
          });
        });

        if (oldId !== newId) {
          if (state.meta.senderCounts && state.meta.senderCounts[oldId]) {
            state.meta.senderCounts[newId] =
              (state.meta.senderCounts[newId] || 0) + state.meta.senderCounts[oldId];
            delete state.meta.senderCounts[oldId];
          }
          if (state.meta.interactions && state.meta.interactions[oldId]) {
            state.meta.interactions[newId] = state.meta.interactions[oldId];
            delete state.meta.interactions[oldId];
          }
          if (state.selectedCallerId === oldId) state.selectedCallerId = newId;
          if (state.activeContactId === oldId) state.activeContactId = newId;
        }

        await Storage.saveMeta(state.meta);
        closeContactFormModal();
        renderAll();
        showToast("Updated contact: " + name);
      } else {
        var exists = state.meta.contacts.some(function (c) {
          return c.id === newId;
        });
        if (exists) {
          showToast("A contact with that phone number already exists.");
          return;
        }
        var created = Storage.sanitizeContact({
          id: newId,
          name: name,
          phone: phone,
          email: email,
          label: label,
          notes: notes,
          createdAt: Date.now()
        });
        state.meta.contacts.unshift(created);
        state.selectedCallerId = created.id;
        await Storage.saveMeta(state.meta);
        closeContactFormModal();
        renderAll();
        showToast("Saved contact: " + name);
      }
    });

    els.cancelDeleteBtn.addEventListener("click", closeConfirmDeleteModal);
    els.confirmDeleteModal.addEventListener("click", function (e) {
      if (e.target === els.confirmDeleteModal) closeConfirmDeleteModal();
    });
    els.confirmDeleteBtn.addEventListener("click", async function () {
      var delId = state.pendingDeleteContactId;
      if (!delId) return;
      var removed = (state.meta.contacts || []).find(function (c) {
        return c.id === delId;
      });
      state.meta.contacts = (state.meta.contacts || []).filter(function (c) {
        return c.id !== delId;
      });
      if (state.selectedCallerId === delId) {
        state.meta.contacts = sortContactsList(state.meta.contacts);
      state.selectedCallerId = state.meta.contacts[0] ? state.meta.contacts[0].id : "";
      }
      if (state.activeContactId === delId) {
        closeContactDetail();
      }
      closeConfirmDeleteModal();
      await Storage.saveMeta(state.meta);
      renderAll();
      showToast("Deleted contact" + (removed ? ": " + removed.name : ""));
    });

    els.closeContactDetailBtn.addEventListener("click", closeContactDetail);

    // Recents filter pills & Clear History
    if (els.recentsFilterBar) {
      els.recentsFilterBar.querySelectorAll(".filter-pill").forEach(function (pill) {
        pill.addEventListener("click", function () {
          state.recentsFilter = pill.getAttribute("data-filter") || "all";
          renderRecents();
        });
      });
    }

    els.clearHistoryBtn.addEventListener("click", openConfirmClearHistoryModal);
    els.cancelClearHistoryBtn.addEventListener("click", closeConfirmClearHistoryModal);
    els.confirmClearHistoryModal.addEventListener("click", function (e) {
      if (e.target === els.confirmClearHistoryModal) closeConfirmClearHistoryModal();
    });
    els.confirmClearHistoryBtn.addEventListener("click", async function () {
      state.meta.callHistory = [];
      closeConfirmClearHistoryModal();
      await Storage.saveMeta(state.meta);
      renderRecents();
      showToast("Call history cleared.");
    });
    els.closeExportModalBtn.addEventListener("click", closeExportModal);
    els.exportModalOverlay.addEventListener("click", function (e) {
      if (e.target === els.exportModalOverlay) closeExportModal();
    });
    els.exportFilesBtn.addEventListener("click", handleExportSaveToFiles);
    els.exportDriveBtn.addEventListener("click", handleExportToDrive);
    els.exportRecorderBtn.addEventListener("click", handleExportToRecorderApp);

    // Blocked Contacts & Unwanted List Actions
    els.addBlockedForm.addEventListener("submit", async function (e) {
      e.preventDefault();
      var name = els.blockedNameInput.value.trim();
      var phone = els.blockedPhoneInput.value.trim();
      if (!phone) return;
      await addNumberToBlocked(name || phone, phone);
      els.addBlockedForm.reset();
    });

    els.addUnwantedForm.addEventListener("submit", async function (e) {
      e.preventDefault();
      var name = els.unwantedNameInput.value.trim();
      var phone = els.unwantedPhoneInput.value.trim();
      if (!phone) return;
      await addNumberToUnwanted(name || phone, phone);
      els.addUnwantedForm.reset();
    });

    els.clearBlockedLogsBtn.addEventListener("click", async function () {
      state.meta.blockedLogs = [];
      await Storage.saveMeta(state.meta);
      renderAll();
      showToast("Cleared blocked & spam call log.");
    });

    // Voicemail Tab Actions
    els.clearReadBtn.addEventListener("click", async function () {
      var changed = false;
      for (var i = 0; i < state.messages.length; i++) {
        if (!state.messages[i].read) {
          state.messages[i].read = true;
          await Storage.saveMessage(state.messages[i]);
          changed = true;
        }
      }
      if (changed) {
        renderAll();
        showToast("All voicemails marked as heard.");
      }
    });

    els.quickTriggerCallBtn.addEventListener("click", function () {
      requestNotificationPermissionOnGesture();
      startIncomingCall(getSelectedCaller(), { skipRing: false });
    });

    // Settings bindings
    els.autoBlockSpamToggle.addEventListener("change", async function () {
      state.meta.settings.autoBlockSpam = els.autoBlockSpamToggle.checked;
      await Storage.saveMeta(state.meta);
    });

    els.ringTimeoutSelect.addEventListener("change", async function () {
      state.meta.settings.ringTimeoutSec = Number(els.ringTimeoutSelect.value);
      await Storage.saveMeta(state.meta);
    });

    els.maxRecordSelect.addEventListener("change", async function () {
      state.meta.settings.maxRecordSec = Number(els.maxRecordSelect.value);
      await Storage.saveMeta(state.meta);
    });

    els.audioSourceSelect.addEventListener("change", async function () {
      state.meta.settings.audioSource = els.audioSourceSelect.value;
      await Storage.saveMeta(state.meta);
    });

    els.speakGreetingToggle.addEventListener("change", async function () {
      state.meta.settings.speakGreeting = els.speakGreetingToggle.checked;
      await Storage.saveMeta(state.meta);
    });

    els.greetingInput.addEventListener("input", async function () {
      state.meta.settings.greetingText = els.greetingInput.value.trim() ||
        "The person you are calling is unavailable. If you would like to leave a message, press 1.";
      await Storage.saveMeta(state.meta);
    });

    // Simulator bindings
    els.simCallerSelect.addEventListener("change", function () {
      state.selectedCallerId = els.simCallerSelect.value;
      renderQuotas();
    });

    els.simTriggerCallBtn.addEventListener("click", function () {
      requestNotificationPermissionOnGesture();
      startIncomingCall(getSelectedCaller(), { skipRing: false });
    });

    els.simInstantMissedBtn.addEventListener("click", function () {
      requestNotificationPermissionOnGesture();
      startIncomingCall(getSelectedCaller(), { skipRing: true });
    });

    els.simOutgoingCallBtn.addEventListener("click", function () {
      requestNotificationPermissionOnGesture();
      startOutgoingCall(getSelectedCaller());
    });

    els.simLogAnsweredBtn.addEventListener("click", async function () {
      var caller = getSelectedCaller();
      var updated = await recordInteraction(caller.id, "answered");
      renderAll();
      showToast(caller.name + " → " + Storage.formatActiveStatus(updated));
    });

    els.simTestSpamBtn.addEventListener("click", function () {
      requestNotificationPermissionOnGesture();
      startIncomingCall(
        { id: "18005559999", name: "Spam Likely (Warranty)", phone: "+1 (800) 555-9999" },
        { skipRing: false }
      );
    });

    els.simCallCustomBtn.addEventListener("click", function () {
      var rawPhone = els.simCustomPhoneInput.value.trim();
      if (!rawPhone) {
        showToast("Enter a phone number to simulate.");
        return;
      }
      requestNotificationPermissionOnGesture();
      var existing = findContactByNumber(rawPhone);
      if (existing) {
        startIncomingCall(existing, { skipRing: false });
      } else {
        startIncomingCall(
          { id: Storage.normalizeCallerId(rawPhone), name: rawPhone, phone: rawPhone },
          { skipRing: false }
        );
      }
    });

    els.simResetCallerBtn.addEventListener("click", async function () {
      var caller = getSelectedCaller();
      var normId = Storage.normalizeCallerId(caller.id);
      state.meta.senderCounts[normId] = 0;
      await Storage.saveMeta(state.meta);
      renderAll();
      showToast("Reset quota for " + caller.name + " (0/2 sent)");
    });

    async function handleResetAll() {
      if (state.inCallFlow) {
        clearCallTimers();
        if (state.activeRecorder) {
          await state.activeRecorder.stop();
          state.activeRecorder = null;
        }
        hideAllOverlays();
        setDynamicIsland("idle", "Ready");
        state.inCallFlow = false;
      }
      audioPlayer.pause();
      audioPlayer.removeAttribute("src");
      Object.keys(state.objectUrls).forEach(revokeMessageUrl);
      state.playingMessageId = null;
      state.expandedMessageId = null;
      closeContactDetail();
      closeExportModal();
      closeContactFormModal();
      closeConfirmDeleteModal();
      closeConfirmClearHistoryModal();
      hidePushBanner();

      var fresh = await Storage.resetAll();
      state.messages = fresh.messages;
      state.meta = fresh.meta;
      state.meta.contacts = sortContactsList(state.meta.contacts);
      state.selectedCallerId = state.meta.contacts[0] ? state.meta.contacts[0].id : "";
      renderSettings();
      renderAll();
      showToast("All voicemails, logs, and quotas reset (0/10)");
    }

    els.simResetAllBtn.addEventListener("click", handleResetAll);
    els.resetAllDataBtn.addEventListener("click", handleResetAll);
  }

  async function init() {
    cacheElements();
    updateStatusClock();
    global.setInterval(updateStatusClock, 15000);

    var loaded = await Storage.initStorage();
    state.messages = loaded.messages;
    state.meta = loaded.meta;
    state.meta.contacts = sortContactsList(state.meta.contacts);
    state.selectedCallerId = state.meta.contacts[0] ? state.meta.contacts[0].id : "";

    applyTheme(Storage.getSavedTheme());
    renderSettings();
    renderAll();
    bindEvents();

    if ("serviceWorker" in navigator && (global.location.protocol === "http:" || global.location.protocol === "https:")) {
      navigator.serviceWorker.register("./sw.js").catch(function () {});
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})(window);
