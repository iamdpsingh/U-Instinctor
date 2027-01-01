use ast_slicer::{slice_code, window_stderr, MAX_SLICE_TOKENS};

#[test]
fn slices_rust_focal_function_and_1hop_struct_under_25_percent_budget() {
    let mut src = String::from("use std::collections::HashMap;\n\nstruct Config { cap: u64 }\n\n");
    for i in 0..80 {
        src.push_str(&format!(
            "fn unrelated_helper_{i}(x: u64) -> u64 {{\n    let y = x + {i};\n    y * 2\n}}\n\n"
        ));
    }
    let focus_line = src.lines().count() + 2;
    src.push_str("fn target_router(cfg: &Config) -> u64 {\n    cfg.cap + 1\n}\n");

    let res =
        slice_code("rust", &src, focus_line, MAX_SLICE_TOKENS).unwrap_or_else(|e| panic!("{e}"));
    assert_eq!(res.focal_symbol.as_deref(), Some("target_router"));
    assert!(res.slice.contains("struct Config"));
    assert!(res.slice.contains("fn target_router"));
    assert!(!res.slice.contains("unrelated_helper_10"));
    assert!(
        res.ratio_pct <= 25.0,
        "expected <=25%, got {:.2}%",
        res.ratio_pct
    );
    assert!(res.estimated_tokens <= MAX_SLICE_TOKENS);
}

#[test]
fn slices_typescript_and_python_symbols_cleanly() {
    let ts = "import { z } from 'zod';\ninterface Claims { tenantId: string }\nfunction noise() { return 1; }\nfunction parseClaims(c: Claims) { return c.tenantId; }\n";
    let res = slice_code("typescript", ts, 4, 2048).unwrap_or_else(|e| panic!("{e}"));
    assert_eq!(res.focal_symbol.as_deref(), Some("parseClaims"));
    assert!(res.slice.contains("interface Claims"));

    let py = "import os\ndef unused():\n    return 0\ndef run_gate(x):\n    return x + 1\n";
    let res_py = slice_code("python", py, 5, 2048).unwrap_or_else(|e| panic!("{e}"));
    assert_eq!(res_py.focal_symbol.as_deref(), Some("run_gate"));
}

#[test]
fn collapses_repeated_stderr_frames_and_caps_200_lines() {
    let mut log = String::new();
    for i in 0..250 {
        log.push_str(&format!("frame {i}\n"));
    }
    for _ in 0..50 {
        log.push_str("  at retryLoop (src/router.ts:42)\n");
    }
    log.push_str("Error: ECONNRESET\n");

    let out = window_stderr(&log, 200);
    assert!(out.lines().count() <= 200);
    assert!(out.contains("[... repeated 49 more times ...]"));
    assert!(out.contains("Error: ECONNRESET"));
}
