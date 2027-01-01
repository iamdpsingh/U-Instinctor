//! Hardware profile detection (Tier L/M/H) and local resource guardrails (Constitution §7, §C10).

use serde::Serialize;
use sysinfo::System;

#[derive(Debug, Clone, Serialize)]
pub struct HardwareProfile {
    pub tier: &'static str,
    pub total_ram_gib: f64,
    pub available_ram_gib: f64,
    pub local_slm_enabled: bool,
    pub recommended_slm: &'static str,
}

pub fn detect_hardware() -> HardwareProfile {
    let mut sys = System::new();
    sys.refresh_memory();
    let total_gib = sys.total_memory() as f64 / (1024.0 * 1024.0 * 1024.0);
    let avail_gib = sys.available_memory() as f64 / (1024.0 * 1024.0 * 1024.0);

    if total_gib < 12.0 || avail_gib < 3.0 {
        HardwareProfile {
            tier: "L",
            total_ram_gib: (total_gib * 10.0).round() / 10.0,
            available_ram_gib: (avail_gib * 10.0).round() / 10.0,
            local_slm_enabled: false,
            recommended_slm: "disabled_cloud_flash_or_heuristics",
        }
    } else if total_gib < 30.0 {
        HardwareProfile {
            tier: "M",
            total_ram_gib: (total_gib * 10.0).round() / 10.0,
            available_ram_gib: (avail_gib * 10.0).round() / 10.0,
            local_slm_enabled: true,
            recommended_slm: "local_3b_q4_k_m",
        }
    } else {
        HardwareProfile {
            tier: "H",
            total_ram_gib: (total_gib * 10.0).round() / 10.0,
            available_ram_gib: (avail_gib * 10.0).round() / 10.0,
            local_slm_enabled: true,
            recommended_slm: "local_8b_q4_k_m",
        }
    }
}
