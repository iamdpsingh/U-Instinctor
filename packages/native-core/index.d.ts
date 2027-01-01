export interface NativeCoreInfo {
  crate_name: string;
  version: string;
  capabilities: string[];
}

export function loadNativeBridge(): { nativeCoreInfoJson: () => string } | null;
