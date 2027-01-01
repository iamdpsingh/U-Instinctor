//! Deterministic `tree-sitter` focal + 1-hop AST context slicer and `stderr` log windower (T1.7).
//! Enforces `<= 25%` raw context ratio (on files > 4 KiB) and `<= 8,192` tokens (Constitution §3.3).
#![forbid(unsafe_code)]

use serde::{Deserialize, Serialize};
use std::collections::HashSet;
use thiserror::Error;
use tree_sitter::{Language, Node, Parser};

pub const MAX_SLICE_TOKENS: usize = 8_192;
pub const MAX_STDERR_LINES: usize = 200;

#[derive(Debug, Error)]
pub enum SlicerError {
    #[error("failed to configure tree-sitter language: {0}")]
    LanguageInit(String),
    #[error("failed to parse source AST")]
    ParseFailed,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SliceResult {
    pub language: String,
    pub slice: String,
    pub focal_symbol: Option<String>,
    pub raw_bytes: usize,
    pub slice_bytes: usize,
    pub estimated_tokens: usize,
    pub ratio_pct: f64,
}

fn select_language(lang: &str) -> Option<Language> {
    match lang.to_ascii_lowercase().as_str() {
        "rust" | "rs" => Some(tree_sitter_rust::LANGUAGE.into()),
        "typescript" | "ts" | "javascript" | "js" => {
            Some(tree_sitter_typescript::LANGUAGE_TYPESCRIPT.into())
        }
        "tsx" | "jsx" => Some(tree_sitter_typescript::LANGUAGE_TSX.into()),
        "python" | "py" => Some(tree_sitter_python::LANGUAGE.into()),
        "go" | "golang" => Some(tree_sitter_go::LANGUAGE.into()),
        _ => None,
    }
}

fn is_import_kind(kind: &str) -> bool {
    matches!(
        kind,
        "use_declaration" | "import_statement" | "import_from_statement" | "import_declaration"
    )
}

fn is_symbol_kind(kind: &str) -> bool {
    matches!(
        kind,
        "function_item"
            | "impl_item"
            | "struct_item"
            | "enum_item"
            | "trait_item"
            | "function_declaration"
            | "method_definition"
            | "class_declaration"
            | "interface_declaration"
            | "type_alias_declaration"
            | "lexical_declaration"
            | "function_definition"
            | "class_definition"
            | "method_declaration"
            | "type_declaration"
    )
}

fn extract_node_name(node: Node<'_>, src: &[u8]) -> Option<String> {
    if let Some(name) = node.child_by_field_name("name") {
        return name.utf8_text(src).ok().map(str::to_string);
    }
    let mut cursor = node.walk();
    for child in node.children(&mut cursor) {
        if matches!(
            child.kind(),
            "identifier" | "type_identifier" | "property_identifier"
        ) {
            return child.utf8_text(src).ok().map(str::to_string);
        }
    }
    None
}

fn extract_identifiers(text: &str) -> HashSet<String> {
    let mut out = HashSet::new();
    let mut cur = String::new();
    for ch in text.chars() {
        if ch.is_ascii_alphanumeric() || ch == '_' {
            cur.push(ch);
        } else if !cur.is_empty() {
            if cur.len() >= 2 {
                out.insert(std::mem::take(&mut cur));
            } else {
                cur.clear();
            }
        }
    }
    if cur.len() >= 2 {
        out.insert(cur);
    }
    out
}

fn estimate_tokens(text: &str) -> usize {
    text.len().div_ceil(4)
}

fn truncate_to_bytes(text: &str, max_bytes: usize) -> String {
    if text.len() <= max_bytes {
        return text.to_string();
    }
    let mut cut = max_bytes;
    while cut > 0 && !text.is_char_boundary(cut) {
        cut -= 1;
    }
    format!("{}\n/* ...truncated to token budget */", &text[..cut])
}

/// Extracts focal enclosing symbol + imports + 1-hop referenced sibling declarations under strict budget.
pub fn slice_code(
    language: &str,
    source: &str,
    focus_line_1based: usize,
    max_tokens: usize,
) -> Result<SliceResult, SlicerError> {
    let token_cap = max_tokens.min(MAX_SLICE_TOKENS);
    let raw_bytes = source.len();
    let byte_cap = if raw_bytes > 4_096 {
        (raw_bytes / 4).min(token_cap * 4)
    } else {
        token_cap * 4
    };

    let Some(ts_lang) = select_language(language) else {
        let lines: Vec<&str> = source.lines().collect();
        let center = focus_line_1based.saturating_sub(1).min(lines.len());
        let start = center.saturating_sub(25);
        let end = (center + 25).min(lines.len());
        let slice = truncate_to_bytes(&lines[start..end].join("\n"), byte_cap);
        return Ok(build_result(language, slice, None, raw_bytes));
    };

    let mut parser = Parser::new();
    parser
        .set_language(&ts_lang)
        .map_err(|e| SlicerError::LanguageInit(e.to_string()))?;
    let tree = parser.parse(source, None).ok_or(SlicerError::ParseFailed)?;
    let root = tree.root_node();
    let src_bytes = source.as_bytes();
    let focus_row = focus_line_1based.saturating_sub(1);

    let mut imports: Vec<String> = Vec::new();
    let mut focal: Option<(usize, String, Option<String>)> = None;
    let mut siblings: Vec<(usize, Option<String>, String)> = Vec::new();

    let mut cursor = root.walk();
    for child in root.children(&mut cursor) {
        let kind = child.kind();
        let text = child.utf8_text(src_bytes).unwrap_or("").to_string();
        if is_import_kind(kind) {
            imports.push(text);
            continue;
        }
        if is_symbol_kind(kind) {
            let start_row = child.start_position().row;
            let end_row = child.end_position().row;
            let name = extract_node_name(child, src_bytes);
            if focus_row >= start_row && focus_row <= end_row {
                focal = Some((child.id(), text, name));
            } else {
                siblings.push((child.id(), name, text));
            }
        }
    }

    let mut sections: Vec<String> = Vec::new();
    let mut focal_name: Option<String> = None;
    let mut used = 0usize;

    if let Some((fid, focal_text, fname)) = focal {
        focal_name = fname;
        let refs = extract_identifiers(&focal_text);
        let imp_block = imports.join("\n");
        if !imp_block.is_empty() && used + imp_block.len() < byte_cap / 3 {
            used += imp_block.len() + 2;
            sections.push(imp_block);
        }
        for (sid, sname, stext) in siblings {
            if sid == fid {
                continue;
            }
            if let Some(ref name) = sname {
                if refs.contains(name) && used + stext.len() + focal_text.len() + 4 <= byte_cap {
                    used += stext.len() + 2;
                    sections.push(stext);
                }
            }
        }
        sections.push(focal_text);
    } else {
        let lines: Vec<&str> = source.lines().collect();
        let start = focus_row.saturating_sub(20).min(lines.len());
        let end = (focus_row + 20).min(lines.len());
        sections.push(lines[start..end].join("\n"));
    }

    let slice = truncate_to_bytes(&sections.join("\n\n"), byte_cap);
    Ok(build_result(language, slice, focal_name, raw_bytes))
}

fn build_result(
    language: &str,
    slice: String,
    focal_symbol: Option<String>,
    raw_bytes: usize,
) -> SliceResult {
    let slice_bytes = slice.len();
    let ratio_pct = if raw_bytes == 0 {
        0.0
    } else {
        (slice_bytes as f64 / raw_bytes as f64) * 100.0
    };
    SliceResult {
        language: language.to_string(),
        estimated_tokens: estimate_tokens(&slice),
        slice,
        focal_symbol,
        raw_bytes,
        slice_bytes,
        ratio_pct,
    }
}

/// Caps `stderr_tail` to the last `max_lines` (default 200) and collapses repeated consecutive lines.
pub fn window_stderr(stderr: &str, max_lines: usize) -> String {
    let cap = max_lines.min(MAX_STDERR_LINES);
    let mut collapsed: Vec<String> = Vec::new();
    let mut prev: Option<&str> = None;
    let mut repeat_count: usize = 0;

    for line in stderr.lines() {
        if prev == Some(line) {
            repeat_count += 1;
            continue;
        }
        if repeat_count > 0 {
            collapsed.push(format!("[... repeated {repeat_count} more times ...]"));
            repeat_count = 0;
        }
        collapsed.push(line.to_string());
        prev = Some(line);
    }
    if repeat_count > 0 {
        collapsed.push(format!("[... repeated {repeat_count} more times ...]"));
    }
    let start = collapsed.len().saturating_sub(cap);
    collapsed[start..].join("\n")
}
