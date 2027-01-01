//! Compiled deterministic regex catalog for secrets, cloud credentials, DB URIs, and PII.

use regex::Regex;
use std::sync::OnceLock;

pub struct Rule {
    pub tag: &'static str,
    pub regex: Regex,
    pub is_pii: bool,
}

fn compile(tag: &'static str, pattern: &str, is_pii: bool) -> Option<Rule> {
    Regex::new(pattern)
        .ok()
        .map(|regex| Rule { tag, regex, is_pii })
}

/// Returns compiled secret and PII rules. Every regex is validated at initialization; invalid rules fail closed.
pub fn rules() -> Option<&'static [Rule]> {
    static RULES: OnceLock<Option<Vec<Rule>>> = OnceLock::new();
    RULES
        .get_or_init(|| {
            let specs: &[(&str, &str, bool)] = &[
                (
                    "PEM_PRIVATE_KEY",
                    r"(?s)-----BEGIN [A-Z0-9 ]*PRIVATE KEY-----.*?-----END [A-Z0-9 ]*PRIVATE KEY-----",
                    false,
                ),
                (
                    "DB_URI",
                    r"(?i)\b(?:postgres(?:ql)?|mongodb(?:\+srv)?|rediss?|mysql|amqps?)://[^\s:@/]+:[^\s@/]+@[^\s'\x22]+",
                    false,
                ),
                ("AWS_KEY", r"\b(?:AKIA|ASIA)[0-9A-Z]{16}\b", false),
                ("GITHUB_TOKEN", r"\b(?:gh[pousr]_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{22,})\b", false),
                ("STRIPE_KEY", r"\b(?:sk|rk)_(?:live|test)_[A-Za-z0-9]{16,}\b|\bwhsec_[A-Za-z0-9]{24,}\b", false),
                ("SLACK_TOKEN", r"\bxox[baprs]-[0-9A-Za-z-]{10,}\b", false),
                ("GOOGLE_API_KEY", r"\bAIza[0-9A-Za-z_-]{35,}\b", false),
                ("LLM_API_KEY", r"\b(?:sk-ant-[A-Za-z0-9_-]{20,}|sk-proj-[A-Za-z0-9_-]{20,}|sk-[A-Za-z0-9]{32,})\b", false),
                ("JWT", r"\beyJ[A-Za-z0-9_-]{8,}\.eyJ[A-Za-z0-9_-]{8,}\.[A-Za-z0-9_-]{8,}\b", false),
                ("AUTH_HEADER", r"(?i)\b(?:Bearer|Basic)\s+[A-Za-z0-9._~+/=-]{16,}\b", false),
                ("GCP_KEY_ID", r#"(?i)"private_key_id"\s*:\s*"[a-f0-9]{32,}""#, false),
                ("EMAIL", r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b", true),
                ("SSN", r"\b\d{3}-\d{2}-\d{4}\b", true),
                ("IN_PAN", r"\b[A-Z]{5}[0-9]{4}[A-Z]\b", true),
                ("IN_AADHAAR", r"\b[2-9][0-9]{3}\s[0-9]{4}\s[0-9]{4}\b", true),
                ("PHONE", r"\+[1-9][0-9]{9,14}\b", true),
                (
                    "INTERNAL_IP",
                    r"\b(?:10\.\d{1,3}\.\d{1,3}\.\d{1,3}|192\.168\.\d{1,3}\.\d{1,3}|172\.(?:1[6-9]|2\d|3[01])\.\d{1,3}\.\d{1,3})\b",
                    true,
                ),
            ];
            let mut out = Vec::with_capacity(specs.len());
            for &(tag, pat, is_pii) in specs {
                out.push(compile(tag, pat, is_pii)?);
            }
            Some(out)
        })
        .as_deref()
}

pub fn assignment_entropy_regex() -> Option<&'static Regex> {
    static RE: OnceLock<Option<Regex>> = OnceLock::new();
    RE.get_or_init(|| {
        Regex::new(
            r#"(?i)(\b[A-Z0-9_]*(?:SECRET|TOKEN|KEY|PASS|PASSWORD|PWD|CREDENTIAL|AUTH|APIKEY|PRIVATE)[A-Z0-9_]*\s*[:=]\s*['"]?)([^\s'",;]{20,})(['"]?)"#,
        )
        .ok()
    })
    .as_ref()
}

pub fn card_candidate_regex() -> Option<&'static Regex> {
    static RE: OnceLock<Option<Regex>> = OnceLock::new();
    RE.get_or_init(|| Regex::new(r"\b(?:\d[ -]*?){13,19}\b").ok())
        .as_ref()
}
