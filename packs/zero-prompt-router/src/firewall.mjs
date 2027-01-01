/**
 * Hard default-deny application & window privacy firewall executed BEFORE redaction (`T2.4`).
 */

const BLOCKED_APPS = [
  /1password/i,
  /bitwarden/i,
  /keychain\s*access/i,
  /keepass/i,
  /lastpass/i,
  /dashlane/i,
  /proton\s*pass/i,
];

const BLOCKED_WINDOW_TITLES = [
  /\bincognito\b/i,
  /\binprivate\b/i,
  /\bprivate\s+browsing\b/i,
  /\b(chase|wells\s*fargo|bank\s*of\s*america|citibank|hdfc|icici|sbi\s*online|netbanking|wire\s*transfer|brokerage)\b/i,
  /\b(mychart|epic\s*ehr|patient\s*portal|medical\s*record|hipaa|payroll|compensation|hr\s*portal|workday\s*pay)\b/i,
];

/**
 * Evaluates active application name and window title against the hard default-deny list.
 */
export function evaluatePrivacyFirewall({ appName = "", windowTitle = "", optInCapture = true } = {}) {
  if (!optInCapture) {
    return { allowed: false, reason: "capture_opted_out", matchedRule: "opt_in_required" };
  }
  for (const re of BLOCKED_APPS) {
    if (re.test(appName) || re.test(windowTitle)) {
      return { allowed: false, reason: "privacy_firewall_blocked", matchedRule: `blocked_app:${re.source}` };
    }
  }
  for (const re of BLOCKED_WINDOW_TITLES) {
    if (re.test(windowTitle)) {
      return { allowed: false, reason: "privacy_firewall_blocked", matchedRule: `blocked_title:${re.source}` };
    }
  }
  return { allowed: true, reason: "allowed", matchedRule: null };
}

/**
 * Opt-in context capture with graceful macOS Accessibility degradation (zero crash or nag loop).
 */
export function captureContextSafely({
  optInCapture = true,
  accessibilityGranted = false,
  appName = "",
  windowTitle = "",
  ideSelection = "",
  diagnostics = "",
  clipboardText = "",
  gitDiff = "",
  language = "",
  fileSource = "",
  focusLine = 1,
} = {}) {
  const fw = evaluatePrivacyFirewall({ appName, windowTitle, optInCapture });
  if (!fw.allowed) {
    return {
      captured: false,
      degraded: false,
      reason: fw.reason,
      matchedRule: fw.matchedRule,
      context: null,
    };
  }

  // If macOS Accessibility permission is absent, degrade cleanly to IDE-provided context only.
  const degraded = !accessibilityGranted;
  return {
    captured: true,
    degraded,
    reason: degraded ? "degraded_ide_only_no_accessibility" : "full_opt_in_capture",
    matchedRule: null,
    context: {
      ideSelection,
      diagnostics,
      clipboardText: degraded ? "" : clipboardText,
      gitDiff,
      language,
      fileSource,
      focusLine,
    },
  };
}
