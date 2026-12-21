const RECIPIENT = "dinizsitter@gmail.com";
const SECRET_PROPERTY = "DINIZ_SITTER_RELAY_SECRET";
const MAX_CLOCK_SKEW_MS = 5 * 60 * 1000;
const MAX_HTML_LENGTH = 45000;
const APP_DAILY_LIMIT = 80;
const SENT_ID_PREFIX = "DINIZ_SENT_ID_";
const SENT_ID_RETENTION_MS = 30 * 24 * 60 * 60 * 1000;
const ALLOWED_EVENTS = new Set([
  "new_booking",
  "booking_confirmed",
  "booking_cancelled",
  "booking_changed",
  "payment_confirmed",
  "payment_pending",
  "payment_failed",
  "refund_requested",
  "payment_refunded",
  "refund_reminder_24h",
  "refund_reminder_72h",
  "test_email",
]);

function doGet() {
  return json_({ ok: true, service: "Diniz Sitter Gmail relay" });
}

function doPost(e) {
  try {
    const raw = e && e.postData && e.postData.contents;
    if (!raw || raw.length > MAX_HTML_LENGTH * 2 + 4096) return json_({ ok: false, error: "invalid_request" });

    const envelope = JSON.parse(raw);
    if (typeof envelope.payload !== "string" || typeof envelope.signature !== "string") {
      return json_({ ok: false, error: "invalid_request" });
    }
    const secret = PropertiesService.getScriptProperties().getProperty(SECRET_PROPERTY);
    if (!secret) return json_({ ok: false, error: "not_configured" });
    const expected = signature_(envelope.payload, secret);
    if (!constantTimeEqual_(expected, envelope.signature)) return json_({ ok: false, error: "unauthorized" });

    const payload = JSON.parse(envelope.payload);
    const timestamp = Number(payload.timestamp);
    if (!Number.isFinite(timestamp) || Math.abs(Date.now() - timestamp) > MAX_CLOCK_SKEW_MS) {
      return json_({ ok: false, error: "expired_request" });
    }
    if (!/^[A-Za-z0-9_-]{12,80}$/.test(String(payload.id || ""))) return json_({ ok: false, error: "invalid_request" });
    if (!ALLOWED_EVENTS.has(String(payload.eventType || ""))) return json_({ ok: false, error: "event_not_allowed" });
    if (String(payload.recipient || "").toLowerCase() !== RECIPIENT) return json_({ ok: false, error: "recipient_not_allowed" });
    if (typeof payload.subject !== "string" || !payload.subject.trim() || payload.subject.length > 160 || /[\r\n\u0000-\u001f]/.test(payload.subject)) {
      return json_({ ok: false, error: "invalid_request" });
    }
    if (typeof payload.html !== "string" || !payload.html.length || payload.html.length > MAX_HTML_LENGTH) {
      return json_({ ok: false, error: "invalid_request" });
    }

    const lock = LockService.getScriptLock();
    if (!lock.tryLock(10000)) return json_({ ok: false, error: "busy" });
    try {
      const properties = PropertiesService.getScriptProperties();
      const currentTime = Date.now();
      pruneSentIds_(properties, currentTime);
      const sentKey = sentIdPropertyKey_(payload.id);
      if (properties.getProperty(sentKey)) return json_({ ok: true, duplicate: true, id: payload.id });

      const day = Utilities.formatDate(new Date(), "Etc/UTC", "yyyy-MM-dd");
      const storedDay = properties.getProperty("DINIZ_DAILY_DATE");
      const count = storedDay === day ? Number(properties.getProperty("DINIZ_DAILY_COUNT") || "0") : 0;
      const remaining = MailApp.getRemainingDailyQuota();
      if (count >= APP_DAILY_LIMIT || remaining < 1) return json_({ ok: false, error: "daily_quota" });

      MailApp.sendEmail({
        to: RECIPIENT,
        subject: payload.subject,
        body: "Notificação da Diniz Sitter. Abra esta mensagem em um aplicativo compatível com HTML para ver os detalhes.",
        htmlBody: payload.html,
        name: "Diniz Sitter",
      });
      properties.setProperties({ [sentKey]: String(currentTime), DINIZ_DAILY_DATE: day, DINIZ_DAILY_COUNT: String(count + 1) });
      return json_({ ok: true, duplicate: false, id: payload.id });
    } finally {
      lock.releaseLock();
    }
  } catch (error) {
    console.error("Diniz Sitter relay error: " + String(error && error.message || "unknown").slice(0, 120));
    return json_({ ok: false, error: "send_failed" });
  }
}

function sentIdPropertyKey_(id) {
  const digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(id), Utilities.Charset.UTF_8);
  return SENT_ID_PREFIX + Utilities.base64EncodeWebSafe(digest).replace(/=+$/, "");
}

function pruneSentIds_(properties, currentTime) {
  const cutoff = currentTime - SENT_ID_RETENTION_MS;
  const values = properties.getProperties();
  Object.keys(values).forEach(function (key) {
    if (!key.startsWith(SENT_ID_PREFIX)) return;
    const sentAt = Number(values[key]);
    if (!Number.isFinite(sentAt) || sentAt < cutoff) properties.deleteProperty(key);
  });
}

function signature_(payload, secret) {
  const digest = Utilities.computeHmacSha256Signature(payload, secret, Utilities.Charset.UTF_8);
  return Utilities.base64EncodeWebSafe(digest).replace(/=+$/, "");
}

function constantTimeEqual_(left, right) {
  if (left.length !== right.length) return false;
  let difference = 0;
  for (let index = 0; index < left.length; index += 1) {
    difference |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return difference === 0;
}

function json_(value) {
  return ContentService.createTextOutput(JSON.stringify(value)).setMimeType(ContentService.MimeType.JSON);
}
