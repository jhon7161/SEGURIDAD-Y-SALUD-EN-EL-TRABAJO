#!/usr/bin/env node
/**
 * Genera `docs/VAMOSTIO-APP-MAQUINA.json` (inventario completo legible por
 * máquina) y `docs/VAMOSTIO-APP-MAQUINA.md` (resumen legible) desde las
 * fuentes reales del repositorio:
 *
 * - Rutas y layouts: frontend/src/App.tsx
 * - Navegación: frontend/src/features/tenant/TenantLayout.tsx
 * - Catálogos SST, estándares, indicadores, normativa y asistente:
 *   frontend/src/features/tenant/sst/** (vía export-app-machine.data.ts + tsx)
 * - Endpoints frontend: frontend/src/features/api/*.ts
 * - Endpoints backend y prefijos: backend/src/app.ts y backend/src/routes/**
 * - Tablas, columnas, RLS y buckets: supabase/migrations/*.sql
 * - Permisos y roles: migraciones + referencias en frontend/backend
 * - Documentación y pruebas: docs/**, frontend/e2e/**, backend/test/**
 *
 * Uso:
 *   node frontend/scripts/export-app-machine.mjs
 *   cd frontend && npm run export:app-machine
 *
 * No incluye secretos, claves ni datos reales de empresas.
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const here = path.dirname(fileURLToPath(import.meta.url));
const frontendRoot = path.resolve(here, '..');
const repoRoot = path.resolve(frontendRoot, '..');
const docsDir = path.join(repoRoot, 'docs');
const jsonOut = path.join(docsDir, 'VAMOSTIO-APP-MAQUINA.json');
const mdOut = path.join(docsDir, 'VAMOSTIO-APP-MAQUINA.md');
const schemaVersion = '1.0.0';

const toPosix = (value) => value.replace(/\\/g, '/');
const rel = (absPath) => toPosix(path.relative(repoRoot, absPath));
const readText = (absPath) => fs.readFileSync(absPath, 'utf8');
const readJson = (absPath) => JSON.parse(readText(absPath));

function listFiles(dir, predicate) {
  if (!fs.existsSync(dir)) return [];
  const result = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const abs = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      if (entry.name === 'node_modules' || entry.name === 'dist' || entry.name === '.auth') continue;
      result.push(...listFiles(abs, predicate));
    } else if (!predicate || predicate(abs, entry.name)) {
      result.push(abs);
    }
  }
  return result.sort((a, b) => a.localeCompare(b));
}

function unique(values) {
  return [...new Set(values.filter((value) => value !== null && value !== undefined && value !== ''))];
}

function roundBytes(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

/* -------------------------------------------------------------------------- */
/* 1. Catálogos y conocimiento SST/Talento Humano (tsx + fuentes TS)          */
/* -------------------------------------------------------------------------- */

function loadKnowledgePayload() {
  const tsxCli = path.join(repoRoot, 'backend', 'node_modules', 'tsx', 'dist', 'cli.mjs');
  const dataScript = path.join(here, 'export-app-machine.data.ts');
  if (!fs.existsSync(tsxCli)) {
    throw new Error(
      'No se encontró backend/node_modules/tsx. Ejecuta `npm install` en backend antes de exportar.',
    );
  }
  const result = spawnSync(process.execPath, [tsxCli, dataScript], {
    cwd: frontendRoot,
    encoding: 'utf8',
    maxBuffer: 32 * 1024 * 1024,
  });
  if (result.status !== 0) {
    throw new Error(`No se pudieron cargar los catálogos SST:\n${result.stderr || result.stdout}`);
  }
  return JSON.parse(result.stdout);
}

/* -------------------------------------------------------------------------- */
/* Utilidades TypeScript AST                                                  */
/* -------------------------------------------------------------------------- */

function parseSource(file, kind = ts.ScriptKind.TSX) {
  return ts.createSourceFile(file, readText(file), ts.ScriptTarget.Latest, true, kind);
}

function walk(node, visitor) {
  visitor(node);
  ts.forEachChild(node, (child) => walk(child, visitor));
}

function unwrapExpression(node) {
  let current = node;
  while (current) {
    if (
      ts.isParenthesizedExpression(current) ||
      ts.isAsExpression(current) ||
      ts.isTypeAssertionExpression(current) ||
      ts.isNonNullExpression(current) ||
      (typeof ts.isSatisfiesExpression === 'function' && ts.isSatisfiesExpression(current))
    ) {
      current = current.expression;
      continue;
    }
    break;
  }
  return current;
}

function propertyNameText(name) {
  if (!name) return null;
  if (ts.isIdentifier(name) || ts.isStringLiteral(name) || ts.isNumericLiteral(name) || ts.isPrivateIdentifier(name)) {
    return name.text;
  }
  if (ts.isComputedPropertyName(name)) {
    return getStringValue(name.expression);
  }
  return name.getText();
}

function getStringValue(node) {
  const value = unwrapExpression(node);
  if (!value) return null;
  if (ts.isStringLiteral(value) || ts.isNoSubstitutionTemplateLiteral(value)) return value.text;
  if (ts.isTemplateExpression(value) && value.templateSpans.length === 0) return value.head.text;
  return null;
}

function getObjectProperty(objectLiteral, name) {
  if (!objectLiteral || !ts.isObjectLiteralExpression(objectLiteral)) return null;
  for (const property of objectLiteral.properties) {
    if (ts.isPropertyAssignment(property) || ts.isShorthandPropertyAssignment(property) || ts.isMethodDeclaration(property)) {
      if (propertyNameText(property.name) === name) return property;
    }
  }
  return null;
}

function getPropertyInitializer(objectLiteral, name) {
  const property = getObjectProperty(objectLiteral, name);
  return property && ts.isPropertyAssignment(property) ? property.initializer : null;
}

function literalArrayStrings(node) {
  const value = unwrapExpression(node);
  if (!value) return [];
  const direct = getStringValue(value);
  if (direct) return [direct];
  if (ts.isArrayLiteralExpression(value)) {
    return value.elements.flatMap((element) => literalArrayStrings(element));
  }
  return [];
}

function lineOf(sourceFile, node) {
  return sourceFile.getLineAndCharacterOfPosition(node.getStart(sourceFile)).line + 1;
}

function resolveImportFile(fromFile, specifier) {
  if (!specifier || !specifier.startsWith('.')) return null;
  const base = path.resolve(path.dirname(fromFile), specifier);
  const candidates = [
    base,
    `${base}.tsx`,
    `${base}.ts`,
    `${base}.js`,
    `${base}.jsx`,
    `${base}.mjs`,
    path.join(base, 'index.tsx'),
    path.join(base, 'index.ts'),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) return rel(candidate);
  }
  return null;
}

/* -------------------------------------------------------------------------- */
/* 2. Rutas de la aplicación (App.tsx)                                        */
/* -------------------------------------------------------------------------- */

function jsxTagName(opening) {
  return opening.tagName.getText();
}

function getJsxAttribute(opening, name) {
  return opening.attributes.properties.find(
    (prop) => ts.isJsxAttribute(prop) && prop.name.getText() === name,
  );
}

function getJsxAttributeString(attr) {
  if (!attr?.initializer) return null;
  if (ts.isStringLiteral(attr.initializer)) return attr.initializer.text;
  if (ts.isJsxExpression(attr.initializer) && attr.initializer.expression) {
    return getStringValue(attr.initializer.expression);
  }
  return null;
}

function getJsxAttributeExpression(attr) {
  if (!attr?.initializer) return null;
  if (ts.isJsxExpression(attr.initializer)) return unwrapExpression(attr.initializer.expression);
  return attr.initializer;
}

function jsxInfoFromExpression(expression) {
  const value = unwrapExpression(expression);
  if (!value) return null;
  if (ts.isJsxElement(value)) {
    return {
      tag: jsxTagName(value.openingElement),
      opening: value.openingElement,
      children: value.children,
    };
  }
  if (ts.isJsxSelfClosingElement(value)) {
    return { tag: jsxTagName(value), opening: value, children: [] };
  }
  return null;
}

function jsxInfoFromAttribute(attr) {
  const expression = getJsxAttributeExpression(attr);
  if (!expression) return null;
  return jsxInfoFromExpression(expression);
}

function directRouteChildren(node) {
  const result = [];
  function visit(nodeToVisit) {
    if (!nodeToVisit) return;
    if (ts.isJsxElement(nodeToVisit)) {
      if (jsxTagName(nodeToVisit.openingElement) === 'Route') {
        result.push(nodeToVisit);
        return;
      }
      nodeToVisit.children.forEach(visit);
      return;
    }
    if (ts.isJsxSelfClosingElement(nodeToVisit)) {
      if (jsxTagName(nodeToVisit) === 'Route') {
        result.push(nodeToVisit);
      }
      return;
    }
    if (ts.isJsxExpression(nodeToVisit) && nodeToVisit.expression) visit(nodeToVisit.expression);
  }
  if (ts.isJsxElement(node)) {
    node.children.forEach(visit);
  }
  return result;
}

function jsxChildren(node) {
  if (!node) return [];
  if (ts.isJsxElement(node)) return node.children;
  if (ts.isJsxSelfClosingElement(node)) return [];
  return [];
}

function getRouteOpening(routeNode) {
  return ts.isJsxElement(routeNode) ? routeNode.openingElement : routeNode;
}

function joinRoutePath(parentPath, childPath) {
  if (!childPath) return parentPath || '/';
  if (childPath.startsWith('/')) return (`/${childPath}`).replace(/\/+/g, '/') || '/';
  const base = !parentPath || parentPath === '/' ? '' : parentPath;
  return `${base}/${childPath}`.replace(/\/+/g, '/');
}

function extractRoutes() {
  const appFile = path.join(frontendRoot, 'src', 'App.tsx');
  const sourceFile = parseSource(appFile);
  const components = new Map();

  function registerLazy(name, source, importedName) {
    components.set(name, { source, imported: importedName ?? name, lazy: true });
  }

  for (const statement of sourceFile.statements) {
    if (ts.isImportDeclaration(statement) && ts.isStringLiteral(statement.moduleSpecifier)) {
      const source = resolveImportFile(appFile, statement.moduleSpecifier.text) ?? statement.moduleSpecifier.text;
      const bindings = statement.importClause?.namedBindings;
      if (bindings && ts.isNamedImports(bindings)) {
        for (const element of bindings.elements) {
          const local = element.name.text;
          const imported = element.propertyName?.text ?? local;
          components.set(local, { source, imported, lazy: false });
        }
      }
    }
    if (ts.isVariableStatement(statement)) {
      for (const declaration of statement.declarationList.declarations) {
        if (!ts.isIdentifier(declaration.name) || !declaration.initializer) continue;
        const name = declaration.name.text;
        const init = declaration.initializer;
        if (!ts.isCallExpression(init)) continue;
        const callee = init.expression.getText(sourceFile);
        if (callee === 'lazyNamed') {
          const importText = init.arguments[0]?.getText(sourceFile) ?? '';
          const importMatch = importText.match(/import\((['"])(.+?)\1\)/);
          const importedName = getStringValue(init.arguments[1]) ?? name;
          if (importMatch) {
            registerLazy(name, resolveImportFile(appFile, importMatch[2]) ?? importMatch[2], importedName);
          }
        }
      }
    }
  }

  const routes = [];
  const guardTags = new Set(['RequireAuth', 'RequireTenantAccess', 'RequirePlatformAdmin', 'RequirePermission']);
  const layoutTags = new Set(['TenantLayout', 'TenantSstLayout']);

  function guardFromJsx(info) {
    if (info.tag === 'RequireAuth') return { type: 'auth' };
    if (info.tag === 'RequireTenantAccess') return { type: 'tenant_access' };
    if (info.tag === 'RequirePlatformAdmin') return { type: 'platform_admin' };
    if (info.tag === 'RequirePermission') {
      const permissionAttr = getJsxAttribute(info.opening, 'permission');
      const permissionExpr = getJsxAttributeExpression(permissionAttr);
      const permissions = literalArrayStrings(permissionExpr);
      const mode = getJsxAttributeString(getJsxAttribute(info.opening, 'mode')) ?? 'any';
      const extraAttr = getJsxAttribute(info.opening, 'extra');
      const guard = {
        type: 'permission',
        ...(mode === 'all' ? { allOf: permissions } : { anyOf: permissions }),
        ...(permissions.length === 0 ? { permission: 'custom_extra' } : {}),
      };
      if (extraAttr) {
        guard.extra = extraAttr.getText(sourceFile).replace(/\s+/g, ' ').slice(0, 240);
      }
      return guard;
    }
    return null;
  }

  function addRoute(entry) {
    routes.push({
      ...entry,
      guards: entry.guards ?? [],
      layouts: entry.layouts ?? [],
    });
  }

  function redirectTargetForHelper(info) {
    if (info.tag === 'LegacyStandardRedirect') {
      return '/app/sst?seccion=estandares&estandar=:code';
    }
    if (info.tag === 'LegacySstCaseRedirect') {
      return '/app/sst/comunicacion?caso=:id';
    }
    if (info.tag === 'LegacyMatrixRedirect') {
      return '/app/sst/riesgos?seccion=matrices&matriz=:id';
    }
    const to = getJsxAttributeString(getJsxAttribute(info.opening, 'to')) ?? null;
    if (info.tag === 'LegacyParamRedirect' && to) {
      const queryParam = getJsxAttributeString(getJsxAttribute(info.opening, 'queryParam'));
      const routeParam = getJsxAttributeString(getJsxAttribute(info.opening, 'routeParam'));
      if (queryParam || routeParam) {
        return `${to}?${queryParam || routeParam}=:${routeParam || 'param'}`;
      }
    }
    if (info.tag === 'LegacyRedirect' && to) {
      const section = getJsxAttributeString(getJsxAttribute(info.opening, 'section'));
      return section ? `${to}?seccion=${section}` : to;
    }
    return to;
  }

  const legacyRedirectTags = new Set([
    'LegacyRedirect',
    'LegacyParamRedirect',
    'LegacyStandardRedirect',
    'LegacyMatrixRedirect',
    'LegacySstCaseRedirect',
  ]);

  function visitRoute(routeNode, parentPath, state) {
    const opening = getRouteOpening(routeNode);
    const pathAttr = getJsxAttribute(opening, 'path');
    const pathValue = pathAttr ? getJsxAttributeString(pathAttr) : null;
    const isIndex = Boolean(getJsxAttribute(opening, 'index'));
    const fullPath = joinRoutePath(parentPath, pathValue ?? '');
    const elementAttr = getJsxAttribute(opening, 'element');
    const info = elementAttr ? jsxInfoFromAttribute(elementAttr) : null;
    const children = directRouteChildren(routeNode);

    if (info && legacyRedirectTags.has(info.tag)) {
      addRoute({
        path: fullPath,
        type: 'redirect',
        redirectTo: redirectTargetForHelper(info),
        guards: state.guards,
        layouts: state.layouts,
        ...(isIndex ? { index: true } : {}),
      });
      return;
    }

    if (info?.tag === 'Navigate') {
      const redirectTo = getJsxAttributeString(getJsxAttribute(info.opening, 'to'));
      addRoute({
        path: fullPath,
        type: 'redirect',
        redirectTo,
        guards: state.guards,
        layouts: state.layouts,
        ...(isIndex ? { index: true } : {}),
      });
      return;
    }

    if (info && guardTags.has(info.tag)) {
      const guard = guardFromJsx(info);
      const nextState = {
        guards: guard ? [...state.guards, guard] : state.guards,
        layouts: state.layouts,
      };
      children.forEach((child) => visitRoute(child, fullPath, nextState));
      return;
    }

    if (info && layoutTags.has(info.tag)) {
      const layoutName = info.tag === 'TenantSstLayout' ? 'sst' : 'tenant';
      const nextState = {
        guards: state.guards,
        layouts: unique([...state.layouts, layoutName]),
      };
      children.forEach((child) => visitRoute(child, fullPath, nextState));
      return;
    }

    if (info) {
      const component = components.get(info.tag);
      addRoute({
        path: fullPath,
        type: 'page',
        component: info.tag,
        source: component?.source ?? null,
        lazy: component?.lazy ?? false,
        guards: state.guards,
        layouts: state.layouts,
        ...(isIndex ? { index: true } : {}),
      });
    } else if (children.length === 0) {
      addRoute({
        path: fullPath,
        type: 'layout',
        guards: state.guards,
        layouts: state.layouts,
        ...(isIndex ? { index: true } : {}),
      });
    }

    children.forEach((child) => visitRoute(child, fullPath, state));
  }

  let routesRoot = null;
  walk(sourceFile, (node) => {
    if (!routesRoot && ts.isJsxElement(node) && jsxTagName(node.openingElement) === 'Routes') {
      routesRoot = node;
    }
  });
  if (routesRoot) {
    directRouteChildren(routesRoot).forEach((route) => visitRoute(route, '', { guards: [], layouts: [] }));
  }

  const normalized = routes.map((route) => {
    const access = route.layouts.includes('tenant')
      ? route.guards.some((guard) => guard.type === 'platform_admin')
        ? 'platform_admin'
        : 'tenant'
      : route.guards.some((guard) => guard.type === 'auth')
        ? 'authenticated'
        : 'public';
    const permissions = unique(
      route.guards.flatMap((guard) => [...(guard.allOf ?? []), ...(guard.anyOf ?? [])]),
    );
    return {
      ...route,
      access,
      permissions,
    };
  });

  normalized.sort((a, b) => a.path.localeCompare(b.path) || a.type.localeCompare(b.type) || (a.component ?? '').localeCompare(b.component ?? ''));
  return { source: 'frontend/src/App.tsx', routes: normalized };
}

/* -------------------------------------------------------------------------- */
/* 3. Navegación (TenantLayout.tsx)                                           */
/* -------------------------------------------------------------------------- */

function extractNavigation() {
  const file = path.join(frontendRoot, 'src', 'features', 'tenant', 'TenantLayout.tsx');
  const sourceFile = parseSource(file);
  const groups = [];
  const looseLinks = [];
  const seenGroup = new Set();
  const seenLink = new Set();

  function collectLinks(node, acc) {
    if (!node) return;
    if (ts.isObjectLiteralExpression(node)) {
      const toProp = getPropertyInitializer(node, 'to');
      const labelProp = getPropertyInitializer(node, 'label');
      const toValues = possibleStringValues(toProp);
      const labelValues = possibleStringValues(labelProp);
      if (toValues.length > 0 && labelValues.length > 0) {
        const total = Math.max(toValues.length, labelValues.length);
        for (let index = 0; index < total; index += 1) {
          acc.push({
            to: toValues[Math.min(index, toValues.length - 1)],
            label: labelValues[Math.min(index, labelValues.length - 1)],
          });
        }
        return;
      }
    }
    ts.forEachChild(node, (child) => collectLinks(child, acc));
  }

  function possibleStringValues(node) {
    const value = unwrapExpression(node);
    if (!value) return [];
    const direct = getStringValue(value);
    if (direct) return [direct];
    if (ts.isConditionalExpression(value)) {
      return unique([...possibleStringValues(value.whenTrue), ...possibleStringValues(value.whenFalse)]);
    }
    return [];
  }

  walk(sourceFile, (node) => {
    if (ts.isObjectLiteralExpression(node)) {
      const id = getStringValue(getPropertyInitializer(node, 'id'));
      const label = getStringValue(getPropertyInitializer(node, 'label'));
      const items = getPropertyInitializer(node, 'items');
      if (id && label && items && ts.isArrayLiteralExpression(items)) {
        const links = [];
        collectLinks(items, links);
        const key = `${id}|${label}|${links.map((link) => link.to).join(',')}`;
        if (links.length > 0 && !seenGroup.has(key)) {
          seenGroup.add(key);
          groups.push({ id, label, links });
        }
      }
      const toValues = possibleStringValues(getPropertyInitializer(node, 'to'));
      const linkLabelValues = possibleStringValues(getPropertyInitializer(node, 'label'));
      if (toValues.length > 0 && linkLabelValues.length > 0) {
        const total = Math.max(toValues.length, linkLabelValues.length);
        for (let index = 0; index < total; index += 1) {
          const to = toValues[Math.min(index, toValues.length - 1)];
          const linkLabel = linkLabelValues[Math.min(index, linkLabelValues.length - 1)];
          if (!to || !linkLabel) continue;
          const key = `${to}|${linkLabel}`;
          if (!seenLink.has(key)) {
            seenLink.add(key);
            looseLinks.push({ to, label: linkLabel });
          }
        }
      }
    }
  });

  return {
    source: 'frontend/src/features/tenant/TenantLayout.tsx',
    groups,
    links: looseLinks,
  };
}

/* -------------------------------------------------------------------------- */
/* 4. Endpoints frontend (RTK Query)                                          */
/* -------------------------------------------------------------------------- */

function resolveTemplateText(expression, sourceFile) {
  const value = unwrapExpression(expression);
  if (!value) return null;
  if (ts.isStringLiteral(value) || ts.isNoSubstitutionTemplateLiteral(value)) return value.text;
  if (ts.isTemplateExpression(value)) {
    let out = value.head.text;
    for (const span of value.templateSpans) {
      const raw = span.expression.getText(sourceFile).trim();
      const clean = raw.length > 36 ? 'param' : raw;
      out += `{${clean}}${span.literal.text}`;
    }
    return out;
  }
  if (ts.isBinaryExpression(value) && value.operatorToken.kind === ts.SyntaxKind.PlusToken) {
    const left = resolveTemplateText(value.left, sourceFile) ?? '{expr}';
    const right = resolveTemplateText(value.right, sourceFile) ?? '{expr}';
    return left + right;
  }
  return null;
}

function resolveRequestInfo(expression, kind, sourceFile) {
  const value = unwrapExpression(expression);
  if (!value) return { url: '{unknown}', method: kind === 'mutation' ? 'POST' : 'GET' };
  if (ts.isArrowFunction(value) || ts.isFunctionExpression(value)) {
    if (ts.isBlock(value.body)) {
      const returnStmt = value.body.statements.find((statement) => ts.isReturnStatement(statement));
      return resolveRequestInfo(returnStmt?.expression, kind, sourceFile);
    }
    return resolveRequestInfo(value.body, kind, sourceFile);
  }
  if (ts.isObjectLiteralExpression(value)) {
    const urlProp = getPropertyInitializer(value, 'url');
    const url = resolveTemplateText(urlProp, sourceFile) ?? '{unknown}';
    const methodProp = getPropertyInitializer(value, 'method');
    const method = getStringValue(methodProp) ?? (kind === 'mutation' ? 'POST' : 'GET');
    const paramsProp = getPropertyInitializer(value, 'params');
    const bodyProp = getPropertyInitializer(value, 'body');
    return {
      url,
      method: method.toUpperCase(),
      ...(paramsProp ? { hasParams: true } : {}),
      ...(bodyProp ? { hasBody: true } : {}),
    };
  }
  if (ts.isConditionalExpression(value)) {
    const whenTrue = resolveRequestInfo(value.whenTrue, kind, sourceFile);
    const whenFalse = resolveRequestInfo(value.whenFalse, kind, sourceFile);
    return {
      url: whenTrue.url === whenFalse.url ? whenTrue.url : `${whenTrue.url}|${whenFalse.url}`,
      method: whenTrue.method,
    };
  }
  if (ts.isCallExpression(value)) {
    // fetchBaseQuery u otro helper: intenta recuperar literales /v1/... del texto.
    const text = value.getText(sourceFile);
    const match = text.match(/\/v1\/[^'"`\s)]+/);
    const url = resolveTemplateText(value, sourceFile) ?? match?.[0];
    if (url) return { url, method: kind === 'mutation' ? 'POST' : 'GET' };
  }
  if (ts.isIdentifier(value) || ts.isPropertyAccessExpression(value)) {
    return { url: `{${value.getText(sourceFile)}}`, method: kind === 'mutation' ? 'POST' : 'GET' };
  }
  const resolved = resolveTemplateText(value, sourceFile);
  if (resolved) return { url: resolved, method: kind === 'mutation' ? 'POST' : 'GET' };
  return { url: `{${value.getText(sourceFile).slice(0, 60)}}`, method: kind === 'mutation' ? 'POST' : 'GET' };
}

function collectTags(expression, sourceFile) {
  const value = unwrapExpression(expression);
  if (!value) return [];
  if (ts.isArrayLiteralExpression(value)) {
    return unique(value.elements.flatMap((element) => collectTags(element, sourceFile)));
  }
  if (ts.isArrowFunction(value) || ts.isFunctionExpression(value)) {
    if (ts.isBlock(value.body)) {
      return unique(value.body.statements.flatMap((statement) => collectTags(statement, sourceFile)));
    }
    return collectTags(value.body, sourceFile);
  }
  if (ts.isObjectLiteralExpression(value)) {
    const type = getStringValue(getPropertyInitializer(value, 'type'));
    return type ? [type] : [];
  }
  if (ts.isConditionalExpression(value)) {
    return unique([...collectTags(value.whenTrue, sourceFile), ...collectTags(value.whenFalse, sourceFile)]);
  }
  const literal = getStringValue(value);
  if (literal) return [literal];
  if (ts.isCallExpression(value)) {
    return unique(value.arguments.flatMap((argument) => collectTags(argument, sourceFile)));
  }
  return [];
}

function endpointScope(url) {
  if (url.startsWith('/v1/platform')) return 'platform';
  if (url.startsWith('/v1/public')) return 'public';
  if (url.startsWith('/v1/auth')) return 'auth';
  if (url.startsWith('/v1/tenant')) return 'tenant';
  return 'other';
}

function endpointArea(url) {
  const segments = url.split(/[?#]/)[0].split('/').filter(Boolean);
  if (!segments.includes('v1')) return segments[0] ?? 'root';
  const index = segments.indexOf('v1');
  const scope = segments[index + 1] ?? 'other';
  if (scope === 'tenant') {
    const next = segments[index + 2] ?? '';
    if (['sst', 'th'].includes(next)) return next;
    return 'tenant';
  }
  return scope;
}

function extractFrontendEndpoints() {
  const files = [
    path.join(frontendRoot, 'src', 'features', 'api', 'tenantApi.ts'),
    path.join(frontendRoot, 'src', 'features', 'api', 'platformApi.ts'),
  ];
  const endpoints = [];
  for (const file of files) {
    const sourceFile = parseSource(file, ts.ScriptKind.TS);
    walk(sourceFile, (node) => {
      if (ts.isImportDeclaration(node) && ts.isStringLiteral(node.moduleSpecifier)) {
        // Sigue los módulos que realmente componen la API, sin contar archivos huérfanos.
        const spec = node.moduleSpecifier.text;
        if (path.basename(file) === 'tenantApi.ts' && spec.startsWith('./tenant/')) {
          const target = path.resolve(path.dirname(file), spec + '.ts');
          if (!files.includes(target)) files.push(target);
        }
        return;
      }
      const inline = ts.isPropertyAssignment(node) && propertyNameText(node.name) === 'endpoints';
      const factory = ts.isVariableDeclaration(node) && ts.isIdentifier(node.name)
        && node.name.text.endsWith('Endpoints') && node.initializer;
      if (!inline && !factory) return;
      const fn = unwrapExpression(node.initializer);
      let bodyObject = null;
      if (ts.isArrowFunction(fn) || ts.isFunctionExpression(fn)) {
        if (ts.isBlock(fn.body)) {
          const returnStmt = fn.body.statements.find((statement) => ts.isReturnStatement(statement));
          bodyObject = unwrapExpression(returnStmt?.expression);
        } else {
          bodyObject = unwrapExpression(fn.body);
        }
      }
      if (!bodyObject || !ts.isObjectLiteralExpression(bodyObject)) return;
      for (const property of bodyObject.properties) {
        if (!ts.isPropertyAssignment(property)) continue;
        const name = propertyNameText(property.name);
        const call = unwrapExpression(property.initializer);
        if (!name || !call || !ts.isCallExpression(call)) continue;
        const callee = call.expression.getText(sourceFile);
        const kind = callee.endsWith('.mutation') ? 'mutation' : callee.endsWith('.query') ? 'query' : null;
        if (!kind) continue;
        const config = unwrapExpression(call.arguments[0]);
        if (!config || !ts.isObjectLiteralExpression(config)) continue;
        const queryProp = getPropertyInitializer(config, 'query');
        const request = resolveRequestInfo(queryProp, kind, sourceFile);
        const provides = getPropertyInitializer(config, 'providesTags');
        const invalidates = getPropertyInitializer(config, 'invalidatesTags');
        endpoints.push({
          name,
          kind,
          method: request.method,
          path: request.url,
          scope: endpointScope(request.url),
          area: endpointArea(request.url),
          providesTags: provides ? collectTags(provides, sourceFile) : [],
          invalidatesTags: invalidates ? collectTags(invalidates, sourceFile) : [],
          ...(request.hasParams ? { hasParams: true } : {}),
          ...(request.hasBody ? { hasBody: true } : {}),
          source: rel(file),
          line: lineOf(sourceFile, property),
        });
      }
    });
  }
  endpoints.sort((a, b) => a.path.localeCompare(b.path) || a.method.localeCompare(b.method) || a.name.localeCompare(b.name));
  return endpoints;
}

/* -------------------------------------------------------------------------- */
/* 5. Endpoints backend y prefijos                                            */
/* -------------------------------------------------------------------------- */

function extractBackendRouteRegistrations() {
  const appFile = path.join(repoRoot, 'backend', 'src', 'app.ts');
  const sourceFile = parseSource(appFile, ts.ScriptKind.TS);
  const imports = new Map();
  for (const statement of sourceFile.statements) {
    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) continue;
    const source = statement.moduleSpecifier.text;
    const clause = statement.importClause;
    if (!clause) continue;
    if (clause.name) imports.set(clause.name.text, source);
    if (clause.namedBindings && ts.isNamespaceImport(clause.namedBindings)) {
      imports.set(clause.namedBindings.name.text, source);
    }
  }
  const prefixes = [];
  walk(sourceFile, (node) => {
    if (!ts.isCallExpression(node)) return;
    if (!ts.isPropertyAccessExpression(node.expression) || node.expression.name.text !== 'register') return;
    const routeName = node.arguments[0]?.getText(sourceFile);
    if (!routeName) return;
    const options = unwrapExpression(node.arguments[1]);
    const prefix = options && ts.isObjectLiteralExpression(options)
      ? getStringValue(getPropertyInitializer(options, 'prefix'))
      : null;
    const importSpec = imports.get(routeName);
    let source = null;
    if (importSpec?.startsWith('.')) {
      const base = path.resolve(path.dirname(appFile), importSpec);
      const candidates = [base, base.replace(/\.js$/, '.ts'), `${base}.ts`, path.join(base, 'index.ts')];
      for (const candidate of candidates) {
        if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
          source = rel(candidate);
          break;
        }
      }
    } else if (importSpec) {
      source = `backend/src/routes/${routeName}.ts`;
    }
    prefixes.push({
      module: routeName,
      source,
      prefix: prefix ?? '',
      line: lineOf(sourceFile, node),
    });
  });
  return { source: 'backend/src/app.ts', registrations: prefixes };
}

function extractBackendEndpoints(registrations) {
  const prefixBySource = new Map(registrations.map((entry) => [entry.source, entry.prefix]));
  const routeFiles = listFiles(path.join(repoRoot, 'backend', 'src', 'routes'), (abs, name) => name.endsWith('.ts'));
  const endpoints = [];
  const httpMethods = new Set(['get', 'post', 'put', 'patch', 'delete', 'head', 'options']);

  for (const file of routeFiles) {
    const sourceFile = parseSource(file, ts.ScriptKind.TS);
    const prefix = prefixBySource.get(rel(file)) ?? '';
    walk(sourceFile, (node) => {
      if (!ts.isCallExpression(node)) return;
      if (!ts.isPropertyAccessExpression(node.expression)) return;
      const method = node.expression.name.text.toLowerCase();
      if (!httpMethods.has(method)) return;
      const firstArg = node.arguments[0];
      const rawPath = firstArg ? getStringValue(firstArg) : null;
      if (!rawPath || !rawPath.startsWith('/')) return;
      const guardTexts = node.arguments
        .slice(1, -1)
        .map((argument) => argument.getText(sourceFile).replace(/\s+/g, ' '));
      const guards = [];
      for (const text of guardTexts) {
        for (const match of text.matchAll(/tenant(?:Db|DbAny)?Guard\(\s*['"]([a-z][a-z0-9_.]+)['"]/g)) {
          guards.push(match[1]);
        }
        for (const match of text.matchAll(/tenantDbAnyGuard\(\s*\[([^\]]+)\]/g)) {
          for (const permission of match[1].matchAll(/['"]([a-z][a-z0-9_.]+)['"]/g)) guards.push(permission[1]);
        }
        if (/tenantSessionGuard\(/.test(text)) guards.push('tenant_session');
        if (/authenticate\b/.test(text)) guards.push('authenticated');
        if (/platformGuard|requirePlatformAdmin|platformAdmin/i.test(text)) guards.push('platform_admin');
        if (/requireTenant\b|tenantContextGuard/.test(text)) guards.push('tenant');
      }
      const fullPath =
        rawPath.startsWith('/v1/') || rawPath.startsWith('/health') || rawPath.startsWith('/public')
          ? rawPath
          : `${prefix}${rawPath}`;
      endpoints.push({
        method: method.toUpperCase(),
        path: fullPath,
        guards: unique(guards),
        guardExpressions: guardTexts,
        scope: endpointScope(fullPath),
        area: endpointArea(fullPath),
        source: rel(file),
        line: lineOf(sourceFile, node),
      });
    });
  }
  endpoints.sort((a, b) => a.path.localeCompare(b.path) || a.method.localeCompare(b.method));
  return endpoints;
}

/* -------------------------------------------------------------------------- */
/* 6. Base de datos (migraciones SQL)                                         */
/* -------------------------------------------------------------------------- */

function stripSqlComments(sql) {
  return sql
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/--[^\n\r]*/g, ' ');
}

function extractBalancedParens(text, openIndex) {
  let depth = 0;
  let inSingle = false;
  let inDouble = false;
  for (let index = openIndex; index < text.length; index += 1) {
    const char = text[index];
    const prev = text[index - 1];
    if (char === "'" && !inDouble && prev !== '\\') {
      if (inSingle && text[index + 1] === "'") {
        index += 1;
        continue;
      }
      inSingle = !inSingle;
      continue;
    }
    if (char === '"' && !inSingle && prev !== '\\') {
      inDouble = !inDouble;
      continue;
    }
    if (inSingle || inDouble) continue;
    if (char === '(') depth += 1;
    if (char === ')') {
      depth -= 1;
      if (depth === 0) return { inner: text.slice(openIndex + 1, index), end: index };
    }
  }
  return null;
}

function splitTopLevel(text, separator = ',') {
  const parts = [];
  let start = 0;
  let depth = 0;
  let inSingle = false;
  let inDouble = false;
  for (let index = 0; index < text.length; index += 1) {
    const char = text[index];
    if (char === "'" && !inDouble && text[index - 1] !== '\\') {
      if (inSingle && text[index + 1] === "'") {
        index += 1;
        continue;
      }
      inSingle = !inSingle;
      continue;
    }
    if (char === '"' && !inSingle && text[index - 1] !== '\\') {
      inDouble = !inDouble;
      continue;
    }
    if (inSingle || inDouble) continue;
    if (char === '(') depth += 1;
    else if (char === ')') depth -= 1;
    else if (char === separator && depth === 0) {
      parts.push(text.slice(start, index));
      start = index + 1;
    }
  }
  parts.push(text.slice(start));
  return parts;
}

function normalizeIdentifier(raw) {
  return raw.replace(/"/g, '').trim().toLowerCase();
}

function parseColumnDefinition(part) {
  const trimmed = part.trim();
  if (!trimmed) return null;
  if (/^(constraint|primary\s+key|unique|check|foreign\s+key|exclude|like)\b/i.test(trimmed)) return null;
  const match = trimmed.match(/^("?[a-zA-Z_][\w]*"?)\s+([\s\S]+)$/);
  if (!match) return null;
  const name = normalizeIdentifier(match[1]);
  const rest = match[2].trim();
  const stopMatch = rest.match(
    /\b(not\s+null|default|primary\s+key|references|unique|check|constraint|collate|generated)\b/i,
  );
  const type = (stopMatch ? rest.slice(0, stopMatch.index) : rest)
    .replace(/\s+/g, ' ')
    .replace(/,$/, '')
    .trim();
  return {
    name,
    type,
    raw: trimmed.replace(/\s+/g, ' ').slice(0, 400),
  };
}

function extractDatabase() {
  const migrationsDir = path.join(repoRoot, 'supabase', 'migrations');
  const migrationFiles = listFiles(migrationsDir, (abs, name) => name.endsWith('.sql'));
  const tables = new Map();
  const bucketMap = new Map();
  const declaredSchemas = new Set();

  for (const file of migrationFiles) {
    const raw = readText(file);
    const sql = stripSqlComments(raw);
    const source = rel(file);
    for (const schemaMatch of sql.matchAll(/create\s+schema\s+(?:if\s+not\s+exists\s+)?([a-zA-Z_][\w]*)/gi)) {
      declaredSchemas.add(schemaMatch[1].toLowerCase());
    }

    const createRe = /create\s+table\s+(?:if\s+not\s+exists\s+)?((?:"?[a-zA-Z_][\w]*"?\.)?"?[a-zA-Z_][\w]*"?)\s*\(/gi;
    let match;
    while ((match = createRe.exec(sql))) {
      const openIndex = match.index + match[0].length - 1;
      const balanced = extractBalancedParens(sql, openIndex);
      if (!balanced) continue;
      const rawName = match[1];
      const parts = rawName.split('.');
      const schema = normalizeIdentifier(parts.length > 1 ? parts[0] : 'public');
      const name = normalizeIdentifier(parts.length > 1 ? parts[1] : parts[0]);
      const qualified = `${schema}.${name}`;
      const columns = splitTopLevel(balanced.inner)
        .map(parseColumnDefinition)
        .filter(Boolean);
      const existing = tables.get(qualified);
      if (existing) {
        for (const column of columns) {
          if (!existing.columns.some((item) => item.name === column.name)) existing.columns.push(column);
        }
        if (!existing.sources.includes(source)) existing.sources.push(source);
      } else {
        tables.set(qualified, {
          schema,
          name,
          qualifiedName: qualified,
          columns,
          rls: false,
          sources: [source],
        });
      }
      createRe.lastIndex = balanced.end + 1;
    }

    const alterAddRe =
      /alter\s+table\s+(?:if\s+exists\s+)?(?:only\s+)?((?:"?[a-zA-Z_][\w]*"?\.)?"?[a-zA-Z_][\w]*"?)\s+([\s\S]*?);/gi;
    while ((match = alterAddRe.exec(sql))) {
      const rawName = match[1].replace(/"/g, '');
      const qualified = rawName.includes('.') ? rawName.toLowerCase() : `public.${rawName.toLowerCase()}`;
      const table = tables.get(qualified);
      if (!table) continue;
      const actions = splitTopLevel(match[2]);
      for (const action of actions) {
        if (/enable\s+row\s+level\s+security/i.test(action)) table.rls = true;
        const addMatch = action.trim().match(/^add\s+(?:column\s+)?(?:if\s+not\s+exists\s+)?(.+)$/i);
        if (addMatch) {
          const column = parseColumnDefinition(addMatch[1]);
          if (column && !table.columns.some((item) => item.name === column.name)) {
            table.columns.push(column);
          }
        }
      }
    }

    const bucketRe =
      /\(\s*'([^']+)'\s*,\s*'[^']+'\s*,\s*(true|false)\s*,\s*(\d+)\s*,\s*ARRAY\[([^\]]*)\]/gi;
    while ((match = bucketRe.exec(sql))) {
      const name = match[1];
      if (!bucketMap.has(name)) {
        bucketMap.set(name, {
          name,
          public: match[2] === 'true',
          fileSizeLimitBytes: Number(match[3]),
          allowedMimeTypes: unique([...match[4].matchAll(/'([^']+)'/g)].map((item) => item[1])),
          source,
        });
      }
    }
  }

  const tableList = [...tables.values()].sort((a, b) => a.qualifiedName.localeCompare(b.qualifiedName));
  const schemas = {};
  for (const table of tableList) {
    if (!schemas[table.schema]) schemas[table.schema] = { tables: 0, rlsEnabled: 0 };
    schemas[table.schema].tables += 1;
    if (table.rls) schemas[table.schema].rlsEnabled += 1;
  }

  for (const table of tableList) {
    // En Supabase las tablas de `public` suelen recibir RLS por defecto; se
    // informa solo lo que declaran explícitamente las migraciones.
    table.columnCount = table.columns.length;
  }

  return {
    source: 'supabase/migrations/*.sql',
    migrationFiles: migrationFiles.length,
    firstMigration: migrationFiles.length ? path.basename(migrationFiles[0]) : null,
    lastMigration: migrationFiles.length ? path.basename(migrationFiles[migrationFiles.length - 1]) : null,
    declaredSchemas: [...declaredSchemas].sort(),
    schemas,
    tables: tableList,
    storageBuckets: [...bucketMap.values()].sort((a, b) => a.name.localeCompare(b.name)),
  };
}

/* -------------------------------------------------------------------------- */
/* 7. Permisos y roles                                                        */
/* -------------------------------------------------------------------------- */

function extractRolesAndPermissions(routes, backendEndpoints) {
  const permissionInfo = new Map();
  const roleInfo = new Map();
  const deletedPermissions = new Set();
  const migrationsDir = path.join(repoRoot, 'supabase', 'migrations');
  const migrationFiles = listFiles(migrationsDir, (abs, name) => name.endsWith('.sql'));

  function addPermission(code, info = {}) {
    if (!code || !/^[a-z][a-z0-9_]*(\.[a-z][a-z0-9_]+)+$/.test(code)) return;
    const existing = permissionInfo.get(code) ?? { code, sources: [] };
    for (const [key, value] of Object.entries(info)) {
      if (key === 'sources') {
        for (const source of value) if (!existing.sources.includes(source)) existing.sources.push(source);
      } else if (existing[key] === undefined && value !== undefined) {
        existing[key] = value;
      }
    }
    permissionInfo.set(code, existing);
  }

  for (const file of migrationFiles) {
    const raw = readText(file);
    const sql = stripSqlComments(raw);
    const source = rel(file);

    const permissionStatements = sql.match(/insert\s+into\s+core\.permissions[\s\S]*?;/gi) ?? [];
    for (const statement of permissionStatements) {
      const tupleRe =
        /\(\s*'([a-z][a-z0-9_.]*)'\s*,\s*'([a-z_]+)'\s*,\s*'([a-z_]+)'\s*,\s*'((?:[^']|'')*)'\s*,\s*'(tenant|site)'\s*,\s*(true|false)\s*\)/g;
      let match;
      while ((match = tupleRe.exec(statement))) {
        addPermission(match[1], {
          module: match[2],
          action: match[3],
          description: match[4].replace(/''/g, "'"),
          scope: match[5],
          isSystem: match[6] === 'true',
          sources: [source],
        });
      }
      const selectRe = /select\s+'([a-z][a-z0-9_.]*)'\s*,/gi;
      while ((match = selectRe.exec(statement))) {
        if (match[1] !== 'membership.create') continue;
        addPermission(match[1], {
          module: 'memberships',
          action: 'create',
          description: 'Crear usuarios y cuentas de acceso de la empresa.',
          scope: 'tenant',
          isSystem: true,
          sources: [source],
        });
      }
    }

    for (const deleteMatch of sql.matchAll(/delete\s+from\s+core\.permissions\s+where\s+code\s*=\s*'([^']+)'/gi)) {
      deletedPermissions.add(deleteMatch[1]);
    }

    const roleStatements = sql.match(/insert\s+into\s+core\.roles[\s\S]*?;/gi) ?? [];
    for (const statement of roleStatements) {
      const roleRe =
        /\(\s*NULL(?:::uuid)?\s*,\s*'([a-z_]+)'\s*,\s*'([^']+)'\s*,\s*'([^']*)'\s*,\s*'([^']+)'(?:::app\.role_scope)?\s*,\s*(true|false)(?:\s*,\s*(true|false))?\s*\)/g;
      let match;
      while ((match = roleRe.exec(statement))) {
        if (!roleInfo.has(match[1])) {
          roleInfo.set(match[1], {
            code: match[1],
            name: match[2],
            description: match[3],
            scope: match[4],
            isSystem: match[5] === 'true',
            isReadOnly: match[6] ? match[6] === 'true' : false,
            sources: [source],
          });
        }
      }
    }
  }

  // Referencias en rutas frontend y guards backend.
  for (const route of routes) {
    for (const permission of route.permissions ?? []) {
      addPermission(permission, { sources: ['frontend/src/App.tsx'] });
    }
    for (const guard of route.guards ?? []) {
      if (guard.type === 'permission') {
        for (const permission of [...(guard.allOf ?? []), ...(guard.anyOf ?? [])]) {
          addPermission(permission, { sources: ['frontend/src/App.tsx'] });
        }
      }
    }
  }
  for (const endpoint of backendEndpoints) {
    for (const permission of endpoint.guards ?? []) {
      if (permission.includes('.') && !['tenant_session', 'authenticated', 'platform_admin'].includes(permission)) {
        addPermission(permission, { sources: ['backend/src/routes/**'] });
      }
    }
  }

  const scanFiles = [
    ...listFiles(path.join(frontendRoot, 'src'), (abs, name) => /\.(ts|tsx)$/.test(name)),
    ...listFiles(path.join(repoRoot, 'backend', 'src'), (abs, name) => /\.(ts|tsx)$/.test(name)),
  ];
  const permissionLike = /[a-z][a-z0-9_]*(?:\.[a-z][a-z0-9_]+)+/g;
  for (const file of scanFiles) {
    const text = readText(file);
    const source = rel(file);
    for (const match of text.matchAll(/permissions\.includes\(\s*['"]([^'"]+)['"]/g)) {
      addPermission(match[1], { sources: [source] });
    }
    for (const match of text.matchAll(/hasPermission\(\s*['"]([^'"]+)['"]/g)) {
      addPermission(match[1], { sources: [source] });
    }
    for (const match of text.matchAll(/tenant(?:Db|DbAny)?Guard\(\s*['"]([^'"]+)['"]/g)) {
      addPermission(match[1], { sources: [source] });
    }
    for (const match of text.matchAll(/tenantDbAnyGuard\(\s*\[([^\]]+)\]/g)) {
      for (const permission of match[1].matchAll(/['"]([a-z][a-z0-9_.]+)['"]/g)) {
        addPermission(permission[1], { sources: [source] });
      }
    }
    for (const match of text.matchAll(/permission=["']([a-z][a-z0-9_.]+(?:\.[a-z][a-z0-9_.]+)*)["']/g)) {
      addPermission(match[1], { sources: [source] });
    }
    void permissionLike;
  }

  for (const permission of deletedPermissions) {
    permissionInfo.delete(permission);
  }

  const permissions = [...permissionInfo.values()]
    .map((permission) => {
      const { sources, ...rest } = permission;
      return {
        ...rest,
        sources: unique(sources).sort(),
        documented: Boolean(rest.description),
      };
    })
    .sort((a, b) => a.code.localeCompare(b.code));

  const roles = [...roleInfo.values()].sort((a, b) => a.code.localeCompare(b.code));

  return {
    roles,
    permissions,
    permissionNotes: [
      'El backend valida permisos con tenantGuard/tenantDbGuard y RLS; el frontend usa RequirePermission como defensa en profundidad.',
      'Los roles del sistema se siembran en migraciones; cada empresa puede crear roles personalizados.',
      'sst.medical.read controla el detalle clínico del EMO; sst.medical.self permite al trabajador ver su propio expediente.',
    ],
  };
}

/* -------------------------------------------------------------------------- */
/* 8. Documentación, pruebas, scripts, variables de entorno                   */
/* -------------------------------------------------------------------------- */

function firstMarkdownSummary(text) {
  const lines = text.split(/\r?\n/);
  let title = null;
  let summary = null;
  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index].trim();
    if (!title && /^#\s+/.test(line)) {
      title = line.replace(/^#\s+/, '').trim();
      continue;
    }
    if (title && line && !line.startsWith('#') && !line.startsWith('>') && !line.startsWith('|') && !line.startsWith('```')) {
      summary = line;
      break;
    }
  }
  return { title: title ?? null, summary };
}

function extractDocs() {
  const files = listFiles(docsDir, (abs, name) => name.endsWith('.md') && !['VAMOSTIO-APP-MAQUINA.md'].includes(name));
  const docs = files.map((file) => {
    const text = readText(file);
    const { title, summary } = firstMarkdownSummary(text);
    return {
      path: rel(file),
      title: title ?? path.basename(file, '.md'),
      summary: summary ? summary.slice(0, 260) : null,
      lines: text.split(/\r?\n/).length,
      bytes: Buffer.byteLength(text, 'utf8'),
      archived: toPosix(rel(file)).includes('/archive/'),
    };
  });
  const readmeFile = path.join(repoRoot, 'README.md');
  const readme = fs.existsSync(readmeFile)
    ? (() => {
        const text = readText(readmeFile);
        const { title, summary } = firstMarkdownSummary(text);
        return {
          path: 'README.md',
          title: title ?? 'README',
          summary: summary ? summary.slice(0, 260) : null,
          lines: text.split(/\r?\n/).length,
          bytes: Buffer.byteLength(text, 'utf8'),
        };
      })()
    : null;
  return { documents: docs, readme };
}

function extractTestName(line) {
  const match = line.match(/^\s*(?:test|it)\(\s*(['"`])(.+?)\1\s*,/);
  return match ? match[2] : null;
}

function extractTests() {
  const e2eDir = path.join(frontendRoot, 'e2e');
  const e2eFiles = listFiles(e2eDir, (abs, name) => name.endsWith('.spec.ts'));
  const e2eSpecs = e2eFiles.map((file) => {
    const text = readText(file);
    const tests = text
      .split(/\r?\n/)
      .map((line) => extractTestName(line))
      .filter(Boolean);
    return { file: rel(file), tests };
  });

  const backendTestDir = path.join(repoRoot, 'backend', 'test');
  const backendTestFiles = listFiles(backendTestDir, (abs, name) => name.endsWith('.test.ts'));
  const backendTests = backendTestFiles.map((file) => {
    const text = readText(file);
    const tests = text
      .split(/\r?\n/)
      .map((line) => extractTestName(line))
      .filter(Boolean);
    return { file: rel(file), tests };
  });

  const unit = backendTests.filter((entry) => !entry.file.includes('/integration/'));
  const integration = backendTests.filter((entry) => entry.file.includes('/integration/'));

  return {
    frontendE2E: {
      directory: 'frontend/e2e',
      specs: e2eSpecs.length,
      tests: e2eSpecs.reduce((total, spec) => total + spec.tests.length, 0),
      files: e2eSpecs,
    },
    backend: {
      directory: 'backend/test',
      unitFiles: unit.length,
      unitTests: unit.reduce((total, entry) => total + entry.tests.length, 0),
      integrationFiles: integration.length,
      integrationTests: integration.reduce((total, entry) => total + entry.tests.length, 0),
      files: backendTests,
    },
  };
}

function extractEnvNames() {
  const files = [
    { target: 'backend', file: path.join(repoRoot, 'backend', '.env.example') },
    { target: 'frontend', file: path.join(frontendRoot, '.env.example') },
  ];
  const result = {};
  for (const { target, file } of files) {
    if (!fs.existsSync(file)) continue;
    const names = [];
    for (const line of readText(file).split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const match = trimmed.match(/^([A-Z][A-Z0-9_]*)=/);
      if (match) names.push(match[1]);
    }
    result[target] = unique(names);
  }
  return result;
}

function extractStack() {
  const frontendPkg = readJson(path.join(frontendRoot, 'package.json'));
  const backendPkg = readJson(path.join(repoRoot, 'backend', 'package.json'));
  return {
    frontend: {
      packageName: frontendPkg.name,
      version: frontendPkg.version,
      runtime: frontendPkg.engines?.node ?? null,
      scripts: frontendPkg.scripts,
      dependencies: frontendPkg.dependencies,
      devDependencies: frontendPkg.devDependencies,
      architecture: 'React + TypeScript + Vite + Redux Toolkit + RTK Query + React Router + Supabase Auth',
    },
    backend: {
      packageName: backendPkg.name,
      version: backendPkg.version,
      runtime: backendPkg.engines?.node ?? null,
      scripts: backendPkg.scripts,
      dependencies: backendPkg.dependencies,
      devDependencies: backendPkg.devDependencies,
      architecture: 'Fastify + TypeScript + Zod + PostgreSQL (Supabase) + RLS + Supabase Storage',
    },
  };
}

function extractRepoCounts() {
  const frontendSrc = listFiles(path.join(frontendRoot, 'src'), (abs, name) => /\.(ts|tsx|css)$/.test(name));
  const backendSrc = listFiles(path.join(repoRoot, 'backend', 'src'), (abs, name) => /\.(ts|tsx)$/.test(name));
  return {
    frontendSourceFiles: frontendSrc.length,
    backendSourceFiles: backendSrc.length,
    frontendFeatures: fs.readdirSync(path.join(frontendRoot, 'src', 'features')).sort(),
    frontendSstFiles: listFiles(path.join(frontendRoot, 'src', 'features', 'tenant', 'sst'), (abs, name) => /\.(ts|tsx)$/.test(name)).length,
    frontendTenantFiles: listFiles(path.join(frontendRoot, 'src', 'features', 'tenant'), (abs, name) => /\.(ts|tsx)$/.test(name)).length,
  };
}

/* -------------------------------------------------------------------------- */
/* 9. Reglas de negocio y arquitectura (resumen curado)                       */
/* -------------------------------------------------------------------------- */

function buildBusinessRules(knowledge) {
  const sst = knowledge.sst;
  const officialIndicators = sst.indicators.catalog
    .filter((item) => item.official)
    .map((item) => ({
      code: item.standardCode,
      indicator: item.indicator,
      formula: item.formula,
      goal: item.goal,
      period: item.period,
      threshold: item.threshold,
      unit:
        item.standardCode === '3.3.4' || item.standardCode === '3.3.5'
          ? 'por cada 100.000 trabajadores'
          : 'porcentaje',
    }));

  return {
    architecture: [
      'Aplicación multiempresa (multi-tenant): cada empresa tiene tenants, sedes, áreas, cargos, colaboradores y roles propios.',
      'Frontend SPA con Vite y RTK Query; el backend Fastify expone /v1 y valida JWT de Supabase Auth.',
      'PostgreSQL con esquemas separados: core (identidad, roles, sedes y configuración), hr (talento humano y selección), sst (SG-SST, salud ocupacional y cumplimiento), nm (turnos y nómina), billing (planes y suscripciones) y audit (bitácora); app y ops contienen funciones y objetos de soporte.',
      'El frontend usa Supabase solo para autenticación y acceso firmado a Storage; los datos de negocio pasan por la API.',
      'El Asistente SST funciona 100 % local en el frontend y reutiliza catálogos, hooks y datos agregados de la empresa.',
    ],
    authAndTenancy: {
      authentication: 'Supabase Auth (JWT). El frontend restaura la sesión y consulta /v1/auth/context.',
      contextFields: [
        'user_id',
        'tenant_id',
        'membership_id',
        'roles',
        'permissions',
        'site_ids',
        'tenant_wide',
        'employee_id',
        'can_review_requests',
        'billing_status',
        'read_only',
        'platform_admin',
      ],
      accessModel: [
        'La API aplica autenticación, contexto de empresa y permisos con guards (tenantGuard, tenantDbGuard, tenantDbAnyGuard y tenantSessionGuard).',
        'RLS refuerza el aislamiento por empresa y sede en PostgreSQL.',
        'read_only bloquea escrituras cuando la suscripción no está activa.',
        'Un colaborador (employee_id) accede a su propio espacio y a recursos propios; los permisos de detalle clínico están separados.',
        'Los auditores del Ministerio tienen permiso sst.audit y solo pueden evaluar estándares y dejar recomendaciones, sin modificar la operación de la empresa.',
      ],
      storageBuckets: 'Ver database.storageBuckets; los buckets privados usan URLs firmadas emitidas por el backend.',
    },
    sst: {
      framework:
        'Decreto 1072 de 2015 (Capítulo 6, Título 4, Parte 2, Libro 2) y Resolución 0312 de 2019 (estándares mínimos, artículos 27, 28 y 30).',
      standardSets: [
        '7 estándares: empresas pequeñas según Resolución 0312 de 2019.',
        '21 estándares: empresas medianas según Resolución 0312 de 2019.',
        '60 estándares: empresas grandes o de mayor riesgo; es el conjunto completo del Mapa PHVA.',
      ],
      selfAssessment: {
        cycles: ['Planear', 'Hacer', 'Verificar', 'Actuar'],
        scoring:
          'Cumple y No aplica reciben el valor máximo del estándar; Parcial y No cumple reciben cero. El resultado es el puntaje ponderado sobre el peso aplicable.',
        ratingBands: [
          { range: '< 60 %', rating: 'crítico', action: 'Plan de mejoramiento inmediato y reporte de avances a la ARL en máximo 3 meses.' },
          { range: '60 % a 85 %', rating: 'moderadamente aceptable', action: 'Plan de mejoramiento y reporte de avances a la ARL en máximo 6 meses.' },
          { range: '> 85 %', rating: 'aceptable', action: 'Mantener la calificación y las evidencias; incluir mejoras en el Plan Anual.' },
        ],
        finalization:
          'La autoevaluación solo se puede finalizar cuando no quedan estándares pendientes; al finalizarla se bloquea la edición y se habilita el reporte.',
      },
      planAndRecords: [
        'El Plan Anual de Trabajo (2.4.1) se administra en su estándar con cronograma mensual, metas, responsables y evidencias.',
        'Planes y mejora (/app/sst/mejora) concentra registros de gestión: capacitaciones, planes, AT/EL, comités, auditorías, inspecciones, mantenimiento, emergencias, proveedores y acciones.',
        'Los eventos AT, EL e incidentes se registran como record_type=atel; el análisis estadístico 3.2.3 no cuenta como evento para indicadores.',
        'Cada empresa define su actividad económica y nivel de riesgo I a V, lo que determina el conjunto de estándares aplicable.',
      ],
      officialIndicators,
      indicatorRules: [
        'Los indicadores 3.3.1 a 3.3.6 son los seis resultados mínimos obligatorios del artículo 30 de la Resolución 0312 de 2019.',
        'Prevalencia e incidencia se expresan por cada 100.000 trabajadores; el resto en porcentaje.',
        'La frecuencia y la severidad usan el número de trabajadores de la autoevaluación más la población adicional; si falta, el máximo de trabajadores del cuadro de turnos.',
        'Prevalencia e incidencia usan el promedio de trabajadores mensuales del cuadro de turnos más la población adicional.',
        'El ausentismo por causa médica suma días de incapacidad ARL y EPS sobre días programados del cuadro de turnos.',
        'La población adicional (independientes, cooperados, estudiantes, trabajadores en misión y contratistas) se registra por conteos en Mediciones sin crear usuarios ni colaboradores.',
        'Los resultados se calculan en vivo y se sincronizan con el estándar 6.1.1; los nueve resultados complementarios del artículo 2.2.4.6.22 se calculan con los datos de proceso, estructura y módulos fuente.',
        'Si no hay datos suficientes se muestra “Por consolidar” o “Sin datos”; nunca se inventa un resultado.',
      ],
      legalCatalogRules: [
        'Solo las normas vigentes, vigentes modificadas y guías técnicas entran al catálogo activo que alimenta la Matriz legal 2.7.1.',
        'Las normas derogadas o reemplazadas se excluyen del catálogo y se explican en la ficha histórica del asistente.',
        'Las novedades reportadas sin confirmación oficial quedan en la cola de verificación y no se presentan como vigentes.',
        'El catálogo revisado el ' + sst.legal.reviewedAt + ' contiene ' + sst.legal.catalog.length + ' normas; la Matriz legal guarda sus propias filas y el usuario agrega las normas desde el catálogo.',
        'Cada norma incluye artículo, requisito, aplicabilidad, responsable, evidencia, fuente oficial y notas de vigencia.',
      ],
      privacy: [
        'El detalle clínico del EMO requiere sst.medical.read; sst.medical.self permite al trabajador ver su propio expediente; sst.medical.status muestra estado sin concepto clínico.',
        'La historia clínica ocupacional es reservada y se custodia por 20 años conforme a la Resolución 1843 de 2025.',
        'El módulo SVE y la batería psicosocial registran resultados agregados, no respuestas individuales ni diagnósticos.',
        'El Asistente SST no envía datos a terceros ni incluye información clínica individual.',
      ],
      conditionalRequirements: ['PESV (Decreto 1252 de 2021 y Resolución 40595 de 2022)', 'Prevención de accidentes en industrias mayores', 'Unidades de producción agropecuaria (UPA)', 'Acreditación en Seguridad y Salud en el Trabajo'],
    },
    humanTalent: {
      scope: 'Vinculación, contratos, afiliaciones, seguridad social, novedades, turnos, nómina, estabilidad laboral, comités, inducción, capacitación y bienestar.',
      topics: knowledge.humanTalent.topics.length,
      note: 'Las fichas de Talento Humano son orientativas y no reemplazan la revisión del abogado laboralista.',
    },
    assistant: {
      name: 'Asistente SST',
      type: 'Asistente interno local determinista (sin proveedor de IA externo)',
      capabilities: [
        'Explicar normativa vigente de SST y Talento Humano con artículo, requisito, evidencia y fuente oficial.',
        'Explicar cómo se hace una tarea en la app: ruta, pasos, botones, permisos y errores frecuentes.',
        'Explicar fórmulas de indicadores y mostrar el resultado actual agregado de la empresa.',
        'Diagnosticar brechas con autoevaluación, plan anual, acciones, riesgos, controles, auditoría y documentos.',
        'Consultar glosario y advertir normas derogadas o pendientes de verificar.',
      ],
      knowledgeSources: [
        'sstLegalCatalog + legalKnowledge (normas, alertas, glosario, obligaciones, fichas históricas, novedades)',
        'standardDefinitions + standardGuidance + standardLegalBasis (60 estándares)',
        'indicatorCatalog (44 indicadores y fórmulas)',
        'appKnowledge (módulos/rutas/pasos/errores + FAQs)',
        'hrKnowledge (14 temas de Talento Humano)',
        'Contexto agregado de la empresa vía hooks existentes (autoevaluación, Dashboard, indicadores)',
      ],
      privacy:
        'Sin API key, sin llamadas de red del asistente, historial en sessionStorage por empresa/usuario, solo datos agregados; no reemplaza médico laboral, abogado ni asesor SST con licencia.',
      ui: 'Botón flotante en todas las pantallas /app, panel lateral accesible, sugerencias contextuales, enlaces internos, fuentes oficiales, copiar respuesta, nueva conversación y cierre con Esc.',
    },
    limits: [
      'No es un dispositivo médico ni una historia clínica; no sustituye al médico laboral.',
      'La normativa es orientativa; antes de una decisión jurídica o visita de inspección se debe confirmar el texto oficial.',
      'Las novedades pendientes de verificación no se presentan como vigentes.',
      'El inventario se genera desde el código; si se agregan rutas, tablas o catálogos, se debe volver a ejecutar el exportador.',
    ],
  };
}

/* -------------------------------------------------------------------------- */
/* 10. Construcción del JSON                                                  */
/* -------------------------------------------------------------------------- */

function buildMachineInventory() {
  const knowledge = loadKnowledgePayload();
  const routeData = extractRoutes();
  const navigation = extractNavigation();
  const frontendEndpoints = extractFrontendEndpoints();
  const backendRegistrations = extractBackendRouteRegistrations();
  const backendEndpoints = extractBackendEndpoints(backendRegistrations.registrations);
  const database = extractDatabase();
  const rolesAndPermissions = extractRolesAndPermissions(routeData.routes, backendEndpoints);
  const docs = extractDocs();
  const tests = extractTests();
  const env = extractEnvNames();
  const stack = extractStack();
  const repo = extractRepoCounts();
  const businessRules = buildBusinessRules(knowledge);

  const guideByRoute = new Map();
  for (const guide of knowledge.sst.assistant.modules) {
    // Varias fichas pueden abrir el mismo mapa (p. ej. mapa-phva y
    // trabajar-estandar); la ruta exacta muestra la ficha principal.
    if (!guideByRoute.has(guide.route)) guideByRoute.set(guide.route, guide);
  }
  const guideRouteAlias = {
    '/app/sst': '/app/sst/cumplimiento/mapa',
    '/app/sst/salud': '/app/sst/salud/emo',
    '/app/sst/direccion': '/app/sst/direccion/politica',
    '/app/comites': '/app/sst/personas/comites',
    '/app/estructura': '/app/sedes',
  };
  const routes = routeData.routes.map((route) => {
    const guide =
      guideByRoute.get(route.path) ??
      guideByRoute.get(guideRouteAlias[route.path] ?? '');
    let guideInfo = null;
    if (guide) {
      guideInfo = { id: guide.id, title: guide.title };
    } else if (/\/sst\/cumplimiento\/estandares\/:code/.test(route.path)) {
      guideInfo = { id: 'trabajar-estandar', title: 'Trabajar un estándar: registro, guía, historial y auditoría' };
    }
    return {
      ...route,
      ...(guideInfo ? { assistantGuide: guideInfo } : {}),
      ...(route.type === 'redirect' ? { redirects: true } : {}),
    };
  });

  const frontendEndpointsByScope = countBy(frontendEndpoints, (item) => item.scope);
  const backendEndpointsByScope = countBy(backendEndpoints, (item) => item.scope);
  const backendEndpointsByArea = countBy(backendEndpoints, (item) => item.area);
  const routesByAccess = countBy(routes, (item) => item.access);
  const routesByType = countBy(routes, (item) => item.type);

  const sst = knowledge.sst;

  const summary = {
    routes: {
      total: routes.length,
      pages: routes.filter((route) => route.type === 'page').length,
      redirects: routes.filter((route) => route.type === 'redirect').length,
      guarded: routes.filter((route) => route.permissions.length > 0).length,
      byAccess: routesByAccess,
      byType: routesByType,
    },
    navigationGroups: navigation.groups.length,
    frontendApiEndpoints: frontendEndpoints.length,
    frontendApiByScope: frontendEndpointsByScope,
    backendEndpoints: backendEndpoints.length,
    backendByScope: backendEndpointsByScope,
    databaseTables: database.tables.length,
    databaseSchemas: Object.keys(database.schemas).length,
    migrations: database.migrationFiles,
    storageBuckets: database.storageBuckets.length,
    roles: rolesAndPermissions.roles.length,
    permissions: rolesAndPermissions.permissions.length,
    sstStandards: sst.standards.length,
    sstComponents: sst.components.length,
    indicators: sst.indicators.catalog.length,
    officialIndicators: sst.indicators.officialMinimumCount,
    complementaryResultIndicators: sst.indicators.complementaryResultCount,
    legalCatalog: sst.legal.catalog.length,
    legalAlerts: sst.legal.alerts.length,
    glossary: sst.legal.glossary.length,
    legalObligations: sst.legal.obligations.length,
    legalTopics: sst.legal.topics.length,
    hrTopics: sst.assistant.hrTopics.length,
    assistantModules: sst.assistant.modules.length,
    assistantFaqs: sst.assistant.faqs.length,
    requiredDocuments: sst.documentaryRequirements.requiredDocuments.length,
    docs: docs.documents.length,
    frontendE2ESpecs: tests.frontendE2E.specs,
    frontendE2ETests: tests.frontendE2E.tests,
    backendUnitTestFiles: tests.backend.unitFiles,
    backendUnitTests: tests.backend.unitTests,
    backendIntegrationTestFiles: tests.backend.integrationFiles,
    backendIntegrationTests: tests.backend.integrationTests,
  };

  const json = {
    schema: 'vamostio.app-machine',
    schemaVersion,
    title: 'VAMOSTIO · inventario completo de la aplicación legible por máquina',
    language: 'es-CO',
    generatedAt: new Date().toISOString(),
    generator: 'frontend/scripts/export-app-machine.mjs',
    generatorDataScript: 'frontend/scripts/export-app-machine.data.ts',
    notice:
      'Archivo generado automáticamente desde el código y las migraciones. No contiene secretos ni datos reales de empresas. No editar a mano: ejecutar `npm run export:app-machine` en frontend.',
    summary,
    application: {
      name: 'VAMOSTIO',
      productName: 'OPTIMUS',
      description:
        'Plataforma multiempresa de gestión de Talento Humano, Seguridad y Salud en el Trabajo (SG-SST), nómina/turnos y cumplimiento jurídico para empresas colombianas.',
      stack,
      repository: {
        ...repo,
        docs: docs.documents.length,
        migrations: database.migrationFiles,
      },
      scripts: {
        exportAppMachine: 'node frontend/scripts/export-app-machine.mjs',
        frontend: stack.frontend.scripts,
        backend: stack.backend.scripts,
      },
      environmentVariables: env,
    },
    routes,
    navigation,
    frontendApi: {
      sourceFiles: [...new Set(['frontend/src/features/api/tenantApi.ts', ...frontendEndpoints.map((item) => item.source)])].sort(),
      count: frontendEndpoints.length,
      byScope: frontendEndpointsByScope,
      endpoints: frontendEndpoints,
    },
    backendApi: {
      registrations: backendRegistrations,
      count: backendEndpoints.length,
      byScope: backendEndpointsByScope,
      byArea: backendEndpointsByArea,
      endpoints: backendEndpoints,
    },
    database,
    accessControl: rolesAndPermissions,
    sst,
    humanTalent: knowledge.humanTalent,
    businessRules,
    sstAssistant: {
      ...businessRules.assistant,
      ...sst.assistant,
      local: true,
      externalProviderRequired: false,
      apiKeyRequired: false,
      files: [
        'frontend/src/features/tenant/TenantLayout.tsx',
        'frontend/src/features/tenant/sst/assistant/types.ts',
        'frontend/src/features/tenant/sst/assistant/appKnowledge.ts',
        'frontend/src/features/tenant/sst/assistant/hrKnowledge.ts',
        'frontend/src/features/tenant/sst/assistant/legalKnowledge.ts',
        'frontend/src/features/tenant/sst/assistant/engine.ts',
        'frontend/src/features/tenant/sst/assistant/useSstAssistantContext.ts',
        'frontend/src/features/tenant/sst/assistant/SstAssistantPanel.tsx',
      ],
      tests: ['frontend/e2e/sst-assistant.spec.ts'],
      documentation: 'docs/SST-ASISTENTE-IA.md',
    },
    documentation: docs,
    tests,
    limits: businessRules.limits,
  };

  return json;
}

function countBy(items, selector) {
  const counts = {};
  for (const item of items) {
    const key = String(selector(item) ?? 'otros');
    counts[key] = (counts[key] ?? 0) + 1;
  }
  return Object.fromEntries(Object.entries(counts).sort((a, b) => a[0].localeCompare(b[0])));
}

/* -------------------------------------------------------------------------- */
/* 11. Markdown legible                                                       */
/* -------------------------------------------------------------------------- */

function mdEscape(value) {
  return String(value ?? '')
    .replace(/\|/g, '\\|')
    .replace(/\r?\n/g, ' ')
    .trim();
}

function mdTable(headers, rows) {
  const lines = [];
  lines.push(`| ${headers.map(mdEscape).join(' | ')} |`);
  lines.push(`| ${headers.map(() => '---').join(' | ')} |`);
  for (const row of rows) {
    lines.push(`| ${row.map(mdEscape).join(' | ')} |`);
  }
  return lines.join('\n');
}

function routeAccessLabel(route) {
  const labels = [];
  if (route.access === 'public') labels.push('Pública');
  if (route.access === 'authenticated') labels.push('Autenticado');
  if (route.access === 'platform_admin') labels.push('Superadmin plataforma');
  if (route.access === 'tenant') labels.push('Empresa');
  if (route.permissions.length > 0) labels.push(route.permissions.join(' / '));
  if (route.guards.some((guard) => guard.extra)) labels.push('Regla adicional');
  return labels.length > 0 ? labels.join(' · ') : 'Sin restricción';
}

function buildMarkdown(json) {
  const s = json.summary;
  const lines = [];
  const push = (...items) => lines.push(...items);

  push(
    '# VAMOSTIO · inventario completo de la aplicación',
    '',
    `> Archivo generado automáticamente el ${json.generatedAt} por \`${json.generator}\`.  `,
    '> No editar a mano: ejecuta `npm run export:app-machine` en `frontend` para regenerarlo.  ',
    `> Inventario completo legible por máquina: [\`${path.basename(jsonOut)}\`](${path.basename(jsonOut)}).`,
    '',
    json.notice,
    '',
    '## Resumen',
    '',
    mdTable(
      ['Área', 'Cantidad'],
      [
        ['Rutas totales', s.routes.total],
        ['  Páginas', s.routes.pages],
        ['  Redirecciones', s.routes.redirects],
        ['  Rutas con permisos', s.routes.guarded],
        ['Grupos de navegación', s.navigationGroups],
        ['Endpoints frontend (RTK Query)', s.frontendApiEndpoints],
        ['Endpoints backend (Fastify)', s.backendEndpoints],
        ['Tablas de base de datos', s.databaseTables],
        ['Esquemas de base de datos', s.databaseSchemas],
        ['Migraciones SQL', s.migrations],
        ['Buckets de Storage', s.storageBuckets],
        ['Roles del sistema/demo', s.roles],
        ['Permisos identificados', s.permissions],
        ['Estándares SST (Res. 0312/2019)', s.sstStandards],
        ['Componentes SST', s.sstComponents],
        ['Indicadores SST', `${s.indicators} (${s.officialIndicators} oficiales + ${s.complementaryResultIndicators} resultados complementarios)`],
        ['Normas en el catálogo legal', s.legalCatalog],
        ['Alertas normativas', s.legalAlerts],
        ['Términos del glosario', s.glossary],
        ['Obligaciones Capítulo 6', s.legalObligations],
        ['Fichas legales ampliadas', s.legalTopics],
        ['Temas de Talento Humano', s.hrTopics],
        ['Fichas de módulos de la app', s.assistantModules],
        ['Preguntas frecuentes', s.assistantFaqs],
        ['Documentos exigidos del SG-SST', s.requiredDocuments],
        ['Documentos en docs/', s.docs],
        ['Especificaciones E2E / pruebas E2E', `${s.frontendE2ESpecs} / ${s.frontendE2ETests}`],
        ['Pruebas backend unitarias / integración', `${s.backendUnitTests} / ${s.backendIntegrationTests}`],
      ],
    ),
    '',
    '## 1. Aplicación y arquitectura',
    '',
    `- **Producto:** ${json.application.name} (${json.application.productName}).`,
    `- **Descripción:** ${json.application.description}`,
    `- **Frontend:** ${json.application.stack.frontend.architecture}.`,
    `- **Backend:** ${json.application.stack.backend.architecture}.`,
    `- **Fuente frontend:** ${json.application.repository.frontendSourceFiles} archivos TS/TSX/CSS; ${json.application.repository.frontendFeatures.join(', ')}.`,
    `- **Fuente backend:** ${json.application.repository.backendSourceFiles} archivos TS.`,
    '',
    '### Reglas de arquitectura y acceso',
    '',
    ...json.businessRules.architecture.map((rule) => `- ${rule}`),
    '',
    '### Seguridad y multiempresa',
    '',
    ...json.businessRules.authAndTenancy.accessModel.map((rule) => `- ${rule}`),
    '',
    `- **Buckets:** ${json.database.storageBuckets.map((bucket) => `${bucket.name} (${bucket.public ? 'público' : 'privado'})`).join(', ')}.`,
    `- **Variables de entorno (solo nombres):** backend ${json.application.environmentVariables.backend?.join(', ') ?? '—'}; frontend ${json.application.environmentVariables.frontend?.join(', ') ?? '—'}.`,
    '',
    '### Roles',
    '',
    mdTable(
      ['Código', 'Nombre', 'Alcance', 'Solo lectura'],
      json.accessControl.roles.map((role) => [role.code, role.name, role.scope, role.isReadOnly ? 'Sí' : 'No']),
    ),
    '',
    `Permisos identificados: **${s.permissions}** (catálogo completo en \`accessControl.permissions\` del JSON).`,
    '',
    '## 2. Rutas de la aplicación',
    '',
    `Total: **${s.routes.total}** rutas (${s.routes.pages} páginas, ${s.routes.redirects} redirecciones). Acceso: ${Object.entries(s.routes.byAccess).map(([key, value]) => `${key} (${value})`).join(', ')}.`,
    '',
    mdTable(
      ['Ruta', 'Tipo', 'Componente / destino', 'Acceso / permisos', 'Guía del asistente'],
      json.routes.map((route) => [
        `/${route.path.replace(/^\//, '')}`,
        route.type,
        route.type === 'redirect' ? `→ ${route.redirectTo ?? '—'}` : route.component ?? '—',
        routeAccessLabel(route),
        route.assistantGuide ? route.assistantGuide.title : route.source ?? '',
      ]),
    ),
    '',
    '## 3. Módulos funcionales de la app (fichas del Asistente SST)',
    '',
    mdTable(
      ['Módulo', 'Ruta', 'Grupo', 'Permisos', 'Estándares'],
      json.sst.assistant.modules.map((guide) => [
        guide.title,
        guide.route,
        guide.group,
        guide.permissions ?? '—',
        (guide.standards ?? []).join(', ') || '—',
      ]),
    ),
    '',
    '## 4. API',
    '',
    '### Endpoints frontend (RTK Query)',
    '',
    `Total: **${s.frontendApiEndpoints}** endpoints definidos en los módulos de \`tenantApi.ts\` y en \`platformApi.ts\`. Por alcance: ${Object.entries(s.frontendApiByScope).map(([key, value]) => `${key} (${value})`).join(', ')}.`,
    '',
    '### Endpoints backend (Fastify)',
    '',
    `Total: **${s.backendEndpoints}** endpoints registrados. Por alcance: ${Object.entries(s.backendByScope).map(([key, value]) => `${key} (${value})`).join(', ')}.`,
    '',
    mdTable(
      ['Área', 'Endpoints'],
      Object.entries(json.backendApi.byArea).map(([key, value]) => [key, value]),
    ),
    '',
    '### Prefijos registrados en `backend/src/app.ts`',
    '',
    mdTable(
      ['Módulo', 'Prefijo', 'Archivo'],
      json.backendApi.registrations.registrations.map((entry) => [entry.module, entry.prefix || '(sin prefijo)', entry.source ?? '—']),
    ),
    '',
    '> El detalle de cada endpoint (método, ruta, guards, tags, archivo y línea) está en `frontendApi.endpoints` y `backendApi.endpoints` del JSON.',
    '',
    '## 5. Base de datos',
    '',
    `Migraciones: **${s.migrations}** (\`${json.database.firstMigration}\` a \`${json.database.lastMigration}\`). Tablas: **${s.databaseTables}** en **${s.databaseSchemas}** esquemas con tablas. Esquemas declarados: ${json.database.declaredSchemas.join(', ')}.`,
    '',
    mdTable(
      ['Esquema', 'Tablas', 'Con RLS explícito'],
      Object.entries(json.database.schemas).map(([schema, info]) => [schema, info.tables, info.rlsEnabled]),
    ),
    '',
    mdTable(
      ['Bucket', 'Público', 'Límite', 'MIME permitidos'],
      json.database.storageBuckets.map((bucket) => [
        bucket.name,
        bucket.public ? 'Sí' : 'No',
        roundBytes(bucket.fileSizeLimitBytes),
        bucket.allowedMimeTypes.join(', '),
      ]),
    ),
    '',
    '> Columnas, tipos y migraciones de origen de cada tabla están en `database.tables` del JSON.',
    '',
    '## 6. SG-SST (Resolución 0312 de 2019 y Decreto 1072 de 2015)',
    '',
    '### Estándares mínimos',
    '',
    mdTable(
      ['Código', 'Estándar', 'Fase / grupo', 'Peso', '7', '21', '60'],
      json.sst.standards.map((standard) => [
        standard.code,
        standard.title,
        `${standard.phase} · ${standard.group}`,
        standard.officialValue?.weight ?? '—',
        standard.applicableSets?.small ? 'Sí' : '—',
        standard.applicableSets?.medium ? 'Sí' : '—',
        standard.applicableSets?.large ? 'Sí' : '—',
      ]),
    ),
    '',
    '### Indicadores mínimos del artículo 30',
    '',
    mdTable(
      ['Código', 'Indicador', 'Fórmula', 'Meta', 'Periodicidad'],
      json.businessRules.sst.officialIndicators.map((indicator) => [
        indicator.code,
        indicator.indicator,
        indicator.formula,
        indicator.goal,
        indicator.period,
      ]),
    ),
    '',
    `Indicadores totales: **${s.indicators}** = ${s.officialIndicators} oficiales + ${s.complementaryResultIndicators} resultados complementarios + estructura + proceso. El catálogo completo con definición, interpretación, fuente y meta está en \`sst.indicators.catalog\`.`,
    '',
    '### Reglas de autoevaluación e indicadores',
    '',
    ...json.businessRules.sst.planAndRecords.map((rule) => `- ${rule}`),
    ...json.businessRules.sst.indicatorRules.map((rule) => `- ${rule}`),
    '',
    `**Calificación:** ${json.businessRules.sst.selfAssessment.scoring}`,
    '',
    ...json.businessRules.sst.selfAssessment.ratingBands.map((band) => `- \`${band.range}\`: **${band.rating}** — ${band.action}`),
    '',
    '### Catálogo legal y control de vigencia',
    '',
    `Catálogo revisado el **${json.sst.legal.reviewedAt}**: ${s.legalCatalog} normas, ${s.legalAlerts} alertas, ${s.glossary} términos de glosario y ${s.legalObligations} obligaciones del Capítulo 6.`,
    '',
    '**Novedades y alertas principales:**',
    '',
    ...json.sst.legal.alerts
      .slice()
      .sort((a, b) => b.date.localeCompare(a.date))
      .map((alert) => `- \`${alert.date}\` · ${alert.title} — ${alert.summary}`),
    '',
    '**Reglas del catálogo:**',
    '',
    ...json.businessRules.sst.legalCatalogRules.map((rule) => `- ${rule}`),
    '',
    '**Fichas legales ampliadas e históricas:**',
    '',
    ...json.sst.legal.topics.map((topic) => `- ${topic.title} — ${topic.statusLabel}`),
    '',
    '### Privacidad y salud ocupacional',
    '',
    ...json.businessRules.sst.privacy.map((rule) => `- ${rule}`),
    '',
    '## 7. Talento Humano',
    '',
    `Temas de la base de conocimiento: **${s.hrTopics}**.`,
    '',
    mdTable(
      ['Tema', 'Base legal', 'Ruta en la app'],
      json.sst.assistant.hrTopics.map((topic) => [topic.title, topic.legalBasis, topic.route]),
    ),
    '',
    '## 8. Asistente SST',
    '',
    `- **Tipo:** ${json.sstAssistant.type}.`,
    `- **Local:** ${json.sstAssistant.local ? 'Sí' : 'No'} · **Requiere API externa:** ${json.sstAssistant.externalProviderRequired ? 'Sí' : 'No'} · **Requiere API key:** ${json.sstAssistant.apiKeyRequired ? 'Sí' : 'No'}.`,
    `- **UI:** ${json.sstAssistant.ui}`,
    `- **Conocimiento:** ${s.assistantModules} fichas de módulos, ${s.assistantFaqs} preguntas frecuentes, ${s.hrTopics} temas de Talento Humano, ${s.legalTopics} fichas legales ampliadas/verificación, ${s.sstStandards} estándares y ${s.indicators} indicadores.`,
    `- **Privacidad:** ${json.sstAssistant.privacy}`,
    `- **Documentación:** ${json.sstAssistant.documentation}`,
    '',
    '**Capacidades:**',
    '',
    ...json.sstAssistant.capabilities.map((capability) => `- ${capability}`),
    '',
    '**Fuentes de conocimiento:**',
    '',
    ...json.sstAssistant.knowledgeSources.map((source) => `- ${source}`),
    '',
    '**Preguntas frecuentes documentadas:**',
    '',
    ...json.sstAssistant.faqs.map((faq) => `- ${faq.question}`),
    '',
    '## 9. Documentación del repositorio',
    '',
    mdTable(
      ['Archivo', 'Título', 'Resumen', 'Líneas'],
      (json.documentation.readme ? [json.documentation.readme] : []).concat(json.documentation.documents).map((doc) => [
        doc.path,
        doc.title,
        doc.summary ?? '',
        doc.lines,
      ]),
    ),
    '',
    '## 10. Pruebas',
    '',
    `- **E2E frontend:** ${s.frontendE2ESpecs} especificaciones, ${s.frontendE2ETests} pruebas.`,
    `- **Backend unitarias:** ${s.backendUnitTestFiles} archivos, ${s.backendUnitTests} pruebas.`,
    `- **Backend integración:** ${s.backendIntegrationTestFiles} archivos, ${s.backendIntegrationTests} pruebas.`,
    '',
    '### Especificaciones E2E',
    '',
    mdTable(
      ['Archivo', 'Pruebas'],
      json.tests.frontendE2E.files.map((spec) => [spec.file, spec.tests.length]),
    ),
    '',
    '## 11. Límites y mantenimiento',
    '',
    ...json.limits.map((limit) => `- ${limit}`),
    '',
    '## 12. Regeneración',
    '',
    '```bash',
    'cd frontend',
    'npm run export:app-machine',
    '```',
    '',
    'El generador usa `backend/node_modules/tsx` para importar los catálogos TypeScript del frontend y el compilador de TypeScript para analizar rutas, endpoints, navegación y pruebas. No se conecta a la base de datos ni lee datos reales de empresas.',
    '',
  );

  return lines.join('\n');
}

/* -------------------------------------------------------------------------- */
/* 12. Main                                                                   */
/* -------------------------------------------------------------------------- */

function main() {
  const startedAt = Date.now();
  const inventory = buildMachineInventory();
  fs.mkdirSync(docsDir, { recursive: true });
  fs.writeFileSync(jsonOut, `${JSON.stringify(inventory, null, 2)}\n`, 'utf8');
  const markdown = buildMarkdown(inventory);
  fs.writeFileSync(mdOut, markdown.endsWith('\n') ? markdown : `${markdown}\n`, 'utf8');
  const elapsed = ((Date.now() - startedAt) / 1000).toFixed(1);
  console.log(`✓ ${rel(jsonOut)} (${roundBytes(fs.statSync(jsonOut).size)})`);
  console.log(`✓ ${rel(mdOut)} (${roundBytes(fs.statSync(mdOut).size)})`);
  console.log(
    `  ${inventory.summary.routes.total} rutas · ${inventory.summary.backendEndpoints} endpoints backend · ${inventory.summary.databaseTables} tablas · ${inventory.summary.sstStandards} estándares · ${inventory.summary.legalCatalog} normas · ${inventory.summary.assistantModules} fichas de módulos`,
  );
  console.log(`  generado en ${elapsed} s`);
}

main();
