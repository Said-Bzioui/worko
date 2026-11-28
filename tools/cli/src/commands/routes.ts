import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { Command } from 'commander';
import logSymbols from 'log-symbols';
import chalk from 'chalk';
import { styledMethod } from '../ui/table.js';
import { printCliHeader } from '../ui/banner.js';

const ROOT = join(import.meta.dirname, '..', '..', '..', '..'); // → worko/
const API_SRC = join(ROOT, 'apps', 'backend_api', 'src');

interface Route { method: string; path: string; handler: string; module: string }

const MODULE_NAMES: Record<string, string> = {
  authz: 'Authorization',
  organizations: 'Organizations',
  workspaces: 'Workspaces',
  projects: 'Projects',
  issues: 'Issues',
  users: 'Users',
};

function getModuleName(filePath: string): string {
  if (filePath === 'better-auth') return 'Auth';
  const segments = relative(API_SRC, filePath).split(/[\\/]/);
  if (segments[0] !== 'modules' || !segments[1]) return 'Core';
  const key = segments[1];
  return MODULE_NAMES[key] ?? key.replace(/[-_]/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function findControllers(dir: string): string[] {
  const results: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) results.push(...findControllers(full));
    else if (entry.endsWith('.controller.ts') && !entry.endsWith('.spec.ts')) results.push(full);
  }
  return results;
}

function parseController(filePath: string): Route[] {
  const src = readFileSync(filePath, 'utf8');
  const ctrlMatch = src.match(/@Controller\((?:'([^']*)'|"([^"]*)")?/);
  const ctrlPrefix = ctrlMatch ? (ctrlMatch[1] ?? ctrlMatch[2] ?? '') : '';
  const methodRegex = /@(Get|Post|Put|Patch|Delete|Options|Head|All)\((?:'([^']*)'|"([^"]*)")?\)/g;
  const routes: Route[] = [];
  let match: RegExpExecArray | null;

  while ((match = methodRegex.exec(src)) !== null) {
    const httpMethod = match[1]!;
    const routePath  = match[2] ?? match[3] ?? '';
    const after      = src.slice(match.index + match[0].length);
    const hMatch     = after.match(/\n[ \t]+(?:async[ \t]+)?([a-zA-Z_]\w+)[ \t]*\(/);
    const handler    = hMatch ? `${hMatch[1]}()` : '?()';
    const decorators = hMatch ? after.slice(0, hMatch.index) : after;
    const version = [...decorators.matchAll(/@Version\(['"]([^'"]+)['"]\)/g)].at(-1)?.[1];
    const fullPath   = `/api/${version ? `v${version}/` : ''}${ctrlPrefix ? ctrlPrefix + '/' : ''}${routePath}`
      .replace(/\/+/g, '/').replace(/\/$/, '') || '/api';
    routes.push({ method: httpMethod, path: fullPath, handler, module: getModuleName(filePath) });
  }
  return routes;
}

function validateRoutes(routes: Route[]): string[] {
  const errors: string[] = [];
  const seen = new Set<string>();
  for (const route of routes) {
    const signature = `${route.method.toUpperCase()} ${route.path}`;
    if (seen.has(signature)) errors.push(`Duplicate route: ${signature}`);
    seen.add(signature);
    const path = route.path;
    if (/:(organizationId|workspaceId|projectId|teamId|componentId|versionId)(?:\/|$)/.test(path)) {
      errors.push(`Internal resource ID exposed in route: ${signature}`);
    }
    if (/\/workspaces\//.test(path) && !/\/orgs\/:orgRef\/workspaces\//.test(path)) {
      errors.push(`Workspace route is missing its organization parent: ${signature}`);
    }
    if (/\/projects(?:\/|$)/.test(path) && !/\/orgs\/:orgRef\/workspaces\/:workspaceRef\/projects(?:\/|$)/.test(path)) {
      errors.push(`Project route is missing organization/workspace parents: ${signature}`);
    }
  }
  return errors;
}

const AUTH_ROUTES: Route[] = [
  { method: 'Post', path: '/api/v1/auth/sign-up/email', handler: 'betterAuth()', module: 'Auth' },
  { method: 'Post', path: '/api/v1/auth/sign-in/email', handler: 'betterAuth()', module: 'Auth' },
  { method: 'Post', path: '/api/v1/auth/sign-in/social', handler: 'betterAuth()', module: 'Auth' },
  { method: 'Post', path: '/api/v1/auth/sign-out', handler: 'betterAuth()', module: 'Auth' },
  { method: 'Get', path: '/api/v1/auth/session', handler: 'betterAuth()', module: 'Auth' },
  { method: 'Get', path: '/api/v1/auth/callback/:provider', handler: 'betterAuth()', module: 'Auth' },
];

export function registerRoutesCommand(program: Command) {
  program
    .command('routes')
    .description('List all API routes registered in backend_api')
    .action(() => {
      printCliHeader('Route Explorer');

      const controllers = findControllers(API_SRC);
      const nestRoutes: Route[] = [];
      for (const c of controllers) nestRoutes.push(...parseController(c));

      const all = [...AUTH_ROUTES, ...nestRoutes];
      const errors = validateRoutes(all);
      const groups = all.reduce((byModule, route) => {
        const routes = byModule.get(route.module) ?? [];
        routes.push(route);
        byModule.set(route.module, routes);
        return byModule;
      }, new Map<string, Route[]>());
      const moduleNames = [...groups.keys()].sort((a, b) => a.localeCompare(b));

      console.log(chalk.dim('  METHOD  PATH  → HANDLER'));
      for (const moduleName of moduleNames) {
        const routes = groups.get(moduleName)!;
        console.log(`\n  ${chalk.bold.magenta(moduleName)} ${chalk.dim(`· ${routes.length}`)}`);
        for (const route of routes) {
          console.log(`  ${styledMethod(route.method)} ${chalk.cyan(route.path)} ${chalk.dim('→')} ${chalk.yellow(route.handler)}`);
        }
      }

      if (errors.length) {
        console.error(`\n  ${logSymbols.error} Route validation failed:`);
        for (const error of errors) console.error(`    ${chalk.red(error)}`);
        process.exitCode = 1;
      } else {
        console.log(`  ${logSymbols.success} Route validation passed`);
      }
      console.log(
        `\n  ${errors.length ? logSymbols.error : logSymbols.success} ${chalk.bold(String(all.length))} routes` +
        `  ${chalk.dim('·')}  ${chalk.dim(`${moduleNames.length} modules`)}` +
        `  ${chalk.dim('·')}  ${chalk.dim(`${controllers.length} controllers`)}\n`,
      );
    });
}
