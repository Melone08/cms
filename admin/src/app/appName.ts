// The name of the website this admin belongs to (the app's `APP_NAME`), from the boot payload.

let name = "Oxleaf";

export function setAppName(next: string | undefined): void {
  if (next !== undefined && next !== "") name = next;
}

export function appName(): string {
  return name;
}
