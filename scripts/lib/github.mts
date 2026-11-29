import { execSync } from 'node:child_process';

export function repository(): string {
  if (process.env.GITHUB_REPOSITORY) return process.env.GITHUB_REPOSITORY;
  const url = execSync('git remote get-url origin', { encoding: 'utf8' }).trim();
  const match = url.match(/([^/:]+\/[^/]+?)(?:\.git)?$/);
  if (!match) throw new Error(`cannot read the repository from ${url}`);
  return match[1];
}

export function published(repo: string, tag: string): boolean {
  try {
    execSync(`gh api "repos/${repo}/releases/tags/${tag}" --silent`, { stdio: 'ignore' });
    return true;
  } catch {
    return false;
  }
}

export function asset(repo: string, tag: string, name: string): Buffer {
  const id = execSync(
    `gh api "repos/${repo}/releases/tags/${tag}" --jq '.assets[] | select(.name == "${name}") | .id'`,
    { encoding: 'utf8' },
  ).trim();
  if (!id) throw new Error(`${name} is not attached to ${tag}`);
  return execSync(`gh api -H "Accept: application/octet-stream" "repos/${repo}/releases/assets/${id}"`, { maxBuffer: 1 << 30 });
}
