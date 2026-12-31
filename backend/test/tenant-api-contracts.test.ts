import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';
import { expect, it } from 'vitest';
import { buildApp } from '../src/app.js';

const directory = fileURLToPath(new URL('../../frontend/src/features/api/tenant/', import.meta.url));

function property(object: ts.ObjectLiteralExpression, key: string) {
  const member = object.properties.find((node) =>
    ts.isPropertyAssignment(node) && node.name.getText() === key);
  return member && ts.isPropertyAssignment(member) ? member.initializer : undefined;
}

// Se inspecciona el árbol de TypeScript sin ejecutar el cliente ni sus credenciales.
// Un parámetro de ruta se sustituye por un valor de ejemplo para el router de Fastify.
function routeOf(call: ts.CallExpression) {
  const options = call.arguments[0];
  const query = options && ts.isObjectLiteralExpression(options) && property(options, 'query');
  if (!query || !ts.isArrowFunction(query)) throw Error('Falta la función query');
  let body: ts.Node = query.body;
  while (ts.isParenthesizedExpression(body)) body = body.expression;
  const target = ts.isObjectLiteralExpression(body) ? property(body, 'url') : body;
  const verb = ts.isObjectLiteralExpression(body) ? property(body, 'method') : undefined;
  const method = !verb ? 'GET' : ts.isStringLiteralLike(verb) ? verb.text : '';
  if (method !== 'GET' && method !== 'POST' && method !== 'PUT' &&
      method !== 'PATCH' && method !== 'DELETE') throw Error('Método HTTP desconocido');
  let path: string;
  if (target && ts.isTemplateExpression(target)) {
    path = target.head.text + target.templateSpans.map(span => '123' + span.literal.text).join('');
  } else if (target && ts.isStringLiteralLike(target)) {
    path = target.text;
  } else {
    throw Error('URL dinámica sin caso de prueba');
  }
  return { method, url: path.replace(/[?#].*$/, '') } as const;
}

it('cada operación RTK Query de empresa o portal público tiene método y ruta en Fastify', async () => {
  const app = await buildApp();
  try {
    await app.ready();
    const failures: string[] = [];
    let checked = 0;
    for (const file of readdirSync(directory).filter(name => name.endsWith('.ts'))) {
      const source = ts.createSourceFile(file, readFileSync(join(directory, file), 'utf8'),
        ts.ScriptTarget.Latest, true);
      function visit(node: ts.Node) {
        if (ts.isCallExpression(node) && ts.isPropertyAccessExpression(node.expression) &&
            node.expression.expression.getText() === 'builder' &&
            ['query', 'mutation'].includes(node.expression.name.text)) {
          const line = source.getLineAndCharacterOfPosition(node.getStart()).line + 1;
          const label = file + ':' + line;
          try {
            const route = routeOf(node);
            checked++;
            if (!app.findRoute(route)) failures.push(label + ' ' + route.method + ' ' + route.url);
          } catch (error) {
            failures.push(label + ' ' + String(error));
          }
        }
        ts.forEachChild(node, visit);
      }
      visit(source);
    }
    expect(checked).toBeGreaterThan(0);
    expect(failures).toEqual([]);
  } finally {
    await app.close();
  }
}, 30000);
